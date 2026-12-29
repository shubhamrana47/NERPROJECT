/**
 * Document Controller
 * Handles document upload, listing, retrieval, and deletion
 */

const mongoose = require('mongoose');
const Document = require('../models/Document');
const SegmentDoc = require('../models/SegmentDoc');
const { CANONICAL_TYPES, normalizeLabel, resolveCanonicalLabelAndSubtype } = require('../utils/exportUtils');
const { parseDocument } = require('../services/jsonParser');
const { computeStats, isAiEnabled } = require('../services/nerService');
const { buildProvidedRelationships } = require('../services/relationshipSync');
const {
  shouldUseCollectionStorage,
  isCollectionBacked,
  registerIngestion,
  registerPendingBuilder,
  clearPendingBuilder,
  ensureRangeIngested,
  getSegmentsRange,
  getAllSegments,
  deleteDocumentSegments,
  recomputeDocumentStats,
} = require('../services/segmentStore');

const VALIDATION_STATUSES = ['unreviewed', 'confirmed', 'rejected', 'relabelled', 'added'];
const INITIAL_SYNC_BATCH = Math.max(1, Number(process.env.INITIAL_SYNC_BATCH || 15));
const BG_CHUNK_SIZE = Math.max(10, Number(process.env.BG_INGEST_CHUNK_SIZE || 50));
const BG_CONCURRENCY = Math.max(1, Math.min(4, Number(process.env.BG_INGEST_CONCURRENCY || 2)));

/** A span a person added is not part of what the pipeline proposed. */
const isAddedByHand = (e) => {
  if (!e || typeof e !== 'object') return false;
  if (e.validationStatus === 'added' || e.validation?.status === 'added') return true;
  if (
    e.rejectedAnnotation ||
    e.rejected_annotation ||
    (Array.isArray(e.originalSources) &&
      e.originalSources.some((s) => s !== 'human' && s !== 'manual'))
  ) {
    return false;
  }
  const srcs = Array.isArray(e.sources) ? e.sources : e.source ? [e.source] : [];
  if (srcs.length > 0 && srcs.every((s) => s === 'human' || s === 'manual')) {
    return true;
  }
  return false;
};

/**
 * Entities that arrived with a pipeline file, loaded as they are.
 *
 * Nothing is invented and nothing is re-predicted: the type becomes the label,
 * the pipeline's score becomes the confidence, and every offset is checked
 * against the passage text so a span can never point at the wrong characters.
 * The entity's own metadata is not copied here — the untouched record is kept
 * in sourceRecord, and the export rebuilds from that.
 *
 * A validated file uploaded again brings its decisions back through each
 * entity's `validation` block.
 */
const isWordChar = (ch) => Boolean(ch && /[A-Za-z0-9]/.test(ch));

function hasCleanBoundaries(text, start, end) {
  const first = text[start];
  const last = text[end - 1];
  const before = start > 0 ? text[start - 1] : '';
  const after = end < text.length ? text[end] : '';
  return (!isWordChar(first) || !isWordChar(before)) && (!isWordChar(last) || !isWordChar(after));
}

function findNextMatch(text, lower, needle, needleLower, fromPos, usedKeys, { exactCase, requireBoundary, allowUsed }) {
  const hay = exactCase ? text : lower;
  const sub = exactCase ? needle : needleLower;
  let pos = Math.max(0, fromPos);
  while (pos <= hay.length - sub.length) {
    const idx = hay.indexOf(sub, pos);
    if (idx === -1) return -1;
    const end = idx + needle.length;
    const key = `${idx}:${end}`;
    if ((!requireBoundary || hasCleanBoundaries(text, idx, end)) && (allowUsed || !usedKeys.has(key))) {
      return idx;
    }
    pos = idx + 1;
  }
  return -1;
}

/**
 * Resolves missing character offsets for LLM pre-annotated entities
 * (e.g., `{ text, entity, level_1 }` without `start`/`end`) using sequential
 * word-boundary-aware matching against `text`.
 */
