/**
 * Client-side Dataset Exporter (Browser IndexedDB Mode).
 *
 * Produces byte-for-byte schema-identical exports to backend/src/services/datasetBuilder.js:
 *  - validated_*.jsonl (validation workflow, with entity & Option 1 relationship validation)
 *  - annotated_*.jsonl (annotation workflow)
 *  - *_label_studio.json (Label Studio format)
 */

import { normalizeLabel } from './localParser.js';

const VALIDATION_DECISIONS = ['confirmed', 'rejected', 'relabelled', 'added'];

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

function llmSchemaFields(label, subtype) {
  const out = {};
  if (label) out.entity = label;
  if (subtype && typeof subtype === 'string' && subtype.trim()) {
    const parts = subtype.split('>').map((s) => s.trim()).filter(Boolean);
    if (parts[0]) out.level_1 = parts[0];
    if (parts[1]) out.level_2 = parts[1];
  }
  return out;
}

function runnerUpOverlay(orig, runnerUp) {
  if (!runnerUp) return {};
  if (orig && Object.prototype.hasOwnProperty.call(orig, 'runner_up_token')) {
    return { runner_up_label: runnerUp };
  }
  return { runner_up: runnerUp };
}

function isHumanAddedSourceEntity(e) {
  if (!e || typeof e !== 'object') return false;
  if (e.validation?.status === 'added') return true;
  const srcs = Array.isArray(e.sources) ? e.sources : e.source ? [e.source] : [];
  return srcs.length > 0 && srcs.every((s) => s === 'human' || s === 'manual');
}

