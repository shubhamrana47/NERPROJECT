/**
 * Dataset builder: turns reviewed documents into NER training and benchmark
 * datasets.
 *
 * Three things this is careful about, because a dataset is only as good as its
 * weakest row:
 *
 * 1. Sentences with no entities are kept. They are the negative examples that
 *    teach a model to predict O, and on the corpus in use they are a third of
 *    all sentences. Dropping them both biases training towards over-predicting
 *    entities and makes any precision/recall figure unrepresentative.
 *
 * 2. Model agreement is not ground truth. A span with status 'accepted' only
 *    means the model's confidence cleared the threshold; nobody checked it.
 *    Every row and span therefore carries an explicit `verified` flag, and a
 *    gold export keeps only what a person actually signed off.
 *
 * 3. Offsets are verified, never guessed. A span whose recorded text does not
 *    match the characters at its offsets is realigned only on an exact match,
 *    and otherwise dropped and counted. A span that runs past the end of its
 *    sentence is dropped rather than truncated, because a truncated gold span
 *    is worse than a missing one.
 */

const { CANONICAL_TYPES, normalizeLabel, splitSentencesWithOffsets } = require('../utils/exportUtils');

const SCHEMA_VERSION = '1.1';

/**
 * Labels the checkpoint cannot produce. AgNER-BERTa has a fixed head of 73
 * labels (O plus 36 types x B/I), so a type added to the taxonomy afterwards
 * can only ever come from an annotator. Recorded in the manifest so whoever
 * trains on an export is not left wondering why the model never predicts it.
 */
const ANNOTATOR_ONLY_LABELS = [
  'Agri_Equipment',
  'Growth_Stage',
  'Plant_Part',
  'Symptom',
  'Variety_Cultivar',
];

/**
 * Decisions a person can record on a validation document. The first three are
 * judgements on something the pipeline proposed; 'added' marks a span the
 * pipeline missed, which has no pipeline counterpart to judge.
 */
const VALIDATION_DECISIONS = ['confirmed', 'rejected', 'relabelled', 'added'];

/**
 * Decimal numbers, percentages, degrees and ordinals hold together — "28.5",
 * "85%", "30°C", "15th", "50kg" — which matters for the quantity, temperature
 * and date classes. Everything else that is not whitespace is its own token.
 *
 * Hyphens deliberately split. The model tags "December" inside "mid-December",
 * and a span that does not land on token boundaries cannot be expressed in BIO
 * at all; keeping the compound whole would silently widen the tag to the entire
 * word. A compound that genuinely is one entity, like "super-phosphate", simply
 * becomes three tokens tagged B-, I-, I-, which is lossless. Subword
 * tokenizers split these anyway.
 */