function resolveProvidedOffsets(provided, text) {
  const lower = text.toLowerCase();
  const usedKeys = new Set();
  let cursor = 0;

  return provided.map((raw) => {
    if (!raw || typeof raw !== 'object') return raw;
    const entityText = String(raw.text ?? '').trim();
    if (!entityText) return raw;

    const hasExplicitOffsets =
      raw.start !== undefined &&
      raw.end !== undefined &&
      Number.isFinite(Number(raw.start)) &&
      Number.isFinite(Number(raw.end));

    if (hasExplicitOffsets) {
      const s = Number(raw.start);
      const e = Number(raw.end);
      if (e > s && e <= text.length && text.slice(s, e) === entityText) {
        usedKeys.add(`${s}:${e}`);
        if (s >= cursor) cursor = e;
      }
      return raw;
    }

    const needleLower = entityText.toLowerCase();
    const attempts = [
      [cursor, true, true, false],
      [cursor, false, true, false],
      [0, true, true, false],
      [0, false, true, false],
      [cursor, true, false, false],
      [cursor, false, false, false],
      [0, true, false, false],
      [0, false, false, false],
      [0, false, true, true],
      [0, false, false, true],
    ];

    let idx = -1;
    for (const [fromPos, exactCase, requireBoundary, allowUsed] of attempts) {
      idx = findNextMatch(text, lower, entityText, needleLower, fromPos, usedKeys, {
        exactCase,
        requireBoundary,
        allowUsed,
      });
      if (idx !== -1) break;
    }

    if (idx === -1) return raw;

    const end = idx + entityText.length;
    usedKeys.add(`${idx}:${end}`);
    if (idx >= cursor) cursor = end;
    return {
      ...raw,
      start: idx,
      end,
      text: text.slice(idx, end),
    };
  });
}

