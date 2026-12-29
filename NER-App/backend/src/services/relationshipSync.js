/**
 * Relationship Resolution & Entity-to-Relationship Sync Utilities
 *
 * - Builds structured relationship records from imported `sourceRecord.relationships`.
 * - Links head/tail mentions to character offsets when matching entities exist.
 * - Syncs relationships whenever entities are rejected or relabelled in Step 1:
 *   - If an entity is rejected -> flags dependent relationships as `entity_rejected`.
 *   - If an entity is relabelled -> updates head_entity_type / tail_entity_type
 *     automatically and marks `entity_relabelled` while keeping the original type.
 */

const { CANONICAL_TYPES, normalizeLabel } = require('../utils/exportUtils');

const REL_VALIDATION_STATUSES = ['unreviewed', 'confirmed', 'rejected', 'edited', 'added'];

function normText(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normType(t) {
  const clean = String(t || '').trim();
  if (!clean) return '';
  return CANONICAL_TYPES.includes(clean) ? clean : normalizeLabel(clean);
}

/**
 * Finds the best matching entity span for a relationship endpoint (head or tail).
 * Prefers exact text + type match, then exact text match, preferring active spans.
 */
function findMatchingEntity(entityText, entityType, entities = [], startHint = null, endHint = null) {
  if (!Array.isArray(entities) || entities.length === 0) return null;

  // 1. Exact offset hint match
  if (Number.isFinite(Number(startHint)) && Number.isFinite(Number(endHint))) {
    const byOffset = entities.find(
      (e) =>
        e &&
        e.field !== 'metadata' &&
        Number(e.start) === Number(startHint) &&
        Number(e.end) === Number(endHint)
    );
    if (byOffset) return byOffset;
  }

  const targetText = normText(entityText);
  if (!targetText) return null;
  const targetType = normType(entityType);

  const textMatches = entities.filter(
    (e) =>
      e &&
      e.field !== 'metadata' &&
      (normText(e.text) === targetText || normText(e.originalText) === targetText)
  );
  if (textMatches.length === 0) return null;

  const isActive = (e) => e.status !== 'deleted' && e.validationStatus !== 'rejected';

  // Prefer active + matching type (or originalLabel)
  if (targetType) {
    const activeTyped = textMatches.find(
      (e) => isActive(e) && (normType(e.label) === targetType || normType(e.originalLabel) === targetType)
    );
    if (activeTyped) return activeTyped;
  }

  const activeAny = textMatches.find(isActive);
  if (activeAny) return activeAny;

  // Fall back to rejected match so we can detect entity rejection!
  if (targetType) {
    const rejTyped = textMatches.find(
      (e) => normType(e.label) === targetType || normType(e.originalLabel) === targetType
    );
    if (rejTyped) return rejTyped;
  }

  return textMatches[0];
}

/**
 * Converts raw `relationships` array from an imported JSON record into
 * NER-App's structured relationship subdocuments.
 */
function buildProvidedRelationships(rawRelationships, entities = []) {
  if (!Array.isArray(rawRelationships) || rawRelationships.length === 0) return [];

  const out = [];
  for (const raw of rawRelationships) {
    if (!raw || typeof raw !== 'object') continue;
    const headText = String(raw.head_entity ?? raw.head ?? '').trim();
    const tailText = String(raw.tail_entity ?? raw.tail ?? '').trim();
    const relName = String(raw.relationship ?? raw.relation ?? raw.type ?? '').trim();
    if (!headText || !tailText || !relName) continue;

    const headTypeRaw = String(raw.head_entity_type ?? raw.head_type ?? '').trim();
    const tailTypeRaw = String(raw.tail_entity_type ?? raw.tail_type ?? '').trim();
    const headType = headTypeRaw ? normType(headTypeRaw) : '';
    const tailType = tailTypeRaw ? normType(tailTypeRaw) : '';

    const headMatch = findMatchingEntity(headText, headType, entities, raw.head_start, raw.head_end);
    const tailMatch = findMatchingEntity(tailText, tailType, entities, raw.tail_start, raw.tail_end);

    const block = raw.validation && typeof raw.validation === 'object' ? raw.validation : null;
    const origPred =
      block?.original_llm_prediction && typeof block.original_llm_prediction === 'object'
        ? block.original_llm_prediction
        : null;
    const restored =
      block && REL_VALIDATION_STATUSES.includes(block.status) ? block.status : 'unreviewed';

    const origRel = String(
      origPred?.relationship || block?.original_relationship || raw.originalRelationship || relName
    );
    const origHead = String(
      origPred?.head_entity || block?.original_head_entity || raw.originalHeadEntity || headText
    );
    const origHeadType = String(
      origPred?.head_entity_type ||
        block?.original_head_entity_type ||
        raw.originalHeadEntityType ||
        headType ||
        headMatch?.label ||
        ''
    );
    const origTail = String(
      origPred?.tail_entity || block?.original_tail_entity || raw.originalTailEntity || tailText
    );
    const origTailType = String(
      origPred?.tail_entity_type ||
        block?.original_tail_entity_type ||
        raw.originalTailEntityType ||
        tailType ||
        tailMatch?.label ||
        ''
    );

    const isAdded =
      restored === 'added' ||
      (!origPred && restored === 'unreviewed' && (raw.source === 'human' || raw.source === 'manual'));

    out.push({
      head_entity: headText,
      head_entity_type: headType || headMatch?.label || '',
      head_start: headMatch ? Number(headMatch.start) : Number.isFinite(Number(raw.head_start)) ? Number(raw.head_start) : undefined,
      head_end: headMatch ? Number(headMatch.end) : Number.isFinite(Number(raw.head_end)) ? Number(raw.head_end) : undefined,
      relationship: relName,
      tail_entity: tailText,
      tail_entity_type: tailType || tailMatch?.label || '',
      tail_start: tailMatch ? Number(tailMatch.start) : Number.isFinite(Number(raw.tail_start)) ? Number(raw.tail_start) : undefined,
      tail_end: tailMatch ? Number(tailMatch.end) : Number.isFinite(Number(raw.tail_end)) ? Number(raw.tail_end) : undefined,
      evidence: raw.evidence ? String(raw.evidence).trim() : undefined,
      reasoning: raw.reasoning ? String(raw.reasoning).trim() : undefined,
      expression_type: raw.expression_type ? String(raw.expression_type).trim() : undefined,
      extractable: raw.extractable ? String(raw.extractable).trim() : undefined,
      validationStatus: restored,
      originalRelationship: isAdded ? undefined : origRel,
      originalHeadEntity: isAdded ? undefined : origHead,
      originalHeadEntityType: isAdded ? undefined : origHeadType,
      originalTailEntity: isAdded ? undefined : origTail,
      originalTailEntityType: isAdded ? undefined : origTailType,
      source: isAdded ? 'human' : raw.source === 'human' ? 'human' : 'llm',
      isManual: Boolean(raw.isManual || restored === 'edited' || restored === 'added'),
      entitySyncStatus: 'ok',
      entitySyncNote: undefined,
    });
  }

  return syncRelationshipsWithEntities(out, entities);
}

/**
 * Syncs a passage's relationships with its current entities:
 *  - If head or tail entity was rejected (and no active entity with the same text exists),
 *    marks `entitySyncStatus = 'entity_rejected'` with a clear note.
 *  - If head or tail entity was relabelled, updates `head_entity_type` / `tail_entity_type`
 *    automatically and marks `entitySyncStatus = 'entity_relabelled'`.
 */
function syncRelationshipsWithEntities(relationships = [], entities = []) {
  if (!Array.isArray(relationships) || relationships.length === 0) return [];
  const textEntities = (Array.isArray(entities) ? entities : []).filter(
    (e) => e && e.field !== 'metadata'
  );

  const isRejectedEnt = (e) => e && (e.status === 'deleted' || e.validationStatus === 'rejected');

  return relationships.map((rel) => {
    const plain = typeof rel.toObject === 'function' ? rel.toObject() : { ...rel };

    const headEnt = findMatchingEntity(
      plain.head_entity,
      plain.originalHeadEntityType || plain.head_entity_type,
      textEntities,
      plain.head_start,
      plain.head_end
    );
    const tailEnt = findMatchingEntity(
      plain.tail_entity,
      plain.originalTailEntityType || plain.tail_entity_type,
      textEntities,
      plain.tail_start,
      plain.tail_end
    );

    const rejectedParts = [];
    const relabelledParts = [];

    if (headEnt) {
      if (isRejectedEnt(headEnt)) {
        // Check if another active entity with the same text exists
        const hasActiveAlt = textEntities.some(
          (e) => !isRejectedEnt(e) && normText(e.text) === normText(plain.head_entity)
        );
        if (!hasActiveAlt) {
          rejectedParts.push(`"${plain.head_entity}"`);
        }
      } else {
        plain.head_start = Number(headEnt.start);
        plain.head_end = Number(headEnt.end);
        const currentLabel = String(headEnt.label || '').trim();
        const prevType = plain.originalHeadEntityType || plain.head_entity_type;
        if (currentLabel && normType(currentLabel) !== normType(plain.head_entity_type)) {
          if (!plain.originalHeadEntityType) plain.originalHeadEntityType = plain.head_entity_type;
          plain.head_entity_type = currentLabel;
          relabelledParts.push(`"${plain.head_entity}" → ${currentLabel}`);
        } else if (
          currentLabel &&
          prevType &&
          normType(currentLabel) !== normType(prevType) &&
          headEnt.validationStatus === 'relabelled'
        ) {
          plain.head_entity_type = currentLabel;
          relabelledParts.push(`"${plain.head_entity}" → ${currentLabel}`);
        }
      }
    }

    if (tailEnt) {
      if (isRejectedEnt(tailEnt)) {
        const hasActiveAlt = textEntities.some(
          (e) => !isRejectedEnt(e) && normText(e.text) === normText(plain.tail_entity)
        );
        if (!hasActiveAlt) {
          rejectedParts.push(`"${plain.tail_entity}"`);
        }
      } else {
        plain.tail_start = Number(tailEnt.start);
        plain.tail_end = Number(tailEnt.end);
        const currentLabel = String(tailEnt.label || '').trim();
        const prevType = plain.originalTailEntityType || plain.tail_entity_type;
        if (currentLabel && normType(currentLabel) !== normType(plain.tail_entity_type)) {
          if (!plain.originalTailEntityType) plain.originalTailEntityType = plain.tail_entity_type;
          plain.tail_entity_type = currentLabel;
          relabelledParts.push(`"${plain.tail_entity}" → ${currentLabel}`);
        } else if (
          currentLabel &&
          prevType &&
          normType(currentLabel) !== normType(prevType) &&
          tailEnt.validationStatus === 'relabelled'
        ) {
          plain.tail_entity_type = currentLabel;
          relabelledParts.push(`"${plain.tail_entity}" → ${currentLabel}`);
        }
      }
    }

    if (rejectedParts.length > 0) {
      plain.entitySyncStatus = 'entity_rejected';
      plain.entitySyncNote = `Entity rejected in Step 1: ${rejectedParts.join(' & ')}`;
    } else if (relabelledParts.length > 0) {
      plain.entitySyncStatus = 'entity_relabelled';
      plain.entitySyncNote = `Entity type updated: ${relabelledParts.join(', ')}`;
    } else {
      plain.entitySyncStatus = 'ok';
      plain.entitySyncNote = undefined;
    }

    return plain;
  });
}

module.exports = {
  REL_VALIDATION_STATUSES,
  buildProvidedRelationships,
  syncRelationshipsWithEntities,
  findMatchingEntity,
};