const TOKEN_PATTERN =
  /\d+(?:[.,]\d+)*(?:%|°[CF]?|[A-Za-z]+)?|[A-Za-z]+(?:['’][A-Za-z]+)*|[^\s]/gu;

const isDeleted = (e) => e.status === 'deleted';

/** Returns a cleaned plain object of non-empty attributes, or undefined if empty. */
function cleanAttributes(attrs) {
  if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)) return undefined;
  const cleaned = {};
  for (const [k, v] of Object.entries(attrs)) {
    const key = String(k || '').trim();
    if (!key || v === undefined || v === null) continue;
    if (typeof v === 'string') {
      const trimmed = v.trim();
      if (trimmed) cleaned[key] = trimmed;
    } else if (typeof v === 'number') {
      if (Number.isFinite(v)) cleaned[key] = v;
    } else if (typeof v === 'boolean') {
      cleaned[key] = v;
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

/** A person signed off: approved it, edited it, or added it by hand. */
const isVerifiedSpan = (e) =>
  e.source === 'human' ||
  e.status === 'approved' ||
  e.status === 'edited' ||
  Boolean(e.isManual) ||
  e.validationStatus === 'relabelled' ||
  e.validationStatus === 'confirmed';

function tokenize(text) {
  const tokens = [];
  if (!text) return tokens;
  TOKEN_PATTERN.lastIndex = 0;
  let match = TOKEN_PATTERN.exec(text);
  while (match) {
    tokens.push({ text: match[0], start: match.index, end: match.index + match[0].length });
    match = TOKEN_PATTERN.exec(text);
  }
  return tokens;
}

/** Deterministic bucket from a row id, so splits are stable across exports. */
function hashToUnit(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h / 0x100000000;
}

function assignSplit(id, ratios) {
  const r = hashToUnit(id);
  if (r < ratios.train) return 'train';
  if (r < ratios.train + ratios.dev) return 'dev';
  return 'test';
}

/**
 * Rebase a segment's spans onto one sentence, validating every offset.
 * Returns clean spans plus a tally of anything rejected.
 */
function spansForSentence(segmentText, sentence, entities, options, issues) {
  // splitSentencesWithOffsets trims the sentence text but reports offsets into
  // the raw slice, so find where the trimmed text really begins.
  const raw = segmentText.slice(sentence.start, sentence.end);
  const lead = raw.length - raw.trimStart().length;
  const textStart = sentence.start + lead;
  return prepareSpans(sentence.text, textStart, entities, options, issues);
}

/**
 * Validate and clean the spans that belong to one piece of text, where
 * `textStart` is that text's offset inside the stored segment. Offsets in the
 * result are relative to `text`.
 */
function prepareSpans(text, textStart, entities, options, issues) {
  const candidates = [];

  for (const ent of entities) {
    if (!ent || isDeleted(ent)) continue;

    /*
     * A person looked at this span and said it is wrong. It stays in the
     * validated file as feedback, but it must never reach a training or
     * benchmark export — not even one that asks for low-confidence spans.
     * This check sits before every other filter for that reason.
     */
    if (ent.validationStatus === 'rejected') {
      issues.rejected_excluded += 1;
      continue;
    }

    const verified = isVerifiedSpan(ent);
    if (options.verifiedOnly && !verified) {
      issues.unverified_spans_excluded += 1;
      continue;
    }
    if (!verified) {
      // status 'review' means the model itself was below the threshold and
      // nobody has checked it. Such spans are noise in a training set, so they
      // are left out unless asked for explicitly.
      if (ent.status !== 'accepted' && !options.includeLowConfidence) {
        issues.low_confidence_excluded += 1;
        continue;
      }
      if (options.minConfidence > 0 && Number(ent.confidence ?? 0) < options.minConfidence) {
        issues.below_confidence_excluded += 1;
        continue;
      }
    }

    const recorded = String(ent.text || '').trim();
    if (!recorded) {
      issues.empty_text_dropped += 1;
      continue;
    }

    let start = Number(ent.start) - textStart;
    let end = Number(ent.end) - textStart;

    if (end > text.length) {
      // Runs past this sentence. Truncating would corrupt the span.
      issues.crossing_sentence_dropped += 1;
      continue;
    }
    if (start < 0 || end <= start) {
      issues.offset_invalid_dropped += 1;
      continue;
    }

    // Never export padding as part of a span.
    while (start < end && /\s/.test(text[start])) start += 1;
    while (end > start && /\s/.test(text[end - 1])) end -= 1;

    if (text.slice(start, end) !== recorded) {
      if (text.slice(start, end).toLowerCase() === recorded.toLowerCase()) {
        // Casing difference between recorded text and passage text; offsets are exact.
      } else {
        // Accept a correction only where the recorded text sits exactly at the
        // nearby position; anything less certain is dropped, not guessed at.
        const near = text.indexOf(recorded, Math.max(0, start - 25));
        if (near !== -1 && Math.abs(near - start) <= 30) {
          start = near;
          end = near + recorded.length;
          issues.offset_realigned += 1;
        } else {
          const lowerText = text.toLowerCase();
          const lowerRec = recorded.toLowerCase();
          const nearLower = lowerText.indexOf(lowerRec, Math.max(0, start - 25));
          if (nearLower !== -1 && Math.abs(nearLower - start) <= 30) {
            start = nearLower;
            end = nearLower + recorded.length;
            issues.offset_realigned += 1;
          } else {
            issues.offset_mismatch_dropped += 1;
            continue;
          }
        }
      }
    }

    const attrs = cleanAttributes(ent.attributes);
    candidates.push({
      start,
      end,
      label: normalizeLabel(ent.label),
      ...(ent.subtype ? { subtype: String(ent.subtype).trim() } : {}),
      ...(attrs ? { attributes: attrs } : {}),
      text: text.slice(start, end),
      source: ent.source === 'human' ? 'human' : 'model',
      origin: ent.source === 'human' ? 'human' : 'model',
      verified,
      status: ent.status || (verified ? 'approved' : 'accepted'),
      confidence: Number(Number(ent.confidence ?? (verified ? 1 : 0)).toFixed(4)),
    });
  }

  // Strongest first where two spans claim the same characters: verified beats
  // unverified, longer beats shorter, higher confidence breaks ties.
  candidates.sort((a, b) => {
    const vDiff = Number(b.verified) - Number(a.verified);
    if (vDiff !== 0) return vDiff;
    const lenA = a.end - a.start;
    const lenB = b.end - b.start;
    if (lenA !== lenB) return lenB - lenA;
    const confDiff = (b.confidence || 0) - (a.confidence || 0);
    if (confDiff !== 0) return confDiff;
    return a.start - b.start;
  });

  const spans = [];
  const seen = new Set();

  for (const span of candidates) {
    const key = `${span.start}:${span.end}:${span.label}`;
    if (seen.has(key)) {
      issues.duplicates_removed += 1;
      continue;
    }
    if (options.resolveOverlaps) {
      const overlaps = spans.some((s) => span.start < s.end && s.start < span.end);
      if (overlaps) {
        issues.overlaps_removed += 1;
        continue;
      }
    }
    seen.add(key);
    spans.push(span);
  }

  spans.sort((a, b) => a.start - b.start || b.end - a.end || String(a.label || '').localeCompare(String(b.label || '')));
  return { text, spans };
}

/**
 * Export Option 2: annotates overlapping/nested spans with clean explicit link
 * metadata (`id`, `nested_in`, `overlaps_with`) ONLY when spans overlap, leaving
 * non-overlapping passages and non-overlapping spans completely untouched.
 *
 * Rejected spans (validation.status === 'rejected') are excluded from overlap
 * grouping so discarded pipeline spans never pollute active nesting links.
 */
function annotateOverlapMetadata(spans = []) {
  if (!Array.isArray(spans) || spans.length < 2) {
    return { entities: spans, nestedCount: 0, overlappingCount: 0 };
  }

  const activeIndices = [];
  for (let i = 0; i < spans.length; i += 1) {
    const s = spans[i];
    if (!s || s.validation?.status === 'rejected') continue;
    activeIndices.push(i);
  }
  if (activeIndices.length < 2) {
    return { entities: spans, nestedCount: 0, overlappingCount: 0 };
  }

  const overlapsWithIdx = new Map();
  for (let a = 0; a < activeIndices.length; a += 1) {
    const idxA = activeIndices[a];
    const sa = spans[idxA];
    for (let b = a + 1; b < activeIndices.length; b += 1) {
      const idxB = activeIndices[b];
      const sb = spans[idxB];
      if (Number(sa.start) < Number(sb.end) && Number(sb.start) < Number(sa.end)) {
        if (!overlapsWithIdx.has(idxA)) overlapsWithIdx.set(idxA, []);
        if (!overlapsWithIdx.has(idxB)) overlapsWithIdx.set(idxB, []);
        overlapsWithIdx.get(idxA).push(idxB);
        overlapsWithIdx.get(idxB).push(idxA);
      }
    }
  }

  if (overlapsWithIdx.size === 0) {
    return { entities: spans, nestedCount: 0, overlappingCount: 0 };
  }

  // Assign deterministic short IDs (e1, e2, ...) in outer-first reading order
  const participantIndices = [...overlapsWithIdx.keys()].sort((ia, ib) => {
    const a = spans[ia];
    const b = spans[ib];
    return (
      Number(a.start) - Number(b.start) ||
      Number(b.end) - Number(a.end) ||
      String(a.label || a.type || '').localeCompare(String(b.label || b.type || ''))
    );
  });
  const idByIndex = new Map();
  participantIndices.forEach((idx, n) => {
    idByIndex.set(idx, `e${n + 1}`);
  });

  let nestedCount = 0;
  const annotated = spans.map((span, idx) => {
    if (!idByIndex.has(idx)) return span;

    const myId = idByIndex.get(idx);
    const peers = overlapsWithIdx.get(idx) || [];
    const sStart = Number(span.start);
    const sEnd = Number(span.end);

    // Tightest strictly enclosing outer span becomes `nested_in`
    let parentIdx = null;
    let parentLen = Infinity;
    for (const pIdx of peers) {
      const p = spans[pIdx];
      const pStart = Number(p.start);
      const pEnd = Number(p.end);
      const strictlyContains =
        pStart <= sStart && sEnd <= pEnd && (pStart < sStart || sEnd < pEnd);
      if (strictlyContains) {
        const len = pEnd - pStart;
        if (len < parentLen) {
          parentLen = len;
          parentIdx = pIdx;
        }
      }
    }

    // Any remaining overlapping peer that neither encloses nor is enclosed by this span
    // (partial cross-overlaps or exact same-offset multi-labels) goes in `overlaps_with`.
    const crossPeerIds = [];
    for (const pIdx of peers) {
      if (pIdx === parentIdx) continue;
      const p = spans[pIdx];
      const pStart = Number(p.start);
      const pEnd = Number(p.end);
      const pEnclosesMe = pStart <= sStart && sEnd <= pEnd && (pStart < sStart || sEnd < pEnd);
      const iEncloseP = sStart <= pStart && pEnd <= sEnd && (sStart < pStart || pEnd < sEnd);
      if (!pEnclosesMe && !iEncloseP) {
        crossPeerIds.push(idByIndex.get(pIdx));
      }
    }
    crossPeerIds.sort((x, y) => Number(x.slice(1)) - Number(y.slice(1)));

    if (parentIdx !== null) nestedCount += 1;

    return {
      id: myId,
      ...span,
      ...(parentIdx !== null ? { nested_in: idByIndex.get(parentIdx) } : {}),
      ...(crossPeerIds.length > 0 ? { overlaps_with: crossPeerIds } : {}),
    };
  });

  return {
    entities: annotated,
    nestedCount,
    overlappingCount: participantIndices.length,
  };
}

/** Every validated span of a whole passage, in passage coordinates. */
function spansForPassage(seg, options, issues) {
  const bodyEntities = (seg.entities || []).filter((e) => e && e.field !== 'metadata');
  return prepareSpans(seg.text || '', 0, bodyEntities, options, issues);
}

/** Validated spans tagged on the advisory metadata header (seg.section). */
function spansForMetadata(seg, options, issues) {
  const metaText = seg.section || '';
  if (!metaText) return { text: '', spans: [] };
  const metaEntities = (seg.entities || []).filter((e) => e && e.field === 'metadata');
  if (metaEntities.length === 0) return { text: metaText, spans: [] };
  return prepareSpans(metaText, 0, metaEntities, options, issues);
}

/**
 * The export: the uploaded file, given back with annotations appended.
 *
 * Each record is the original object from the source file, untouched and in its
 * original field order, with two fields added at the end — `entities` and
 * `annotation`. Every record is present, including passages with no entities,
 * and every span says where it came from and whether a person verified it, so
 * one file serves both training and benchmarking without a second export.
 */
function buildAnnotatedRecords(documents, options = {}) {
  // Annotated export preserves nested/overlapping spans by default unless explicitly resolved.
  const opts = normalizeOptions({ resolveOverlaps: false, ...options });
  const issues = emptyIssues();
  const records = [];

  documents.forEach((doc) => {
    (doc.segments || []).forEach((seg) => {
      const { spans } = spansForPassage(seg, opts, issues);
      const { spans: metaSpans } = spansForMetadata(seg, opts, issues);

      // Prefer the original record; rebuild a sensible one for inputs that had
      // no single record per passage (nested sections, paged documents).
      const base =
        seg.sourceRecord && typeof seg.sourceRecord === 'object' && !Array.isArray(seg.sourceRecord)
          ? { ...seg.sourceRecord }
          : stripUndefined({
              passage_id: seg.passageId || undefined,
              passage_tag: seg.passageTag || undefined,
              crops: seg.crops && seg.crops.length ? [...seg.crops] : undefined,
              stages: seg.stages && seg.stages.length ? [...seg.stages] : undefined,
              subjects: seg.subjects && seg.subjects.length ? [...seg.subjects] : undefined,
              section: seg.section || undefined,
              page: seg.page ?? undefined,
              text: seg.text,
            });

      const human = spans.filter((e) => e.source === 'human').length;
      const verified = spans.filter((e) => e.verified).length;

      const formatExportSpan = (e) => ({
        start: e.start,
        end: e.end,
        label: e.label,
        type: e.label,
        ...(e.subtype ? { subtype: e.subtype } : {}),
        ...(e.attributes ? { attributes: e.attributes } : {}),
        text: e.text,
        source: e.source,
        verified: e.verified,
        status: e.status,
        confidence: e.confidence,
      });

      const bodyOverlap = annotateOverlapMetadata(spans.map(formatExportSpan));
      const metaOverlap =
        metaSpans.length > 0
          ? annotateOverlapMetadata(metaSpans.map(formatExportSpan))
          : { entities: [], nestedCount: 0, overlappingCount: 0 };

      records.push({
        ...base,
        entities: bodyOverlap.entities,
        ...(metaOverlap.entities.length > 0 ? { metadata_entities: metaOverlap.entities } : {}),
        annotation: {
          spans: spans.length,
          model_spans: spans.length - human,
          human_spans: human,
          verified_spans: verified,
          ...(bodyOverlap.overlappingCount > 0
            ? {
                nested_spans: bodyOverlap.nestedCount,
                overlapping_spans: bodyOverlap.overlappingCount,
              }
            : {}),
          reviewed: verified > 0,
          // whether the model ever read this passage at all
          ner_status: seg.nerStatus || 'done',
        },
      });
    });
  });

  return { records, issues, options: opts };
}

/**
 * The validation export: the pipeline's own file, returned with the
 * annotator's decisions overlaid.
 *
 * Each entity is rebuilt from the untouched source record, so `score`,
 * `sources`, `mean_logprob` and the rest come back exactly as they arrived;
 * only a `validation` block is added, and only once a person has judged that
 * span. Matching is by offset, which is safe because validation never moves a
 * span and never adds one. `suppressed`, `bio`, `hybrid` and `n_entities` pass
 * through untouched as the historical record of the pipeline run — after a
 * relabel, `bio` no longer agrees with the validated types and is not
 * authoritative.
 */
/**
 * After a relabel the pipeline's rejected type becomes the runner-up. The
 * export keeps the uploaded schema exactly: a runner-up field is updated only
 * if the record already carries one as a plain string, and none is ever added.
 * `runner_up_token` is a token-level log-probability, not an entity type, so it
 * is left exactly as the pipeline wrote it.
 */
const RUNNER_UP_KEYS = ['runner_up', 'runner_up_type', 'runner_up_label', 'runner_up_entity', 'runnerUp'];
function runnerUpOverlay(orig, runnerUp) {
  if (!runnerUp || !orig || typeof orig !== 'object') return {};
  const out = {};
  RUNNER_UP_KEYS.forEach((k) => {
    if (typeof orig[k] === 'string') out[k] = runnerUp;
  });
  return out;
}

/** True if an entity in sourceRecord.entities was added by a human in a previous export rather than proposed by the pipeline. */
function isHumanAddedBaseline(e) {
  if (!e || typeof e !== 'object') return false;
  if (e.validationStatus === 'added' || e.validation?.status === 'added') return true;
  const rej = e.rejectedAnnotation || e.rejected_annotation || e.validation?.rejected_annotation;
  if (
    rej &&
    Array.isArray(rej.sources) &&
    rej.sources.some((s) => s !== 'human' && s !== 'manual')
  ) {
    return false;
  }
  if (
    Array.isArray(e.originalSources) &&
    e.originalSources.some((s) => s !== 'human' && s !== 'manual')
  ) {
    return false;
  }
  if (
    Array.isArray(e.validation?.original_sources) &&
    e.validation.original_sources.some((s) => s !== 'human' && s !== 'manual')
  ) {
    return false;
  }
  const srcs = Array.isArray(e.sources) ? e.sources : e.source ? [e.source] : [];
  if (srcs.length > 0 && srcs.every((s) => s === 'human' || s === 'manual')) {
    return true;
  }
  return false;
}

function buildValidatedRecords(documents) {
  const records = [];
  const totals = { entities: 0, confirmed: 0, rejected: 0, relabelled: 0, added: 0,
    unreviewed: 0, complete_passages: 0, passages: 0 };

  documents.forEach((doc) => {
    (doc.segments || []).forEach((seg) => {
      const source =
        seg.sourceRecord && typeof seg.sourceRecord === 'object' && !Array.isArray(seg.sourceRecord)
          ? { ...seg.sourceRecord }
          : stripUndefined({
              passage_id: seg.passageId || undefined,
              passage_tag: seg.passageTag || undefined,
              text: seg.text,
              entities: [],
            });

      const rawOriginal = Array.isArray(source.entities) ? source.entities : [];
      const original = rawOriginal.filter((orig) => !isHumanAddedBaseline(orig));
      const usesEntityKeySchema = rawOriginal.some(
        (orig) => orig && typeof orig.entity === 'string' && orig.entity.trim() !== ''
      );
      const llmSchemaFields = (labelVal, subtypeVal) => {
        if (!usesEntityKeySchema) return {};
        const out = { entity: labelVal };
        if (subtypeVal && String(subtypeVal).includes('>')) {
          const [l1, l2] = String(subtypeVal).split('>').map((s) => s.trim());
          if (l1) out.level_1 = l1;
          if (l2) out.level_2 = l2;
        } else if (subtypeVal) {
          out.level_1 = String(subtypeVal).trim();
        }
        return out;
      };
      const originalKeySet = new Set(original.map((o) => `${Number(o.start)}:${Number(o.end)}`));

      // Deduplicate body seg.entities by start:end:label, preserving nested/overlapping and multi-label spans
      const metadataSegEntities = (seg.entities || []).filter(
        (e) => e && e.field === 'metadata' && e.status !== 'deleted' && e.validationStatus !== 'rejected'
      );
      const dedupSegMap = new Map();
      for (const e of seg.entities || []) {
        if (!e || e.field === 'metadata') continue;
        const labelKey = String(e.label || '').trim().toLowerCase();
        const k = `${Number(e.start)}:${Number(e.end)}:${labelKey}`;
        const existing = dedupSegMap.get(k);
        if (!existing) {
          dedupSegMap.set(k, e);
        } else {
          const eActive = e.status !== 'deleted' && e.validationStatus !== 'rejected';
          const exActive = existing.status !== 'deleted' && existing.validationStatus !== 'rejected';
          const eRej = Boolean(e.rejectedAnnotation || e.rejected_annotation);
          const exRej = Boolean(existing.rejectedAnnotation || existing.rejected_annotation);
          if ((eActive && !exActive) || (eActive === exActive && eRej && !exRej)) {
            dedupSegMap.set(k, e);
          }
        }
      }
      const segEntities = [...dedupSegMap.values()];

      const decisions = new Map();
      const replacedDecisions = new Map();
      const matchedDecisionEntries = new Set();
      segEntities.forEach((e) => {
        const offsetKey = `${Number(e.start)}:${Number(e.end)}`;
        if (e.validationStatus !== 'added') {
          if (!decisions.has(offsetKey)) {
            decisions.set(offsetKey, e);
          }
        } else if (!decisions.has(offsetKey)) {
          // Only fall back to an 'added' entry if no baseline decision exists at those exact offsets
          decisions.set(offsetKey, e);
        }
        const origStart = e.originalStart !== undefined ? Number(e.originalStart) : e.rejectedAnnotation?.start;
        const origEnd = e.originalEnd !== undefined ? Number(e.originalEnd) : e.rejectedAnnotation?.end;
        if (
          origStart !== undefined &&
          origEnd !== undefined &&
          (Number(origStart) !== Number(e.start) || Number(origEnd) !== Number(e.end)) &&
          e.status !== 'deleted' &&
          e.validationStatus !== 'rejected'
        ) {
          const rKey = `${Number(origStart)}:${Number(origEnd)}`;
          if (!replacedDecisions.has(rKey)) {
            replacedDecisions.set(rKey, e);
          }
        }
      });

      const counts = { confirmed: 0, rejected: 0, relabelled: 0, added: 0, unreviewed: 0 };
      const consumedReplacementSpans = new Set();

      const judged = original.map((orig) => {
        const origKey = `${Number(orig.start)}:${Number(orig.end)}`;
        let decided = decisions.get(origKey);
        let isSpanReplaced = false;

        if (replacedDecisions.has(origKey)) {
          const rep = replacedDecisions.get(origKey);
          const repKey = `${Number(rep.start)}:${Number(rep.end)}:${String(rep.label || '').trim().toLowerCase()}`;
          if (!consumedReplacementSpans.has(repKey)) {
            decided = rep;
            isSpanReplaced = true;
            consumedReplacementSpans.add(repKey);
          }
        }

        // Interaction A: only treat an overlapping manual span as replacing a pipeline entity
        // when that pipeline entity was actually removed/rejected (`isDecidedInactive`).
        // If the pipeline entity is still active, keep BOTH as clean nested/overlapping spans.
        if (!isSpanReplaced) {
          const isDecidedInactive =
            !decided || decided.status === 'deleted' || decided.validationStatus === 'rejected';
          if (isDecidedInactive) {
            const overlapping = segEntities.filter((e) => {
              const eOffsetKey = `${Number(e.start)}:${Number(e.end)}`;
              const eFullKey = `${eOffsetKey}:${String(e.label || '').trim().toLowerCase()}`;
              if (eOffsetKey === origKey) return false;
              if (originalKeySet.has(eOffsetKey)) return false;
              if (consumedReplacementSpans.has(eFullKey)) return false;
              if (e.status === 'deleted' || e.validationStatus === 'rejected') return false;
              return Number(e.start) < Number(orig.end) && Number(e.end) > Number(orig.start);
            });

            if (overlapping.length >= 1) {
              const candidate = overlapping[0];
              decided = candidate;
              isSpanReplaced = true;
              consumedReplacementSpans.add(
                `${Number(candidate.start)}:${Number(candidate.end)}:${String(candidate.label || '').trim().toLowerCase()}`
              );
            } else {
              decided = { validationStatus: 'rejected', status: 'deleted' };
            }
          }
        }

        if (decided && segEntities.includes(decided)) {
          matchedDecisionEntries.add(decided);
        }

        let status = decided?.validationStatus || 'unreviewed';

        if (decided?.status === 'deleted') {
          status = 'rejected';
        }

        const isLabelChanged =
          decided &&
          decided.label &&
          orig.type &&
          decided.label.trim().toLowerCase() !== orig.type.trim().toLowerCase();
        const isTextOrOffsetChanged =
          isSpanReplaced ||
          (decided &&
            ((decided.text && orig.text && decided.text.trim() !== orig.text.trim()) ||
              (decided.start !== undefined && Number(decided.start) !== Number(orig.start)) ||
              (decided.end !== undefined && Number(decided.end) !== Number(orig.end))));
        const isManuallyChanged =
          Boolean(decided?.isManual) &&
          (isLabelChanged ||
            isTextOrOffsetChanged ||
            Boolean(decided?.originalLabel && decided.label !== decided.originalLabel));

        if (status === 'relabelled' || isLabelChanged || isTextOrOffsetChanged || isManuallyChanged) {
          status = 'relabelled';
        }

        if (status === 'unreviewed' || !VALIDATION_DECISIONS.includes(status)) {
          counts.unreviewed += 1;
          // No block at all: an unreviewed entity is left exactly as it came.
          const { validation, ...untouched } = orig;
          return untouched;
        }

        counts[status] += 1;

        if (status === 'relabelled') {
          if (isTextOrOffsetChanged) {
            const rejSources = Array.isArray(decided.rejectedAnnotation?.sources)
              ? decided.rejectedAnnotation.sources
              : Array.isArray(orig.sources)
              ? orig.sources
              : orig.source
              ? [orig.source]
              : ['llm'];
            const rejectedAnnotation = {
              text: decided.rejectedAnnotation?.text || decided.originalText || orig.text,
              type: decided.rejectedAnnotation?.type || decided.originalLabel || orig.type,
              label: decided.rejectedAnnotation?.label || decided.originalLabel || orig.type,
              start:
                decided.rejectedAnnotation?.start !== undefined
                  ? Number(decided.rejectedAnnotation.start)
                  : Number(orig.start),
              end:
                decided.rejectedAnnotation?.end !== undefined
                  ? Number(decided.rejectedAnnotation.end)
                  : Number(orig.end),
              sources: rejSources,
              source: decided.rejectedAnnotation?.source || rejSources[0] || 'llm',
              score:
                decided.rejectedAnnotation?.confidence !== undefined
                  ? Number(decided.rejectedAnnotation.confidence)
                  : Number(orig.score ?? 1),
            };
            const decidedAttrs = cleanAttributes(decided?.attributes);
            const { level_1: _oldL1, level_2: _oldL2, ...origRest } = orig;
            return {
              ...origRest,
              text: decided.text,
              type: decided.label || orig.type,
              ...llmSchemaFields(decided.label || orig.type, decided.subtype),
              ...(decided.subtype ? { subtype: decided.subtype } : {}),
              ...(decidedAttrs ? { attributes: decidedAttrs } : {}),
              start: Number(decided.start),
              end: Number(decided.end),
              sources: ['manual'],
              source: 'manual',
              ...runnerUpOverlay(orig, decided.runnerUp || decided.originalLabel || orig.type),
              rejected_annotation: rejectedAnnotation,
              validation: {
                status: 'relabelled',
                original_type: decided.originalLabel || orig.type,
                original_text: rejectedAnnotation.text,
                original_start: rejectedAnnotation.start,
                original_end: rejectedAnnotation.end,
                original_sources: rejSources,
                rejected_annotation: rejectedAnnotation,
              },
            };
          }

          const decidedAttrs = cleanAttributes(decided?.attributes);
          const { level_1: _oldL1, level_2: _oldL2, ...origRest } = orig;
          return {
            ...origRest,
            // The corrected type is what a consumer reads; what the pipeline
            // said is preserved beside it. The stored originalLabel wins over
            // the record's own type, because after one round trip the record
            // already carries the correction and would otherwise report it as
            // the original.
            type: decided.label,
            ...llmSchemaFields(decided.label, decided.subtype),
            ...(decided.subtype ? { subtype: decided.subtype } : {}),
            ...(decidedAttrs ? { attributes: decidedAttrs } : {}),
            ...runnerUpOverlay(orig, decided.runnerUp || decided.originalLabel || orig.type),
            validation: { status, original_type: decided.originalLabel || orig.type },
          };
        }

        const confirmedAttrs = cleanAttributes(decided?.attributes);
        return {
          ...orig,
          ...(decided?.subtype ? llmSchemaFields(decided.label || orig.type, decided.subtype) : {}),
          ...(decided?.subtype ? { subtype: decided.subtype } : {}),
          ...(confirmedAttrs ? { attributes: confirmedAttrs } : {}),
          validation: { status },
        };
      });

      /*
       * Spans with no counterpart in the record are the annotator's own, and
       * are appended rather than merged in, so the pipeline's own list keeps the
       * order and the shape it arrived in. They carry no mean_logprob or runner
       * up: those describe a model's uncertainty, and there is none here. The
       * 'added' status and the human source keep them identifiable after a
       * round trip, which is how they stay out of the pipeline baseline on
       * re-import.
       */
      const judgedFullKeys = new Set(
        judged.map((j) => `${Number(j.start)}:${Number(j.end)}:${String(j.type || j.label || '').trim().toLowerCase()}`)
      );
      const additions = segEntities
        .filter((e) => {
          if (matchedDecisionEntries.has(e)) return false;
          const fullKey = `${Number(e.start)}:${Number(e.end)}:${String(e.label || '').trim().toLowerCase()}`;
          return (
            !consumedReplacementSpans.has(fullKey) &&
            !judgedFullKeys.has(fullKey) &&
            e.status !== 'deleted' &&
            e.validationStatus !== 'rejected'
          );
        })
        .sort((a, b) => a.start - b.start || b.end - a.end || String(a.label || '').localeCompare(String(b.label || '')))
        .map((e) => {
          counts.added += 1;
          const addedAttrs = cleanAttributes(e.attributes);
          return {
            text: e.text,
            type: e.label,
            ...llmSchemaFields(e.label, e.subtype),
            ...(e.subtype ? { subtype: e.subtype } : {}),
            ...(addedAttrs ? { attributes: addedAttrs } : {}),
            start: e.start,
            end: e.end,
            score: 1.0,
            sources: ['human'],
            validation: { status: 'added' },
          };
        });

      const mergedEntities = judged.concat(additions);
      const { entities, nestedCount, overlappingCount } = annotateOverlapMetadata(mergedEntities);
      const hasEntities = entities.length > 0;
      const complete = hasEntities ? counts.unreviewed === 0 : seg.nothingToValidate === true;

      totals.passages += 1;
      if (complete) totals.complete_passages += 1;
      totals.entities += entities.length;
      totals.confirmed += counts.confirmed;
      totals.rejected += counts.rejected;
      totals.relabelled += counts.relabelled;
      totals.added += counts.added;
      totals.unreviewed += counts.unreviewed;

      const metadataEntitiesRaw = metadataSegEntities
        .sort((a, b) => a.start - b.start || b.end - a.end || String(a.label || '').localeCompare(String(b.label || '')))
        .map((e) => {
          const metaAttrs = cleanAttributes(e.attributes);
          return {
            text: e.text,
            type: e.label,
            ...(e.subtype ? { subtype: e.subtype } : {}),
            ...(metaAttrs ? { attributes: metaAttrs } : {}),
            start: e.start,
            end: e.end,
            score: 1.0,
            sources: ['human'],
            validation: { status: 'added' },
          };
        });
      const metadataOverlap = annotateOverlapMetadata(metadataEntitiesRaw);

      const segRels = Array.isArray(seg.relationships) ? seg.relationships : [];
      const hasAnyRelDecisionOrSync = segRels.some(
        (r) =>
          (r.validationStatus && r.validationStatus !== 'unreviewed') ||
          (r.entitySyncStatus && r.entitySyncStatus !== 'ok')
      );
      let exportedRelationships;
      let relSummary;
      if (segRels.length > 0 && hasAnyRelDecisionOrSync) {
        const relCounts = { confirmed: 0, rejected: 0, edited: 0, added: 0, unreviewed: 0 };
        exportedRelationships = segRels.map((r) => {
          const origHead = r.originalHeadEntity || r.head_entity;
          const origHeadType = r.originalHeadEntityType || r.head_entity_type;
          const origRel = r.originalRelationship || r.relationship;
          const origTail = r.originalTailEntity || r.tail_entity;
          const origTailType = r.originalTailEntityType || r.tail_entity_type;

          const swappedDirection =
            origHead === r.tail_entity &&
            origTail === r.head_entity &&
            origHead !== origTail;
          const relabelledRelationship = Boolean(r.originalRelationship && r.originalRelationship !== r.relationship);
          const headOrTailChanged =
            !swappedDirection &&
            ((r.originalHeadEntity && r.originalHeadEntity !== r.head_entity) ||
              (r.originalTailEntity && r.originalTailEntity !== r.tail_entity));
          const entityTypeUpdated =
            !swappedDirection &&
            ((r.originalHeadEntityType && r.originalHeadEntityType !== r.head_entity_type) ||
              (r.originalTailEntityType && r.originalTailEntityType !== r.tail_entity_type));

          const changes = [];
          if (swappedDirection) changes.push('swapped_direction');
          if (relabelledRelationship) changes.push('relabelled_relationship');
          if (headOrTailChanged) changes.push('changed_entities');
          if (entityTypeUpdated) changes.push('entity_type_updated');

          let st = r.validationStatus || 'unreviewed';
          if (
            st === 'confirmed' &&
            (swappedDirection || relabelledRelationship || headOrTailChanged)
          ) {
            st = 'edited';
          }

          if (relCounts[st] !== undefined) relCounts[st] += 1;
          else relCounts.unreviewed += 1;

          const isHumanModified = st === 'edited' || st === 'added';
          const baseRel = {
            head_entity: r.head_entity,
            head_entity_type: r.head_entity_type,
            relationship: r.relationship,
            tail_entity_type: r.tail_entity_type,
            tail_entity: r.tail_entity,
            ...(r.extractable ? { extractable: r.extractable } : {}),
            ...(r.expression_type ? { expression_type: r.expression_type } : {}),
            ...(r.evidence ? { evidence: r.evidence } : {}),
            ...(r.reasoning ? { reasoning: r.reasoning } : {}),
            ...(r.entitySyncStatus && r.entitySyncStatus !== 'ok'
              ? { entity_sync_status: r.entitySyncStatus }
              : {}),
            ...(isHumanModified ? { source: 'human' } : {}),
          };

          if (st === 'unreviewed') return baseRel;

          const originalLlmPrediction = {
            head_entity: origHead,
            head_entity_type: origHeadType,
            relationship: origRel,
            tail_entity_type: origTailType,
            tail_entity: origTail,
            source: 'llm',
          };

          if (st === 'added') {
            return {
              ...baseRel,
              validation: { status: 'added' },
            };
          }

          if (st === 'rejected') {
            return {
              ...baseRel,
              validation: {
                status: 'rejected',
                original_llm_prediction: originalLlmPrediction,
              },
            };
          }

          if (st === 'edited' || changes.length > 0) {
            return {
              ...baseRel,
              validation: {
                status: st,
                ...(changes.length > 0 ? { changes } : {}),
                original_llm_prediction: originalLlmPrediction,
              },
            };
          }

          return {
            ...baseRel,
            validation: { status: st },
          };
        });
        relSummary = {
          relationships: exportedRelationships.length,
          ...relCounts,
          complete: relCounts.unreviewed === 0,
        };
      }

      records.push({
        ...source,
        entities,
        ...(exportedRelationships ? { relationships: exportedRelationships } : {}),
        ...(metadataOverlap.entities.length > 0 ? { metadata_entities: metadataOverlap.entities } : {}),
        validation_summary: {
          entities: entities.length,
          ...counts,
          ...(overlappingCount > 0
            ? {
                nested_spans: nestedCount,
                overlapping_spans: overlappingCount,
              }
            : {}),
          complete,
          ...(hasEntities ? {} : { nothing_to_validate: seg.nothingToValidate === true }),
        },
        ...(relSummary ? { relationship_validation_summary: relSummary } : {}),
      });
    });
  });

  return { records, totals };
}

function stripUndefined(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

/** BIO tags aligned to tokens, with any boundary disagreement counted. */
function toBIO(text, spans, issues) {
  const tokens = tokenize(text);
  const tags = new Array(tokens.length).fill('O');

  for (const span of spans) {
    const covered = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.start < span.end && t.end > span.start) covered.push(i);
    }
    if (covered.length === 0) {
      if (issues) issues.spans_without_tokens += 1;
      continue;
    }
    const first = tokens[covered[0]];
    const last = tokens[covered[covered.length - 1]];
    if (issues && (first.start !== span.start || last.end !== span.end)) {
      issues.token_boundary_mismatch += 1;
    }
    covered.forEach((idx, n) => {
      tags[idx] = `${n === 0 ? 'B' : 'I'}-${span.label}`;
    });
  }

  return { tokens, tags };
}

function emptyIssues() {
  return {
    unverified_spans_excluded: 0,
    rejected_excluded: 0,
    low_confidence_excluded: 0,
    below_confidence_excluded: 0,
    empty_text_dropped: 0,
    crossing_sentence_dropped: 0,
    offset_invalid_dropped: 0,
    offset_mismatch_dropped: 0,
    offset_realigned: 0,
    duplicates_removed: 0,
    overlaps_removed: 0,
    token_boundary_mismatch: 0,
    spans_without_tokens: 0,
  };
}

function normalizeOptions(options = {}) {
  const ratios = options.splitRatios || { train: 0.8, dev: 0.1, test: 0.1 };
  return {
    verifiedOnly: Boolean(options.verifiedOnly),
    includeLowConfidence: Boolean(options.includeLowConfidence),
    includeEmpty: options.includeEmpty !== false,
    resolveOverlaps: options.resolveOverlaps !== false,
    minConfidence: Number(options.minConfidence || 0),
    split: Boolean(options.split),
    splitRatios: ratios,
    withTokens: Boolean(options.withTokens),
  };
}

/**
 * One row per sentence, in document order.
 *
 * A row's `review.verified` is true when at least one span on it was signed
 * off by a person. An empty sentence carries no such evidence, so a gold
 * export cannot confirm it was read — those are counted separately in the
 * manifest as `empty_rows_unverifiable` rather than quietly included.
 */
function buildRows(documents, options = {}) {
  const opts = normalizeOptions(options);
  const issues = emptyIssues();
  const rows = [];

  let emptyUnverifiable = 0;

  documents.forEach((doc) => {
    const docId = String(doc._id || '');
    (doc.segments || []).forEach((seg) => {
      const segmentText = seg.text || '';
      const sentences = splitSentencesWithOffsets(segmentText);
      const entities = (seg.entities || []).filter((e) => e && e.field !== 'metadata');

      sentences.forEach((sentence, lineIndex) => {
        const inSentence = entities.filter(
          (e) => e.start >= sentence.start && e.start < sentence.end
        );
        const { text, spans } = spansForSentence(
          segmentText,
          sentence,
          inSentence,
          opts,
          issues
        );

        if (!text) return;

        const verifiedSpans = spans.filter((s) => s.verified).length;
        const rowVerified = verifiedSpans > 0;

        if (spans.length === 0) {
          if (!opts.includeEmpty) return;
          if (opts.verifiedOnly) {
            // No signed-off span means no evidence anyone read this sentence.
            emptyUnverifiable += 1;
            return;
          }
        }

        const rowOverlap = opts.resolveOverlaps
          ? { entities: spans, nestedCount: 0, overlappingCount: 0 }
          : annotateOverlapMetadata(spans);

        const id = `${docId || doc.filename}:${seg.index}:${lineIndex}`;
        const row = {
          id,
          document: doc.filename,
          document_id: docId || undefined,
          segment_index: seg.index,
          line_index: lineIndex,
          page: seg.page || 1,
          section: seg.section || seg.heading || `Section ${seg.index + 1}`,
          text,
          entities: rowOverlap.entities,
          review: {
            verified: rowVerified,
            verified_spans: verifiedSpans,
            model_spans: spans.filter((s) => s.origin === 'model').length,
            human_spans: spans.filter((s) => s.origin === 'human').length,
            total_spans: spans.length,
            ...(rowOverlap.overlappingCount > 0
              ? {
                  nested_spans: rowOverlap.nestedCount,
                  overlapping_spans: rowOverlap.overlappingCount,
                }
              : {}),
          },
        };

        if (opts.withTokens) {
          const { tokens, tags } = toBIO(text, spans, issues);
          row.tokens = tokens.map((t) => t.text);
          row.token_offsets = tokens.map((t) => [t.start, t.end]);
          row.ner_tags = tags;
        }

        if (opts.split) row.split = assignSplit(id, opts.splitRatios);

        rows.push(row);
      });
    });
  });

  return { rows, issues, emptyUnverifiable, options: opts };
}

function bioLabelList() {
  const labels = ['O'];
  CANONICAL_TYPES.forEach((t) => {
    labels.push(`B-${t}`);
    labels.push(`I-${t}`);
  });
  return labels;
}

function buildManifest(documents, built, extra = {}) {
  const { rows, issues, emptyUnverifiable, options } = built;

  const byLabel = {};
  let entities = 0;
  let verifiedEntities = 0;
  let humanEntities = 0;
  let rowsWithEntities = 0;
  const splits = {};

  rows.forEach((row) => {
    if (row.entities.length > 0) rowsWithEntities += 1;
    if (row.split) splits[row.split] = (splits[row.split] || 0) + 1;
    row.entities.forEach((e) => {
      entities += 1;
      if (e.verified) verifiedEntities += 1;
      if (e.origin === 'human') humanEntities += 1;
      byLabel[e.label] = (byLabel[e.label] || 0) + 1;
    });
  });

  const bioLabels = bioLabelList();

  return {
    schema_version: SCHEMA_VERSION,
    created_at: new Date().toISOString(),
    purpose: options.verifiedOnly
      ? 'gold benchmark: human-verified spans only'
      : options.includeLowConfidence
        ? 'pre-annotation dump: every span the model proposed, reviewed or not'
        : 'training data: human-verified spans plus model spans that cleared the confidence threshold',
    source: {
      documents: documents.map((d) => ({
        id: String(d._id || ''),
        filename: d.filename,
        confidence_threshold: d.threshold,
        segments: (d.segments || []).length,
      })),
      model: 'AgNER-BERTa',
      base_model: 'roberta-base',
    },
    selection: {
      verified_only: options.verifiedOnly,
      include_low_confidence_spans: options.includeLowConfidence,
      include_empty_sentences: options.includeEmpty,
      resolve_overlaps: options.resolveOverlaps,
      min_confidence: options.minConfidence,
    },
    counts: {
      rows: rows.length,
      rows_with_entities: rowsWithEntities,
      rows_without_entities: rows.length - rowsWithEntities,
      entities,
      verified_entities: verifiedEntities,
      model_entities: entities - humanEntities,
      human_entities: humanEntities,
      by_label: byLabel,
    },
    // A sentence a person read and found empty leaves no trace in the current
    // schema, so a gold export cannot vouch for these and leaves them out.
    empty_rows_unverifiable: emptyUnverifiable,
    quality: issues,
    labels: CANONICAL_TYPES.slice(),
    model_labels: CANONICAL_TYPES.filter((t) => !ANNOTATOR_ONLY_LABELS.includes(t)),
    annotator_only_labels: ANNOTATOR_ONLY_LABELS.slice(),
    bio_labels: bioLabels,
    bio_label_to_id: Object.fromEntries(bioLabels.map((l, i) => [l, i])),
    splits: Object.keys(splits).length ? splits : undefined,
    ...extra,
  };
}

/* ---------------------------------- writers --------------------------------- */

const toJsonl = (rows) => rows.map((r) => JSON.stringify(r)).join('\n');

/** Hugging Face token-classification shape: tokens plus integer tag ids. */
function toHuggingFace(rows) {
  const labels = bioLabelList();
  const ids = Object.fromEntries(labels.map((l, i) => [l, i]));
  return rows
    .map((row) => {
      const tags = row.ner_tags || [];
      return JSON.stringify({
        id: row.id,
        tokens: row.tokens || [],
        ner_tags: tags.map((t) => ids[t] ?? 0),
        ner_tags_text: tags,
        split: row.split,
      });
    })
    .join('\n');
}

/** CoNLL-2003 style: one token per line, blank line between sentences. */
function toCoNLL(rows) {
  const blocks = rows.map((row) => {
    const header = `# id = ${row.id}`;
    const lines = (row.tokens || []).map((tok, i) => `${tok}\t${(row.ner_tags || [])[i] || 'O'}`);
    return [header, ...lines].join('\n');
  });
  return `${blocks.join('\n\n')}\n`;
}

/** spaCy's JSONL shape, ready for srsly + DocBin conversion. */
function toSpacy(rows) {
  return rows
    .map((row) =>
      JSON.stringify({
        text: row.text,
        entities: row.entities.map((e) => [e.start, e.end, e.label]),
        meta: { id: row.id, verified: row.review.verified, split: row.split },
      })
    )
    .join('\n');
}

module.exports = {
  SCHEMA_VERSION,
  ANNOTATOR_ONLY_LABELS,
  VALIDATION_DECISIONS,
  annotateOverlapMetadata,
  buildAnnotatedRecords,
  buildValidatedRecords,
  buildRows,
  buildManifest,
  bioLabelList,
  tokenize,
  toBIO,
  isVerifiedSpan,
  assignSplit,
  toJsonl,
  toHuggingFace,
  toCoNLL,
  toSpacy,
};