function buildProvidedEntities(provided, text, ingest) {
  const out = [];
  const resolvedSourceEntities = [];
  const withOffsets = resolveProvidedOffsets(provided, text);

  for (const raw of withOffsets) {
    if (!raw || typeof raw !== 'object') continue;

    const entityText = String(raw.text ?? '').trim();
    const rawType = String(raw.type ?? raw.entity ?? '').trim();
    const start = Number(raw.start);
    const end = Number(raw.end);

    const usable =
      entityText &&
      rawType &&
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      end > start &&
      end <= text.length &&
      text.slice(start, end) === entityText;

    if (!usable) {
      ingest.skippedOffsets += 1;
      continue;
    }

    const { label, subtype: resolvedSubtype } = resolveCanonicalLabelAndSubtype(
      rawType,
      raw.level_1,
      raw.level_2,
      raw.subtype
    );
    const block = raw.validation && typeof raw.validation === 'object' ? raw.validation : null;
    const restored =
      block && VALIDATION_STATUSES.includes(block.status) ? block.status : 'unreviewed';
    if (block && restored !== 'unreviewed') ingest.restoredDecisions += 1;

    // The annotation-axis status mirrors the decision, so a confirmed or
    // relabelled span counts as human-verified in the dataset exports and an
    // unreviewed one does not.
    const statusFor = {
      unreviewed: 'accepted',
      confirmed: 'approved',
      rejected: 'accepted',
      relabelled: 'edited',
      added: 'approved',
    };

    const rawRunnerUp =
      raw.runner_up_label ||
      raw.runner_up_type ||
      raw.runner_up_entity ||
      raw.runnerUp ||
      (typeof raw.runner_up === 'string' ? raw.runner_up : raw.runner_up?.label || raw.runner_up?.type || raw.runner_up?.token) ||
      raw.runner_up_token?.token ||
      (typeof raw.runner_up_token === 'string' ? raw.runner_up_token : null);

    let parsedRunnerUp = undefined;
    if (rawRunnerUp && typeof rawRunnerUp === 'string' && rawRunnerUp.trim()) {
      const clean = rawRunnerUp.trim();
      parsedRunnerUp = CANONICAL_TYPES.includes(clean) ? clean : normalizeLabel(clean);
    }

    const origLabel = restored === 'added' ? undefined : String(block?.original_type || raw.rejected_annotation?.type || raw.rejected_annotation?.label || label);
    const isManuallyChanged = restored === 'relabelled' || Boolean(raw.isManual) || Boolean(raw.rejected_annotation);
    const finalRunnerUp = isManuallyChanged && origLabel ? origLabel : parsedRunnerUp;

    const rawSources = Array.isArray(raw.sources)
      ? raw.sources.map((s) => String(s))
      : raw.source
      ? [String(raw.source)]
      : raw.entity && !raw.type
      ? ['llm']
      : undefined;

    const rejBlock = raw.rejected_annotation || raw.rejectedAnnotation || block?.rejected_annotation;
    const origSources = Array.isArray(rejBlock?.sources)
      ? rejBlock.sources.map((s) => String(s))
      : rawSources;

    // Keep sourceRecord.entities enriched with resolved offsets & canonical type
    // so saveSegmentEntities and buildValidatedRecords can match them cleanly.
    resolvedSourceEntities.push({
      ...raw,
      text: entityText,
      type: raw.type || label,
      ...(resolvedSubtype && !raw.subtype ? { subtype: resolvedSubtype } : {}),
      start,
      end,
      ...(rawSources && !raw.sources ? { sources: rawSources } : {}),
    });

    out.push({
      text: entityText,
      label: restored === 'relabelled' && block.type ? String(block.type).trim() || label : label,
      subtype: resolvedSubtype,
      attributes:
        raw.attributes && typeof raw.attributes === 'object' && !Array.isArray(raw.attributes)
          ? raw.attributes
          : undefined,
      start,
      end,
      confidence: Number.isFinite(Number(raw.score)) ? Number(raw.score) : 1,
      status: statusFor[restored],
      source: restored === 'unreviewed' || restored === 'rejected' ? 'llm' : 'human',
      sources: rawSources,
      validationStatus: restored,
      originalLabel: origLabel,
      originalText: rejBlock?.text || entityText,
      originalStart: rejBlock?.start !== undefined ? Number(rejBlock.start) : start,
      originalEnd: rejBlock?.end !== undefined ? Number(rejBlock.end) : end,
      originalSources: origSources,
      runnerUp: finalRunnerUp,
      originalRunnerUp: parsedRunnerUp,
      isManual: isManuallyChanged,
      ...(rejBlock
        ? {
            rejectedAnnotation: {
              text: String(rejBlock.text || entityText),
              label: String(rejBlock.label || rejBlock.type || origLabel || label),
              type: String(rejBlock.type || rejBlock.label || origLabel || label),
              start: rejBlock.start !== undefined ? Number(rejBlock.start) : start,
              end: rejBlock.end !== undefined ? Number(rejBlock.end) : end,
              sources: Array.isArray(rejBlock.sources) ? rejBlock.sources.map(String) : origSources || ['llm'],
              source: String(rejBlock.source || (Array.isArray(rejBlock.sources) && rejBlock.sources[0]) || 'llm'),
              confidence: Number.isFinite(Number(rejBlock.confidence ?? rejBlock.score ?? raw.score))
                ? Number(rejBlock.confidence ?? rejBlock.score ?? raw.score)
                : 1,
            },
          }
        : {}),
    });
    ingest.provided += 1;
  }

  // Deduplicate spans at the exact same start:end:label offsets (preserving multi-label spans)
  const bySpanKey = new Map();
  for (const item of out) {
    const k = `${item.start}:${item.end}:${String(item.label || '').trim().toLowerCase()}`;
    const existing = bySpanKey.get(k);
    if (!existing) {
      bySpanKey.set(k, item);
    } else {
      const itemHasRej = Boolean(item.rejectedAnnotation);
      const existingHasRej = Boolean(existing.rejectedAnnotation);
      const itemIsPipeline = !isAddedByHand(item);
      const existingIsPipeline = !isAddedByHand(existing);
      if ((itemHasRej && !existingHasRej) || (itemIsPipeline && !existingIsPipeline)) {
        bySpanKey.set(k, item);
      }
    }
  }

  return {
    entities: [...bySpanKey.values()].sort((a, b) => a.start - b.start || b.end - a.end),
    resolvedSourceEntities,
  };
}

