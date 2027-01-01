/**
 * Export and Normalization Utilities for NER Annotations
 * Synced with FINAL_ENTITY_TABLE (1)_with_references.docx (29 top-level entities).
 */

const CANONICAL_TYPES = [
  'Agri_Waste',
  'Agricultural infrastructure (AGFA)',
  'Agricultural machinery (AGEQ)',
  'Crop',
  'CropGrowthStage',
  'Cultivar (CUL)',
  'Disease',
  'Fertilizer',
  'Field_Area',
  'InsectPest',
  'Location (LOC)',
  'Management Action',
  'Measurement',
  'Money',
  'Organization (ORG)',
  'Other organisms (OTHER)',
  'Part',
  'Person',
  'Pesticide',
  'Products (PRO)',
  'SeedOrPlantingMaterial',
  'Soil types (SOIL)',
  'SoilNutrientElements',
  'Symptom',
  'Time (TIME)',
  'Water bodies (WATBO)',
  'Weather',
  'Weather Risk',
  'Weed',
];

const CANONICAL_MAP = {
  ...Object.fromEntries(
    CANONICAL_TYPES.map((t) => [t.toLowerCase().replace(/[\s_/\-()]+/g, ''), t])
  ),
  // Clean aliases for short names and legacy labels
  agriculturalinfrastructure: 'Agricultural infrastructure (AGFA)',
  agriculturalmachinery: 'Agricultural machinery (AGEQ)',
  agriculturaltechnologiesagte: 'Management Action',
  agriculturaltechnologies: 'Management Action',
  managementactionagte: 'Management Action',
  agriprocess: 'Management Action',
  cropgrowthstage: 'CropGrowthStage',
  cropgrowthstageperiodper: 'CropGrowthStage',
  period: 'CropGrowthStage',
  periodper: 'CropGrowthStage',
  growthstage: 'CropGrowthStage',
  variety: 'Cultivar (CUL)',
  cultivar: 'Cultivar (CUL)',
  location: 'Location (LOC)',
  organization: 'Organization (ORG)',
  otherorganisms: 'Other organisms (OTHER)',
  partpart: 'Part',
  plantpart: 'Part',
  products: 'Products (PRO)',
  soil: 'Soil types (SOIL)',
  soiltypes: 'Soil types (SOIL)',
  soiltype: 'Soil types (SOIL)',
  soitype: 'Soil types (SOIL)',
  time: 'Time (TIME)',
  waterbodies: 'Water bodies (WATBO)',
  naturaldisaster: 'Weather Risk',
  weatherwarning: 'Weather Risk',
  weatherrisk: 'Weather Risk',
  meterologicalphenomenon: 'Weather',
  meteorologicalphenomenon: 'Weather',
  quantity: 'Measurement',
  otherquantity: 'Measurement',
};

function normalizeLabel(rawLabel) {
  if (!rawLabel) return 'Other';
  const clean = String(rawLabel).replace(/^[BI]-/i, '').trim();
  const key = clean.toLowerCase().replace(/[\s_/\-()]+/g, '');
  return CANONICAL_MAP[key] || clean;
}

/**
 * Resolves an LLM-annotated entity ({ entity, level_1, level_2 } or { type, subtype })
 * into NER-App's canonical 29-entity `label` and optional `subtype`.
 */
function resolveCanonicalLabelAndSubtype(rawEntity, rawLevel1, rawLevel2, rawSubtype) {
  const ent = String(rawEntity ?? '').trim();
  const l1 = String(rawLevel1 ?? '').trim();
  const l2 = String(rawLevel2 ?? '').trim();
  const sub = String(rawSubtype ?? '').trim();

  const entKey = ent.toLowerCase().replace(/[\s_/\-()]+/g, '');

  // FINAL_ENTITY_TABLE groups Natural_Disaster and WeatherWarning under "Weather Risk"
  if (entKey === 'weatherrisk') {
    const resolvedSub = sub || (l1 && l2 ? `${l1} > ${l2}` : l1 || undefined);
    return { label: 'Weather Risk', subtype: resolvedSub };
  }
  if (entKey === 'naturaldisaster') {
    return { label: 'Weather Risk', subtype: sub || 'Natural_Disaster' };
  }
  if (entKey === 'weatherwarning') {
    return { label: 'Weather Risk', subtype: sub || 'WeatherWarning' };
  }

  // Standalone "Season" maps to Time (TIME) > Season
  if (entKey === 'season') {
    return { label: 'Time (TIME)', subtype: sub || 'Season' };
  }

  const label = CANONICAL_TYPES.includes(ent) ? ent : normalizeLabel(ent);
  let subtype = sub || undefined;
  if (!subtype) {
    if (l1 && l2) subtype = `${l1} > ${l2}`;
    else if (l1) subtype = l1;
  }
  return { label, subtype };
}

