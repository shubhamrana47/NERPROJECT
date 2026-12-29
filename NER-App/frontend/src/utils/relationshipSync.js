/**
 * Client-side entity-to-relationship sync helper.
 *
 * Mirrors backend/src/services/relationshipSync.js so Step 2 immediately
 * reflects any entity rejections or relabellings made in Step 1.
 */

function normText(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normType(t) {
  return String(t || '').trim().toLowerCase().replace(/[\s_/\-()]+/g, '');
}

const isRejectedEnt = (e) => e && (e.status === 'deleted' || e.validationStatus === 'rejected');

function findMatchingEntity(entityText, entityType, entities = [], startHint = null, endHint = null) {
  if (!Array.isArray(entities) || entities.length === 0) return null;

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

  if (targetType) {
    const activeTyped = textMatches.find(
      (e) => !isRejectedEnt(e) && (normType(e.label) === targetType || normType(e.originalLabel) === targetType)
    );
    if (activeTyped) return activeTyped;
  }

  const activeAny = textMatches.find((e) => !isRejectedEnt(e));
  if (activeAny) return activeAny;

  if (targetType) {
    const rejTyped = textMatches.find(
      (e) => normType(e.label) === targetType || normType(e.originalLabel) === targetType
    );
    if (rejTyped) return rejTyped;
  }

  return textMatches[0];
}

export function syncRelationshipsClient(relationships = [], entities = []) {
  if (!Array.isArray(relationships) || relationships.length === 0) return [];
  const textEntities = (Array.isArray(entities) ? entities : []).filter(
    (e) => e && e.field !== 'metadata'
  );

  return relationships.map((rel) => {
    const plain = { ...rel };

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
        const hasActiveAlt = textEntities.some(
          (e) => !isRejectedEnt(e) && normText(e.text) === normText(plain.head_entity)
        );
        if (!hasActiveAlt) rejectedParts.push(`"${plain.head_entity}"`);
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
        if (!hasActiveAlt) rejectedParts.push(`"${plain.tail_entity}"`);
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

export const COMMON_RELATIONSHIP_TYPES = [
  'has_management_action',
  'has_cultivar',
  'has_growth_stage',
  'affected_by_disease',
  'affected_by_pest',
  'affected_by_weed',
  'affected_by_weather',
  'has_symptom',
  'controlled_by',
  'treated_with',
  'applied_at_dosage',
  'applied_to',
  'applied_at_time',
  'applied_on_area',
  'uses_equipment',
  'grown_in_soil',
  'requires_nutrient',
  'occurs_in_season',
  'occurs_at_time',
  'has_part',
  'produces',
  'located_in',
];