// POST /api/documents
// Upload JSON or JSONL document, run model inference, and store in MongoDB
exports.upload = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No JSON or JSONL file uploaded' });

    const rawContent = req.file.buffer.toString('utf-8').trim();
    if (!rawContent) return res.status(400).json({ error: 'Uploaded file is empty' });

    let json;
    const isJsonlExt = req.file.originalname.toLowerCase().endsWith('.jsonl');

    if (isJsonlExt) {
      // Parse as JSON Lines (one JSON object per line)
      const lines = rawContent
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.startsWith('//') && !l.startsWith('#'));

      const records = [];
      for (let i = 0; i < lines.length; i++) {
        try {
          records.push(JSON.parse(lines[i]));
        } catch (err) {
          return res.status(400).json({
            error: `Invalid JSONL format at line ${i + 1}: ${err.message}`,
          });
        }
      }
      if (records.length === 0) {
        return res.status(400).json({ error: 'No valid JSON records found in JSONL file' });
      }
      json = records;
    } else {
      // First attempt standard single JSON.parse
      try {
        json = JSON.parse(rawContent);
      } catch (jsonErr) {
        // Auto-fallback: attempt JSON Lines parsing in case user uploaded a .jsonl with .json or other extension
        const lines = rawContent
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l.length > 0 && !l.startsWith('//') && !l.startsWith('#'));

        let fallbackSuccess = true;
        const records = [];
        for (const line of lines) {
          try {
            records.push(JSON.parse(line));
          } catch (_) {
            fallbackSuccess = false;
            break;
          }
        }

        if (fallbackSuccess && records.length > 0) {
          json = records;
        } else {
          return res.status(400).json({
            error: 'Invalid file format: unable to parse as JSON or JSONL.',
          });
        }
      }
    }

    const threshold = Number(process.env.CONFIDENCE_THRESHOLD || 0.75);
    const parsed = parseDocument(json);
    if (!parsed.length) return res.status(400).json({ error: 'No text found in JSON or JSONL file' });

    const skipNer =
      !isAiEnabled() || req.query.skipNer === 'true' || req.body.skipNer === 'true';

    /*
     * Which workflow this file belongs to is decided here, from the file's own
     * structure, and never from its name. A file whose entities carry a `type`
     * came from the hybrid pipeline and is for validation: its entities are
     * loaded as they are and the model is never run on it. Everything else is
     * the annotation workflow, unchanged.
     */
    const isValidation = parsed.some(
      (seg) => Array.isArray(seg.providedEntities) && seg.providedEntities.length > 0
    );
    const ingest = { provided: 0, skippedOffsets: 0, restoredDecisions: 0 };

    const buildValidationSegment = (seg) => {
      const { providedEntities = [], importedEntities, importedMetadataEntities, ...rest } = seg;
      const { entities, resolvedSourceEntities } = buildProvidedEntities(providedEntities, rest.text, ingest);

      // If the uploaded LLM pre-annotated records used { entity, level_1 } without offsets,
      // update sourceRecord.entities with the resolved offsets/type so validation saves & exports
      // can overwrite them cleanly while preserving relationships and other fields verbatim.
      const hadMissingOffsets = providedEntities.some(
        (e) => e && (e.start === undefined || e.end === undefined || (!e.type && e.entity))
      );
      if (hadMissingOffsets && rest.sourceRecord && typeof rest.sourceRecord === 'object') {
        rest.sourceRecord = {
          ...rest.sourceRecord,
          entities: resolvedSourceEntities,
        };
      }

      /*
       * A validated file carries its own progress: a passage someone read and
       * found empty says so in its summary, and that has to come back or the
       * work would look unfinished on resume.
       */
      const acknowledged =
        rest.sourceRecord?.validation_summary?.nothing_to_validate === true;
      if (acknowledged) ingest.restoredDecisions += 1;

      const relationships = buildProvidedRelationships(
        rest.sourceRecord?.relationships,
        entities
      );

      return {
        ...rest,
        entities,
        /*
         * The pipeline's own output, kept as the baseline to compare against
         * and to undo back to. Spans a person added are excluded: after a
         * round trip they arrive in the file like any other entity, and
         * without this they would show up as something the pipeline proposed.
         */
        originalEntities: entities
          .filter((e) => !isAddedByHand(e))
          .map((e) => ({
            ...e,
            text: e.originalText || e.text,
            label: e.originalLabel || e.label,
            start: e.originalStart !== undefined ? e.originalStart : e.start,
            end: e.originalEnd !== undefined ? e.originalEnd : e.end,
            sources: e.originalSources || e.sources,
          })),
        relationships,
        originalRelationships: relationships
          .filter((r) => r.validationStatus !== 'added' && r.source !== 'human' && r.source !== 'manual')
          .map((r) => ({ ...r })),
        nerStatus: 'provided',
        ...(acknowledged ? { nothingToValidate: true } : {}),
      };
    };

    const buildAnnotationSegment = (seg) => {
      const { importedEntities, importedMetadataEntities, providedEntities, ...rest } = seg;
      const metaText = String(rest.section || '').trim();

      const hasImportedText = Array.isArray(importedEntities) && importedEntities.length > 0;
      const hasImportedMeta = Array.isArray(importedMetadataEntities) && importedMetadataEntities.length > 0;

      // Re-uploading an exported file resumes it: its annotations come back and
      // the model is not asked to read those passages again.
      if (hasImportedText || hasImportedMeta) {
        const restoredText = (hasImportedText ? importedEntities : [])
          .map((e) => ({
            text: String(e.text ?? '').trim(),
            label: String(e.label ?? e.type ?? '').trim(),
            subtype: e.subtype ? String(e.subtype).trim() : undefined,
            attributes:
              e.attributes && typeof e.attributes === 'object' && !Array.isArray(e.attributes)
                ? e.attributes
                : undefined,
            start: Number(e.start),
            end: Number(e.end),
            confidence: e.confidence !== undefined ? Number(e.confidence) : 1,
            status: e.status || (e.source === 'human' ? 'approved' : 'accepted'),
            source: e.source === 'human' || e.source === 'manual' ? e.source : 'model',
            sources: Array.isArray(e.sources) ? e.sources : undefined,
            originalLabel: e.originalLabel,
            originalText: e.originalText,
            originalStart: e.originalStart,
            originalEnd: e.originalEnd,
            originalSources: e.originalSources,
            rejectedAnnotation: e.rejectedAnnotation || e.rejected_annotation,
            runnerUp: e.runnerUp || e.runner_up,
            originalRunnerUp: e.originalRunnerUp || e.original_runner_up || e.runnerUp || e.runner_up,
            isManual: Boolean(e.isManual || e.source === 'human' || e.source === 'manual' || e.status === 'edited'),
          }))
          .filter(
            (e) =>
              e.text &&
              e.label &&
              Number.isFinite(e.start) &&
              Number.isFinite(e.end) &&
              e.end > e.start &&
              e.end <= rest.text.length &&
              rest.text.slice(e.start, e.end) === e.text
          )
          .sort((a, b) => a.start - b.start || a.end - b.end);

        const restoredMeta = (hasImportedMeta ? importedMetadataEntities : [])
          .map((e) => ({
            text: String(e.text ?? '').trim(),
            label: String(e.label ?? e.type ?? '').trim(),
            field: 'metadata',
            subtype: e.subtype ? String(e.subtype).trim() : undefined,
            attributes:
              e.attributes && typeof e.attributes === 'object' && !Array.isArray(e.attributes)
                ? e.attributes
                : undefined,
            start: Number(e.start),
            end: Number(e.end),
            confidence: e.confidence !== undefined ? Number(e.confidence) : 1,
            status: e.status || 'approved',
            source: 'human',
            sources: ['manual'],
            isManual: true,
          }))
          .filter(
            (e) =>
              e.text &&
              e.label &&
              metaText &&
              Number.isFinite(e.start) &&
              Number.isFinite(e.end) &&
              e.end > e.start &&
              e.end <= metaText.length &&
              metaText.slice(e.start, e.end).toLowerCase() === e.text.toLowerCase()
          )
          .sort((a, b) => a.start - b.start || a.end - b.end);

        const restored = [...restoredMeta, ...restoredText];
        const relationships = buildProvidedRelationships(
          rest.sourceRecord?.relationships,
          restoredText
        );

        return {
          ...rest,
          entities: restored,
          originalEntities: restoredText.filter((e) => e.source === 'model'),
          relationships,
          originalRelationships: relationships.map((r) => ({ ...r })),
          nerStatus: restored.length > 0 ? 'done' : skipNer ? 'skipped' : 'pending',
        };
      }

      const relationships = buildProvidedRelationships(rest.sourceRecord?.relationships, []);
      return {
        ...rest,
        entities: [],
        originalEntities: [],
        relationships,
        originalRelationships: relationships.map((r) => ({ ...r })),
        nerStatus: skipNer ? 'skipped' : 'pending',
      };
    };

    const buildSegment = isValidation ? buildValidationSegment : buildAnnotationSegment;
    const kind = isValidation ? 'validate' : 'annotate';

    // Separate Segment collection + fast initial batch + background chunked ingestion
    if (shouldUseCollectionStorage()) {
      const initialSlice = parsed.slice(0, INITIAL_SYNC_BATCH);
      const remainingSlice = parsed.slice(INITIAL_SYNC_BATCH);
      const initialSegments = initialSlice.map(buildSegment);
      const hasRemaining = remainingSlice.length > 0;

      const doc = await Document.create({
        filename: req.file.originalname,
        threshold,
        kind,
        storageMode: 'collection',
        totalSegments: parsed.length,
        ingestedCount: initialSegments.length,
        ingestionStatus: hasRemaining ? 'ingesting' : 'complete',
        ingestionError: null,
        segments: [],
        stats: computeStats(initialSegments),
      });

      const insertedInitial = await SegmentDoc.insertMany(
        initialSegments.map((s) => ({ ...s, documentId: doc._id })),
        { ordered: false }
      );
      const initialPlain = insertedInitial
        .map((s) => (typeof s.toObject === 'function' ? s.toObject() : s))
        .sort((a, b) => a.index - b.index);

      if (hasRemaining) {
        const insertedIndexes = new Set(initialSegments.map((s) => Number(s.index)));
        const inFlightIndexes = new Set();

        const safeInsertBatch = async (builtSegments) => {
          if (!builtSegments.length) return 0;
          try {
            await SegmentDoc.insertMany(
              builtSegments.map((s) => ({ ...s, documentId: doc._id })),
              { ordered: false }
            );
            return builtSegments.length;
          } catch (insErr) {
            if (insErr && (insErr.code === 11000 || Array.isArray(insErr.writeErrors))) {
              const dupes = Array.isArray(insErr.writeErrors)
                ? insErr.writeErrors.filter((e) => e.code === 11000).length
                : 1;
              const nonDupes = Array.isArray(insErr.writeErrors)
                ? insErr.writeErrors.length - dupes
                : 0;
              if (nonDupes === 0) return Math.max(0, builtSegments.length - dupes);
            }
            throw insErr;
          }
        };

        const ingestSlice = async (parsedItems) => {
          const toInsert = parsedItems.filter((item) => {
            const idx = Number(item.index);
            if (insertedIndexes.has(idx) || inFlightIndexes.has(idx)) return false;
            inFlightIndexes.add(idx);
            return true;
          });
          if (toInsert.length === 0) return 0;
          try {
            const built = toInsert.map(buildSegment);
            const added = await safeInsertBatch(built);
            toInsert.forEach((item) => {
              insertedIndexes.add(Number(item.index));
              inFlightIndexes.delete(Number(item.index));
            });
            await Document.updateOne(
              { _id: doc._id },
              { $set: { ingestedCount: insertedIndexes.size } }
            );
            return added;
          } catch (err) {
            toInsert.forEach((item) => inFlightIndexes.delete(Number(item.index)));
            throw err;
          }
        };

        registerPendingBuilder(doc._id, {
          ingestRange: async (from, limit) => {
            const start = Math.max(0, Number(from) || 0);
            const end = Math.min(parsed.length, start + Math.max(1, Number(limit) || INITIAL_SYNC_BATCH));
            if (start >= parsed.length) return false;
            await ingestSlice(parsed.slice(start, end));
            return true;
          },
        });

        const bgPromise = (async () => {
          try {
            const chunks = [];
            for (let i = 0; i < remainingSlice.length; i += BG_CHUNK_SIZE) {
              chunks.push(remainingSlice.slice(i, i + BG_CHUNK_SIZE));
            }
            let cursor = 0;
            const worker = async () => {
              while (cursor < chunks.length) {
                const chunkIdx = cursor;
                cursor += 1;
                await new Promise((resolve) => setImmediate(resolve));
                await ingestSlice(chunks[chunkIdx]);
              }
            };
            await Promise.all(
              Array.from({ length: Math.min(BG_CONCURRENCY, chunks.length) }, () => worker())
            );

            const finalStats = await recomputeDocumentStats(doc);
            await Document.updateOne(
              { _id: doc._id },
              {
                $set: {
                  ingestionStatus: 'complete',
                  ingestedCount: parsed.length,
                  stats: finalStats,
                },
              }
            );
          } catch (bgErr) {
            console.error(`Background ingestion failed for document ${doc._id}:`, bgErr);
            await Document.updateOne(
              { _id: doc._id },
              {
                $set: {
                  ingestionStatus: 'failed',
                  ingestionError: bgErr.message || 'Background ingestion failed',
                },
              }
            ).catch(() => {});
          } finally {
            clearPendingBuilder(doc._id);
          }
        })();
        registerIngestion(doc._id, bgPromise);
      }

      const responseObj = {
        ...(typeof doc.toObject === 'function' ? doc.toObject() : doc),
        segments: initialPlain,
      };
      if (isValidation) responseObj.ingest = ingest;
      return res.status(201).json(responseObj);
    }

    // Legacy / unit-test embedded storage fallback (when no MongoDB connection is active)
    const segments = parsed.map(buildSegment);
    const doc = await Document.create({
      filename: req.file.originalname,
      threshold,
      kind,
      storageMode: 'embedded',
      totalSegments: segments.length,
      ingestedCount: segments.length,
      ingestionStatus: 'complete',
      segments,
      stats: computeStats(segments),
    });
    if (isValidation) {
      return res.status(201).json({ ...doc.toObject(), ingest });
    }
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
};