function normalizeAndDeduplicateEntities(entities, segmentText = '') {
  if (!Array.isArray(entities) || entities.length === 0) return [];

  const candidates = [];
  const statusPriority = { edited: 3, approved: 2, accepted: 1, review: 0 };

  for (const ent of entities) {
    if (!ent) continue;
    let text = String(ent.text || '').trim();
    if (!text) continue;

    // Normalize inner whitespace
    text = text.replace(/\s+/g, ' ');

    let label = normalizeLabel(ent.label);
    let start = Number(ent.start ?? 0);
    let end = Number(ent.end ?? (start + text.length));

    // Align with segment text if offsets need calibration
    if (segmentText) {
      if (segmentText.slice(start, end).trim() !== text) {
        const found = segmentText.indexOf(text, Math.max(0, start - 25));
        if (found !== -1 && Math.abs(found - start) <= 30) {
          start = found;
          end = found + text.length;
        }
      }
    }

    if (end <= start) continue;

    candidates.push({
      text,
      label,
      start,
      end,
      confidence: Number(ent.confidence ?? 1.0),
      status: ent.status || 'accepted',
      source: ent.source || 'model',
    });
  }

  // Sort: start ascending, then wider span first, then higher status priority, then confidence
  candidates.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    if (a.end !== b.end) return b.end - a.end;
    const prioDiff = (statusPriority[b.status] || 0) - (statusPriority[a.status] || 0);
    if (prioDiff !== 0) return prioDiff;
    return b.confidence - a.confidence;
  });

  const unique = [];
  const seenEntities = new Set();

  for (const e of candidates) {
    const entityKey = `${e.label.toLowerCase()}:${e.start}:${e.end}`;

    // Deduplicate only exact same (label, start, end); preserve nested/overlapping spans
    if (seenEntities.has(entityKey)) continue;

    seenEntities.add(entityKey);

    const isManual = e.source === 'human' || e.status === 'edited';
    const tag = isManual ? 'MANUALLY_LABELLED' : 'NER_LABELLED';
    const labelledBy = isManual ? 'Manual Annotator' : 'NER Model';
    const source = isManual ? 'human' : 'model';

    unique.push({
      text: e.text,
      label: e.label,
      start: e.start,
      end: e.end,
      tag: tag, // Explicit tag distinguishing NER model vs manually added/corrected tags
      labelled_by: labelledBy, // Human-readable origin label
      source: source, // 'human' or 'model'
      status: e.status || (isManual ? 'approved' : 'accepted'),
      confidence: Number((e.confidence ?? (isManual ? 1.0 : 0.85)).toFixed(4)),
    });
  }

  // Sort final entities: start ascending, wider/outer span first, then label
  unique.sort((a, b) => a.start - b.start || b.end - a.end || a.label.localeCompare(b.label));

  // Export Option 2: attach `id` + `nested_in` / `overlaps_with` ONLY on overlapping spans
  const overlapMap = new Map();
  for (let i = 0; i < unique.length; i += 1) {
    for (let j = i + 1; j < unique.length; j += 1) {
      if (unique[i].start < unique[j].end && unique[j].start < unique[i].end) {
        if (!overlapMap.has(i)) overlapMap.set(i, []);
        if (!overlapMap.has(j)) overlapMap.set(j, []);
        overlapMap.get(i).push(j);
        overlapMap.get(j).push(i);
      }
    }
  }
  if (overlapMap.size === 0) return unique;

  const participantIndices = [...overlapMap.keys()].sort((a, b) => a - b);
  const idByIdx = new Map();
  participantIndices.forEach((idx, n) => idByIdx.set(idx, `e${n + 1}`));

  return unique.map((span, idx) => {
    if (!idByIdx.has(idx)) return span;
    const peers = overlapMap.get(idx) || [];
    let parentIdx = null;
    let parentLen = Infinity;
    for (const pIdx of peers) {
      const p = unique[pIdx];
      if (p.start <= span.start && span.end <= p.end && (p.start < span.start || span.end < p.end)) {
        const len = p.end - p.start;
        if (len < parentLen) {
          parentLen = len;
          parentIdx = pIdx;
        }
      }
    }
    const crossIds = [];
    for (const pIdx of peers) {
      if (pIdx === parentIdx) continue;
      const p = unique[pIdx];
      const pEncloses = p.start <= span.start && span.end <= p.end && (p.start < span.start || span.end < p.end);
      const iEnclose = span.start <= p.start && p.end <= span.end && (span.start < p.start || p.end < span.end);
      if (!pEncloses && !iEnclose) crossIds.push(idByIdx.get(pIdx));
    }
    return {
      id: idByIdx.get(idx),
      ...span,
      ...(parentIdx !== null ? { nested_in: idByIdx.get(parentIdx) } : {}),
      ...(crossIds.length > 0 ? { overlaps_with: crossIds } : {}),
    };
  });
}

// Splits section text into sentences with exact character offsets
function splitSentencesWithOffsets(txt) {
  const sentences = [];
  let start = 0;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    const nextCh = txt[i + 1] || '';
    const prevCh = i > 0 ? txt[i - 1] : '';

    const isNewline = ch === '\n';
    const isPeriod =
      (ch === '.' || ch === '!' || ch === '?') &&
      !(/\d/.test(prevCh) && /\d/.test(nextCh)) &&
      !(txt.slice(Math.max(0, i - 3), i).toLowerCase() === 'e.g') &&
      !(txt.slice(Math.max(0, i - 3), i).toLowerCase() === 'i.e') &&
      !(txt.slice(Math.max(0, i - 3), i).toLowerCase() === 'etc');

    if (isNewline || (isPeriod && (/\s/.test(nextCh) || i === txt.length - 1))) {
      const sentenceText = txt.slice(start, i + 1).trim();
      if (sentenceText) {
        sentences.push({
          start,
          end: i + 1,
          text: sentenceText,
        });
      }
      while (
        i + 1 < txt.length &&
        (txt[i + 1] === ' ' || txt[i + 1] === '\t' || txt[i + 1] === '\r' || txt[i + 1] === '\n')
      ) {
        i++;
      }
      start = i + 1;
    }
  }
  if (start < txt.length) {
    const remaining = txt.slice(start).trim();
    if (remaining) {
      sentences.push({ start, end: txt.length, text: remaining });
    }
  }
  return sentences;
}

module.exports = {
  CANONICAL_TYPES,
  CANONICAL_MAP,
  normalizeLabel,
  resolveCanonicalLabelAndSubtype,
  normalizeAndDeduplicateEntities,
  splitSentencesWithOffsets,
};