export function annotateOverlapMetadata(spans = []) {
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
  participantIndices.forEach((idx, n) => idByIndex.set(idx, `e${n + 1}`));

  let nestedCount = 0;
  const annotated = spans.map((span, idx) => {
    if (!idByIndex.has(idx)) return span;
    const myId = idByIndex.get(idx);
    const peers = overlapsWithIdx.get(idx) || [];
    const sStart = Number(span.start);
    const sEnd = Number(span.end);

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

    const crossPeerIds = [];
    for (const pIdx of peers) {
      if (pIdx === parentIdx) continue;
      const p = spans[pIdx];
      const pStart = Number(p.start);
      const pEnd = Number(p.end);
      const pEnclosesMe = pStart <= sStart && sEnd <= pEnd && (pStart < sStart || sEnd < pEnd);
      const iEncloseP = sStart <= pStart && pEnd <= sEnd && (sStart < pStart || pEnd < sEnd);
      if (!pEnclosesMe && !iEncloseP) crossPeerIds.push(idByIndex.get(pIdx));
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

  return { entities: annotated, nestedCount, overlappingCount: participantIndices.length };
}

function buildRelationshipsExport(seg) {
  const segRels = Array.isArray(seg.relationships) ? seg.relationships : [];
  const hasAnyRelDecisionOrSync = segRels.some(
    (r) =>
      (r.validationStatus && r.validationStatus !== 'unreviewed') ||
      (r.entitySyncStatus && r.entitySyncStatus !== 'ok')
  );
  if (segRels.length === 0 || !hasAnyRelDecisionOrSync) {
    return { exportedRelationships: undefined, relSummary: undefined };
  }

  const relCounts = { confirmed: 0, rejected: 0, edited: 0, added: 0, unreviewed: 0 };
  const exportedRelationships = segRels.map((r) => {
    const origHead = r.originalHeadEntity || r.head_entity;
    const origHeadType = r.originalHeadEntityType || r.head_entity_type;
    const origRel = r.originalRelationship || r.relationship;
    const origTail = r.originalTailEntity || r.tail_entity;
    const origTailType = r.originalTailEntityType || r.tail_entity_type;

    const swappedDirection =
      origHead === r.tail_entity && origTail === r.head_entity && origHead !== origTail;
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
    if (st === 'confirmed' && (swappedDirection || relabelledRelationship || headOrTailChanged)) {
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

    if (st === 'added') return { ...baseRel, validation: { status: 'added' } };
    if (st === 'rejected') {
      return {
        ...baseRel,
        validation: { status: 'rejected', original_llm_prediction: originalLlmPrediction },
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
    return { ...baseRel, validation: { status: st } };
  });

  const relSummary = {
    relationships: exportedRelationships.length,
    ...relCounts,
    complete: relCounts.unreviewed === 0,
  };
  return { exportedRelationships, relSummary };
}

export function buildValidatedRecordsLocal(doc) {
  const records = [];
  const totals = {
    passages: 0,
    complete_passages: 0,
    entities: 0,
    confirmed: 0,
    rejected: 0,
    relabelled: 0,
    added: 0,
    unreviewed: 0,
  };

  for (const seg of doc.segments || []) {
    if (!seg) continue;
    const source =
      seg.sourceRecord && typeof seg.sourceRecord === 'object'
        ? { ...seg.sourceRecord }
        : { text: seg.text || '' };

    const rawOriginal = Array.isArray(source.entities) ? source.entities : [];
    const original = rawOriginal.filter((o) => !isHumanAddedSourceEntity(o));
    const originalKeySet = new Set(original.map((o) => `${Number(o.start)}:${Number(o.end)}`));

    const allSegEntities = Array.isArray(seg.entities) ? seg.entities : [];
    const segEntities = allSegEntities.filter((e) => e && e.field !== 'metadata');
    const metadataSegEntities = allSegEntities.filter(
      (e) => e && e.field === 'metadata' && e.status !== 'deleted' && e.validationStatus !== 'rejected'
    );

    const decisions = new Map();
    const replacedDecisions = new Map();
    const matchedDecisionEntries = new Set();

    segEntities.forEach((e) => {
      const offsetKey = `${Number(e.start)}:${Number(e.end)}`;
      const existing = decisions.get(offsetKey);
      if (!existing || (existing.validationStatus === 'added' && e.validationStatus !== 'added')) {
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
        if (!replacedDecisions.has(rKey)) replacedDecisions.set(rKey, e);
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

      if (decided && segEntities.includes(decided)) matchedDecisionEntries.add(decided);

      let status = decided?.validationStatus || 'unreviewed';
      if (decided?.status === 'deleted') status = 'rejected';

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
    const { exportedRelationships, relSummary } = buildRelationshipsExport(seg);

    records.push({
      ...source,
      entities,
      ...(exportedRelationships ? { relationships: exportedRelationships } : {}),
      ...(metadataOverlap.entities.length > 0 ? { metadata_entities: metadataOverlap.entities } : {}),
      validation_summary: {
        entities: entities.length,
        ...counts,
        ...(overlappingCount > 0 ? { nested_spans: nestedCount, overlapping_spans: overlappingCount } : {}),
        complete,
        ...(hasEntities ? {} : { nothing_to_validate: seg.nothingToValidate === true }),
      },
      ...(relSummary ? { relationship_validation_summary: relSummary } : {}),
    });
  }

  return { records, totals };
}

export function buildAnnotatedRecordsLocal(doc) {
  const records = [];
  for (const seg of doc.segments || []) {
    if (!seg) continue;
    const source =
      seg.sourceRecord && typeof seg.sourceRecord === 'object'
        ? { ...seg.sourceRecord }
        : { text: seg.text || '' };
    const textEnts = (seg.entities || [])
      .filter((e) => e && e.field !== 'metadata' && e.status !== 'deleted' && e.validationStatus !== 'rejected')
      .map((e) => {
        const attrs = cleanAttributes(e.attributes);
        const verified =
          e.source === 'human' || e.status === 'approved' || e.status === 'edited' || Boolean(e.isManual);
        return {
          start: Number(e.start),
          end: Number(e.end),
          label: normalizeLabel(e.label),
          ...(e.subtype ? { subtype: String(e.subtype).trim() } : {}),
          ...(attrs ? { attributes: attrs } : {}),
          text: e.text,
          source: e.source === 'human' || e.source === 'manual' ? 'human' : 'model',
          verified,
          status: e.status || (verified ? 'approved' : 'accepted'),
          confidence: Number(Number(e.confidence ?? 1).toFixed(4)),
        };
      })
      .sort((a, b) => a.start - b.start || b.end - a.end);

    const { entities, nestedCount, overlappingCount } = annotateOverlapMetadata(textEnts);
    const metaEnts = (seg.entities || [])
      .filter((e) => e && e.field === 'metadata' && e.status !== 'deleted' && e.validationStatus !== 'rejected')
      .map((e) => {
        const attrs = cleanAttributes(e.attributes);
        return {
          start: Number(e.start),
          end: Number(e.end),
          label: normalizeLabel(e.label),
          ...(e.subtype ? { subtype: String(e.subtype).trim() } : {}),
          ...(attrs ? { attributes: attrs } : {}),
          text: e.text,
          source: 'human',
          verified: true,
          status: e.status || 'approved',
          confidence: 1,
        };
      });
    const { exportedRelationships, relSummary } = buildRelationshipsExport(seg);

    records.push({
      ...source,
      entities,
      ...(exportedRelationships ? { relationships: exportedRelationships } : {}),
      ...(metaEnts.length > 0 ? { metadata_entities: annotateOverlapMetadata(metaEnts).entities } : {}),
      annotation: {
        spans: entities.length,
        verified_spans: entities.filter((e) => e.verified).length,
        ...(overlappingCount > 0 ? { nested_spans: nestedCount, overlapping_spans: overlappingCount } : {}),
      },
      ...(relSummary ? { relationship_validation_summary: relSummary } : {}),
    });
  }
  return { records };
}

export function buildLabelStudioTasksLocal(doc) {
  return (doc.segments || []).filter(Boolean).map((s, idx) => {
    const active = (s.entities || []).filter((e) => e && e.status !== 'deleted');
    const annotations = active.map((e, aIdx) => {
      const isManual = e.source === 'human' || e.status === 'edited' || Boolean(e.isManual);
      return {
        id: `ann_${s.index}_${aIdx}`,
        from_name: 'label',
        to_name: 'text',
        type: 'labels',
        value: { start: e.start, end: e.end, text: e.text, labels: [e.label] },
        score: e.confidence ?? 1,
        tag: isManual ? 'MANUALLY_LABELLED' : 'NER_LABELLED',
        labelled_by: isManual ? 'Manual Annotator' : 'NER Model',
        source: isManual ? 'human' : 'model',
        status: e.status,
      };
    });
    return {
      id: idx + 1,
      data: {
        text: s.text,
        segment_index: s.index,
        page: s.page || 1,
        section: s.section || s.heading || `Section ${s.index + 1}`,
        filename: doc.filename,
      },
      predictions: [],
      annotations: [{ result: annotations }],
    };
  });
}