// POST /api/documents/restore
// Re-creates a document in MongoDB from the client's in-memory session state
// using its original _id when post-export TTL cleanup deleted it while the
// user still had the document open in their browser tab.
exports.restore = async (req, res, next) => {
  try {
    const body = req.body || {};
    const { _id, filename, kind, threshold, segments } = body;
    if (!Array.isArray(segments) || segments.length === 0) {
      return res.status(400).json({ error: 'segments array is required to restore document' });
    }

    const validId = _id && mongoose.Types.ObjectId.isValid(String(_id)) ? String(_id) : null;
    if (validId) {
      const existing = await Document.findById(validId);
      if (existing) {
        if (existing.expireAt || existing.exportedAt) {
          existing.expireAt = null;
          existing.exportedAt = null;
          await existing.save();
          if (isCollectionBacked(existing)) {
            await SegmentDoc.updateMany(
              { documentId: existing._id, expireAt: { $ne: null } },
              { $set: { expireAt: null } }
            );
          }
        }
        return res.json({ ok: true, _id: existing._id, restored: false });
      }
    }

    const cleanEntity = (e) => {
      if (!e || typeof e !== 'object') return null;
      const copy = { ...e };
      if (!copy._id || String(copy._id).startsWith('temp_') || !mongoose.Types.ObjectId.isValid(String(copy._id))) {
        delete copy._id;
      }
      return copy;
    };

    const sanitizedSegments = segments
      .filter((seg) => seg && typeof seg === 'object')
      .map((seg, idx) => ({
        index: seg.index != null ? Number(seg.index) : idx,
        page: seg.page,
        paragraph: seg.paragraph,
        path: seg.path,
        section: seg.section,
        heading: seg.heading,
        sourceRecord: seg.sourceRecord,
        passageId: seg.passageId,
        passageTag: seg.passageTag,
        crops: Array.isArray(seg.crops) ? seg.crops : [],
        stages: Array.isArray(seg.stages) ? seg.stages : [],
        subjects: Array.isArray(seg.subjects) ? seg.subjects : [],
        nerStatus: seg.nerStatus || 'skipped',
        ...(seg.nothingToValidate ? { nothingToValidate: true } : {}),
        text: seg.text || '',
        entities: (Array.isArray(seg.entities) ? seg.entities : []).map(cleanEntity).filter(Boolean),
        originalEntities: (Array.isArray(seg.originalEntities) ? seg.originalEntities : [])
          .map(cleanEntity)
          .filter(Boolean),
        rejectedAnnotations: Array.isArray(seg.rejectedAnnotations) ? seg.rejectedAnnotations : [],
        relationships: (Array.isArray(seg.relationships) ? seg.relationships : []).map(cleanEntity).filter(Boolean),
        originalRelationships: (Array.isArray(seg.originalRelationships) ? seg.originalRelationships : [])
          .map(cleanEntity)
          .filter(Boolean),
      }));

    if (shouldUseCollectionStorage()) {
      const payload = {
        ...(validId ? { _id: new mongoose.Types.ObjectId(validId) } : {}),
        filename: filename || 'restored.jsonl',
        kind: kind === 'validate' ? 'validate' : 'annotate',
        threshold: Number.isFinite(Number(threshold)) ? Number(threshold) : Number(process.env.CONFIDENCE_THRESHOLD || 0.75),
        storageMode: 'collection',
        totalSegments: sanitizedSegments.length,
        ingestedCount: sanitizedSegments.length,
        ingestionStatus: 'complete',
        segments: [],
        stats: computeStats(
          sanitizedSegments.map((s) => ({ entities: s.entities.filter((e) => e.status !== 'deleted') }))
        ),
        exportedAt: null,
        expireAt: null,
      };
      const created = await Document.create(payload);
      if (sanitizedSegments.length > 0) {
        await SegmentDoc.insertMany(
          sanitizedSegments.map((s) => ({ ...s, documentId: created._id, expireAt: null })),
          { ordered: false }
        );
      }
      return res.status(201).json({ ok: true, _id: created._id, restored: true });
    }

    const payload = {
      ...(validId ? { _id: new mongoose.Types.ObjectId(validId) } : {}),
      filename: filename || 'restored.jsonl',
      kind: kind === 'validate' ? 'validate' : 'annotate',
      threshold: Number.isFinite(Number(threshold)) ? Number(threshold) : Number(process.env.CONFIDENCE_THRESHOLD || 0.75),
      storageMode: 'embedded',
      totalSegments: sanitizedSegments.length,
      ingestedCount: sanitizedSegments.length,
      ingestionStatus: 'complete',
      segments: sanitizedSegments,
      stats: computeStats(
        sanitizedSegments.map((s) => ({ entities: s.entities.filter((e) => e.status !== 'deleted') }))
      ),
      exportedAt: null,
      expireAt: null,
    };

    const created = await Document.create(payload);
    return res.status(201).json({ ok: true, _id: created._id, restored: true });
  } catch (err) {
    // Handle concurrent restore race gracefully if the same _id was just re-created
    if (err && err.code === 11000 && req.body?._id) {
      return res.json({ ok: true, _id: req.body._id, restored: false });
    }
    next(err);
  }
};

// GET /api/documents
// List all documents (metadata only, excluding large segment payloads)
exports.list = async (_req, res, next) => {
  try {
    res.json(await Document.find({}, '-segments').sort({ createdAt: -1 }));
  } catch (err) {
    next(err);
  }
};

// GET /api/documents/:id
// Get document by ID (hydrates segments for collection-backed documents)
exports.get = async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Not found' });
    if (isCollectionBacked(doc)) {
      const from = req.query.from !== undefined ? Number(req.query.from) : null;
      const limit = req.query.limit !== undefined ? Number(req.query.limit) : null;
      const segments =
        from !== null || limit !== null
          ? await getSegmentsRange(doc, from || 0, limit || INITIAL_SYNC_BATCH)
          : await getAllSegments(doc);
      return res.json({ ...(typeof doc.toObject === 'function' ? doc.toObject() : doc), segments });
    }
    res.json(doc);
  } catch (err) {
    next(err);
  }
};

// GET /api/documents/:id/segments?from=0&limit=20
// Paginated passage fetcher + live background ingestion progress
exports.getSegments = async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const from = Math.max(0, Number(req.query.from) || 0);
    const limit = Math.max(1, Math.min(Number(req.query.limit) || INITIAL_SYNC_BATCH, 200));
    const totalSegments = doc.totalSegments || (Array.isArray(doc.segments) ? doc.segments.length : 0);
    const expectedCount = Math.max(0, Math.min(limit, totalSegments - from));

    let segments = await getSegmentsRange(doc, from, limit);

    // Priority jump-ahead: if the user jumped to a passage that background
    // ingestion hasn't persisted yet, build & insert that window immediately.
    if (
      isCollectionBacked(doc) &&
      doc.ingestionStatus === 'ingesting' &&
      segments.length < expectedCount
    ) {
      const didIngest = await ensureRangeIngested(doc._id, from, limit);
      if (didIngest) {
        segments = await getSegmentsRange(doc, from, limit);
      }
    }

    res.json({
      segments,
      from,
      limit,
      totalSegments,
      ingestedCount: Math.max(doc.ingestedCount || 0, segments.length),
      ingestionStatus: doc.ingestionStatus || 'complete',
      ingestionError: doc.ingestionError || null,
      stats: doc.stats,
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/documents/:id
// Delete document and all annotations by ID
exports.remove = async (req, res, next) => {
  try {
    await Document.findByIdAndDelete(req.params.id);
    await deleteDocumentSegments(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
};

// Re-export methods from specialized controllers for backward compatibility
const entityController = require('./entityController');
const lineController = require('./lineController');
const exportController = require('./exportController');

Object.assign(exports, entityController, lineController, exportController);

// POST /api/documents/:id/skip-inference
// The upload dialog is answered after the file is classified, so the choice to
// annotate from scratch arrives here rather than as an upload parameter.
exports.skipInference = async (req, res, next) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    if (doc.kind === 'validate') {
      return res.status(409).json({ error: 'A validation document does not use the model.' });
    }

    if (isCollectionBacked(doc)) {
      const result = await SegmentDoc.updateMany(
        { documentId: doc._id, nerStatus: 'pending' },
        { $set: { nerStatus: 'skipped' } }
      );
      return res.json({ ok: true, skipped: result.modifiedCount || 0 });
    }

    let changed = 0;
    doc.segments.forEach((seg) => {
      if (seg.nerStatus === 'pending') {
        seg.nerStatus = 'skipped';
        changed += 1;
      }
    });
    if (changed > 0) await doc.save();

    res.json({ ok: true, skipped: changed });
  } catch (err) {
    next(err);
  }
};
