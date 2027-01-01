import React from 'react';

export const ENTITY_TYPES = [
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
  'Natural_Disaster',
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
  'WeatherWarning',
  'Weed',
];

/**
 * Distinct, accessible pastel palette per canonical entity type from FINAL_ENTITY_TABLE (1).docx.
 * - bg: soft, subtle pastel background
 * - text: deep, readable high-contrast entity-specific text color
 * - border: signature accent color for underline / border
 * - dot: vibrant indicator dot for the palette sidebar
 */
export const ENTITY_COLOR_MAP = {
  Agri_Waste:                           { bg: '#FFEDD5', text: '#9A3412', border: '#EA580C', dot: '#EA580C' },
  'Agricultural infrastructure (AGFA)': { bg: '#E2E8F0', text: '#1E293B', border: '#475569', dot: '#475569' },
  'Agricultural machinery (AGEQ)':      { bg: '#F0E6DA', text: '#5C3B17', border: '#8A5A2B', dot: '#9A6B34' },
  Crop:                                 { bg: '#FEF6E9', text: '#8D5210', border: '#D97706', dot: '#D97706' },
  CropGrowthStage:                      { bg: '#E0E7FF', text: '#3730A3', border: '#4F46E5', dot: '#6366F1' },
  'Cultivar (CUL)':                     { bg: '#FEF3C7', text: '#92400E', border: '#B45309', dot: '#F59E0B' },
  Disease:                              { bg: '#FFE4E6', text: '#881337', border: '#F43F5E', dot: '#F43F5E' },
  Fertilizer:                           { bg: '#CFFAFE', text: '#155E75', border: '#0891B2', dot: '#06B6D4' },
  Field_Area:                           { bg: '#F3E8FF', text: '#581C87', border: '#7E22CE', dot: '#8B5CF6' },
  InsectPest:                           { bg: '#FFEDD5', text: '#9A3412', border: '#F97316', dot: '#F97316' },
  'Location (LOC)':                     { bg: '#E6F8F5', text: '#115E59', border: '#0D9488', dot: '#0D9488' },
  'Management Action':                  { bg: '#FDF6B2', text: '#723B13', border: '#B45309', dot: '#D97706' },
  Measurement:                          { bg: '#EDE9FE', text: '#4C1D95', border: '#6D28D9', dot: '#7C3AED' },
  Money:                                { bg: '#DCFCE7', text: '#166534', border: '#15803D', dot: '#16A34A' },
  Natural_Disaster:                     { bg: '#FEE2E2', text: '#991B1B', border: '#DC2626', dot: '#DC2626' },
  'Organization (ORG)':                 { bg: '#EBF2FE', text: '#1E3A8A', border: '#3B82F6', dot: '#3B82F6' },
  'Other organisms (OTHER)':            { bg: '#ECFCCB', text: '#3F6212', border: '#65A30D', dot: '#84CC16' },
  Part:                                 { bg: '#ECFDF5', text: '#047857', border: '#10B981', dot: '#10B981' },
  Person:                               { bg: '#F5ECFD', text: '#5B1C84', border: '#8A3CBF', dot: '#9333EA' },
  Pesticide:                            { bg: '#E0F8F6', text: '#0F766E', border: '#14B8A6', dot: '#14B8A6' },
  'Products (PRO)':                     { bg: '#FEF9C3', text: '#854D0E', border: '#CA8A04', dot: '#EAB308' },
  SeedOrPlantingMaterial:               { bg: '#D1FAE5', text: '#065F46', border: '#059669', dot: '#10B981' },
  'Soil types (SOIL)':                  { bg: '#F5EFEB', text: '#574127', border: '#92791A', dot: '#92791A' },
  SoilNutrientElements:                 { bg: '#EFEBE9', text: '#4E342E', border: '#795548', dot: '#8D6E63' },
  Symptom:                              { bg: '#FFF1F2', text: '#9F1239', border: '#E11D48', dot: '#FB7185' },
  'Time (TIME)':                        { bg: '#FEECEE', text: '#9F1239', border: '#E11D48', dot: '#E11D48' },
  'Water bodies (WATBO)':               { bg: '#CCFBF1', text: '#115E59', border: '#0D9488', dot: '#14B8A6' },
  Weather:                              { bg: '#E0F2FE', text: '#0369A1', border: '#0284C7', dot: '#0284C7' },
  WeatherWarning:                       { bg: '#FEF08A', text: '#854D0E', border: '#CA8A04', dot: '#D97706' },
  Weed:                                 { bg: '#DCFCE7', text: '#15803D', border: '#16A34A', dot: '#22C55E' },
  // Legacy color fallbacks for pre-existing uploaded JSONL spans
  'Agricultural technologies (AGTE)':   { bg: '#FDF6B2', text: '#723B13', border: '#B45309', dot: '#D97706' },
  'Hydrological phenomena (HYDPH)':     { bg: '#DBEAFE', text: '#1E40AF', border: '#2563EB', dot: '#3B82F6' },
  'Meteorological Phenomenon':          { bg: '#E0F2FE', text: '#0369A1', border: '#0284C7', dot: '#0284C7' },
  'Natural Environment':                { bg: '#F5EFEB', text: '#574127', border: '#92791A', dot: '#92791A' },
  Other_Quantity:                       { bg: '#EDE9FE', text: '#4C1D95', border: '#6D28D9', dot: '#7C3AED' },
  'Part (PART)':                        { bg: '#ECFDF5', text: '#047857', border: '#10B981', dot: '#10B981' },
  'Period (PER)':                       { bg: '#E0E7FF', text: '#3730A3', border: '#4F46E5', dot: '#6366F1' },
  Quantity:                             { bg: '#F3E8FF', text: '#6B21A8', border: '#9333EA', dot: '#A855F7' },
  Rainfall:                             { bg: '#BAE6FD', text: '#0369A1', border: '#0284C7', dot: '#0284C7' },
  Soil:                                 { bg: '#F5EFEB', text: '#574127', border: '#92791A', dot: '#92791A' },
  'Temperature (TEMP)':                 { bg: '#FCE7F3', text: '#9D174D', border: '#DB2777', dot: '#EC4899' },
  Chemical:                             { bg: '#E0F8F6', text: '#0F766E', border: '#14B8A6', dot: '#14B8A6' },
  Date_and_Time:                        { bg: '#FEECEE', text: '#9F1239', border: '#E11D48', dot: '#E11D48' },
  Organism:                             { bg: '#FFEDD5', text: '#9A3412', border: '#F97316', dot: '#F97316' },
  Location:                             { bg: '#E6F8F5', text: '#115E59', border: '#0D9488', dot: '#0D9488' },
  Organization:                         { bg: '#EBF2FE', text: '#1E3A8A', border: '#3B82F6', dot: '#3B82F6' },
};

/**
 * Priority list of top 9 entities assigned to keyboard shortcut keys 1 to 9.
 */
export const ENTITY_SHORTCUTS = [
  { key: '1', label: 'Crop' },
  { key: '2', label: 'Cultivar (CUL)' },
  { key: '3', label: 'Disease' },
  { key: '4', label: 'Fertilizer' },
  { key: '5', label: 'InsectPest' },
  { key: '6', label: 'Location (LOC)' },
  { key: '7', label: 'Pesticide' },
  { key: '8', label: 'Measurement' },
  { key: '9', label: 'Weed' },
];

/**
 * Returns clean readable label string (e.g. 'Agri_Waste' -> 'Agri Waste').
 */
export function formatEntityLabel(label) {
  if (!label) return '';
  if (label === 'Date_and_Time') return 'Date & time';
  return String(label).replace(/_/g, ' ');
}

/**
 * Formats a subcategory name or multi-level hierarchy path for display
 * (e.g., "Meteorological parameters > Rainfall" -> "Meteorological parameters › Rainfall").
 */
export function formatSubtypeLabel(subtype) {
  if (!subtype) return '';
  return String(subtype)
    .replace(/\s*>\s*/g, ' › ')
    .replace(/\s*\/\s*/g, ' / ');
}

/**
 * Returns styling object for an entity based strictly on its label (NOT confidence score).
 */
export function getEntityColorStyle(label) {
  const color = ENTITY_COLOR_MAP[label];
  if (!color) {
    return {
      bg: '#F1F5F9',
      text: '#1E293B',
      border: '#64748B',
      dot: '#64748B',
      backgroundColor: '#F1F5F9',
      color: '#1E293B',
      borderColor: '#64748B',
    };
  }
  return {
    ...color,
    backgroundColor: color.bg,
    color: color.text,
    borderColor: color.border,
  };
}

/**
 * Returns the dot color hex for a given entity label.
 */
export function getEntityDotColor(label) {
  return ENTITY_COLOR_MAP[label]?.dot || '#64748B';
}

/**
 * Verbatim descriptions for all 30 active entity types strictly from FINAL_ENTITY_TABLE (1).docx.
 */
export const ENTITY_DESCRIPTIONS = {
  Agri_Waste: 'Items of Agricultural wastes',
  'Agricultural infrastructure (AGFA)': 'Agricultural field layouts, structures, and observation infrastructure.',
  'Agricultural machinery (AGEQ)': 'Agricultural machinery, implements, sprayers, traps, and water-pumping equipment.',
  Crop: 'Crop subcategories: FieldCrop, Fruit, Vegetable.',
  CropGrowthStage: 'Crop growth stages and phenological/developmental phases.',
  'Cultivar (CUL)': 'Specific crop varieties, cultivars, or numbered breeding lines.',
  Disease: 'Disease subcategories: BacterialDisease, FungalDisease, NematodeDisease, OtherDisease, ViralDisease.',
  Fertilizer: 'Fertilizer subcategories: CompoundFertilizer, MicronutrientFertilizer, NitrogenFertilizer, OrganicFertilizer, PhosphorusFertilizer, PotassiumFertilizer.',
  Field_Area: 'Any field area for cultivation',
  InsectPest: 'InsectPest subcategories: ArachnidaPest, InsectaPest, OtherPest.',
  'Location (LOC)': 'Named geographic regions and places. Imprecise agricultural areas such as "soybean area" or "Mulberry Garden" are excluded (Sec. 2.4). Subcategory: District.',
  'Management Action': 'Agronomic, cultivation, fertilization, pest-control, and processing techniques.',
  Measurement: 'Measurement subcategories: Other_Quantity, Quantity.',
  Money: 'Any currency, money amount',
  Natural_Disaster: "Extreme crop-damaging meteorological events and anomalous multi-day dry/wet spells. Tightened from AgriNER to exclude non-advisory 'fodder deficits', 'climate change', and 'global warming'. Exclude agency alert words (WeatherWarning) and surface flooding (HYDPH).",
  'Organization (ORG)': 'Named institutions, research institutes, companies, and political/social organizations (many added via the 504 public-NER sentences).',
  'Other organisms (OTHER)': 'Non-agricultural wild flora/fauna (merged per Sec. 2.2) and taxonomic ranks such as Order, Family and Genus (per Sec. 2.4). The data also includes ranks such as subphylum.',
  Part: 'Anatomical parts or organs of plants (and pests/organisms).',
  Person: 'Names of Persons, farmers, etc.',
  Pesticide: 'Pesticide subcategories: Acaricide, Fungicide, Herbicide, Insecticide, PlantGrowthRegulator, Rodenticide, Synergist.',
  'Products (PRO)': 'Processed, harvested, or derived agricultural, aquatic, or forage commodities.',
  SeedOrPlantingMaterial: "Propagation materials used to establish crops. Guard: exclude fodder 'First cutting' / '2 cuttings'",
  'Soil types (SOIL)': 'Soil texture, classification, pH, and fertility properties.',
  SoilNutrientElements: 'Soil nutrient elements only indicate words such as nitrogen, phosphorus, potassium, and trace elements.',
  Symptom: 'Symptoms: generally refer to the pathological characteristics of plant physiology, tissue structure, and morphology caused by diseases, insect pests, nutrient deficiency, and adverse environments.',
  'Time (TIME)': 'Calendar months, dates, decades, durations, and relative time expressions. Subcategory: Season.',
  'Water bodies (WATBO)': 'Specific surface/subsurface water bodies and aquatic habitats. A bare generic "freshwater" is not treated as an entity mention (implied by the error analysis in Sec. 4.4, not stated as a rule).',
  Weather: 'Weather subcategories: WeatherCondition; Meteorological parameters > CloudCover, Humidity, Rainfall, Temp, WindDirection, WindSpeed.',
  WeatherWarning: "Official IMD or agency bulletin warning, alert, or color-coded advisory label for hazardous weather. MUST contain an explicit warning/alert/watch cue or IMD color-code ('warning', 'alert', 'No Warning', 'yellow/orange/red warning'). Strictly exclude bare physical hazards without warning cues ('cold wave', 'dense fog', 'frost', 'thunderstorm' -> Natural_Disaster) and plant color signs ('yellow stripes' -> Symptom).",
  Weed: 'Names of weeds',
};

/**
 * Logical annotator-friendly categories covering all 30 canonical entity types
 * from FINAL_ENTITY_TABLE (1).docx. Within each category, types are sorted A–Z
 * by displayed label for predictable scanning.
 */
export const ENTITY_GROUPS = [
  {
    id: 'weather-hazards',
    name: 'Weather & Hazards',
    shortName: 'Weather',
    accent: '#0284C7',
    hint: 'Routine forecast → Weather; severe event → Natural Disaster; official IMD alert → WeatherWarning.',
    types: [
      'Natural_Disaster',
      'Weather',
      'WeatherWarning',
    ],
  },
  {
    id: 'crops-plants',
    name: 'Crops & Plants',
    shortName: 'Crops',
    accent: '#15803D',
    types: [
      'Crop',
      'CropGrowthStage',
      'Cultivar (CUL)',
      'Part',
      'Products (PRO)',
      'SeedOrPlantingMaterial',
    ],
  },
  {
    id: 'pests-diseases',
    name: 'Pests, Diseases & Health',
    shortName: 'Pests & Health',
    accent: '#E11D48',
    types: [
      'Disease',
      'InsectPest',
      'Other organisms (OTHER)',
      'Symptom',
      'Weed',
    ],
  },
  {
    id: 'farm-actions-inputs',
    name: 'Farm Actions & Inputs',
    shortName: 'Actions & Inputs',
    accent: '#B45309',
    types: [
      'Agri_Waste',
      'Agricultural infrastructure (AGFA)',
      'Agricultural machinery (AGEQ)',
      'Fertilizer',
      'Management Action',
      'Pesticide',
    ],
  },
  {
    id: 'soil-land-water',
    name: 'Soil, Land & Water',
    shortName: 'Soil & Water',
    accent: '#0D9488',
    types: [
      'Field_Area',
      'Soil types (SOIL)',
      'SoilNutrientElements',
      'Water bodies (WATBO)',
    ],
  },
  {
    id: 'context-measurements',
    name: 'Context & Measurements',
    shortName: 'Context',
    accent: '#6D28D9',
    types: [
      'Location (LOC)',
      'Measurement',
      'Money',
      'Organization (ORG)',
      'Person',
      'Time (TIME)',
    ],
  },
];

/**
 * Storage key for persisting manual annotation history across sessions.
 */
export const ANNOTATION_HISTORY_KEY = 'fieldnote.annotation-history';

/**
 * Records an entity annotation into local persistent history.
 */
export function recordAnnotationHistory(text, label) {
  if (!text || !label) return;
  const cleanText = text.trim();
  if (!cleanText) return;

  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const raw = window.localStorage.getItem(ANNOTATION_HISTORY_KEY);
    const history = raw ? JSON.parse(raw) : [];
    // Keep most recent first, max 600 items
    const next = [{ text: cleanText, label, timestamp: Date.now() }, ...history.filter(
      (h) => !(h.text.toLowerCase() === cleanText.toLowerCase() && h.label === label)
    )].slice(0, 600);
    window.localStorage.setItem(ANNOTATION_HISTORY_KEY, JSON.stringify(next));
  } catch (_) {}
}

/**
 * For every label, the (at most) `limit` words/phrases most often tagged with
 * it across the saved passages of a file. Matching ignores case; the casing
 * shown is the one used most. Deleted or rejected spans don't count.
 * Returns { [label]: [{ text, count }] }, sorted by count desc then text A-Z.
 */
export function getTopWordsByLabel(segments = [], limit = 5) {
  const byLabel = {};
  (Array.isArray(segments) ? segments : []).forEach((seg) => {
    (seg?.entities || []).forEach((e) => {
      if (!e?.label || e.status === 'deleted' || e.validationStatus === 'rejected') return;
      const raw = typeof e.text === 'string' ? e.text.trim().replace(/\s+/g, ' ') : '';
      if (!raw) return;
      const key = raw.toLowerCase();
      const words = (byLabel[e.label] ||= new Map());
      let entry = words.get(key);
      if (!entry) {
        entry = { count: 0, casings: new Map() };
        words.set(key, entry);
      }
      entry.count += 1;
      entry.casings.set(raw, (entry.casings.get(raw) || 0) + 1);
    });
  });

  const result = {};
  Object.entries(byLabel).forEach(([label, words]) => {
    result[label] = [...words.values()]
      .map(({ count, casings }) => ({
        text: [...casings.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
        count,
      }))
      .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text))
      .slice(0, limit);
  });
  return result;
}

/**
 * For every (parent label, subtype) pair, returns at most `limit` words/phrases
 * most often tagged with that subcategory across the saved passages of a file.
 * Keyed as `${label}::${subtype}` -> [{ text, count }].
 */
export function getTopWordsBySubtype(segments = [], limit = 5) {
  const byKey = {};
  (Array.isArray(segments) ? segments : []).forEach((seg) => {
    (seg?.entities || []).forEach((e) => {
      if (!e?.label || !e?.subtype || e.status === 'deleted' || e.validationStatus === 'rejected') return;
      const raw = typeof e.text === 'string' ? e.text.trim().replace(/\s+/g, ' ') : '';
      if (!raw) return;
      const bucketKey = `${e.label}::${e.subtype}`;
      const wordKey = raw.toLowerCase();
      const words = (byKey[bucketKey] ||= new Map());
      let entry = words.get(wordKey);
      if (!entry) {
        entry = { count: 0, casings: new Map() };
        words.set(wordKey, entry);
      }
      entry.count += 1;
      entry.casings.set(raw, (entry.casings.get(raw) || 0) + 1);
    });
  });

  const result = {};
  Object.entries(byKey).forEach(([bucketKey, words]) => {
    result[bucketKey] = [...words.values()]
      .map(({ count, casings }) => ({
        text: [...casings.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
        count,
      }))
      .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text))
      .slice(0, limit);
  });
  return result;
}

/**
 * Computes at most top 5 predictions of how a selected text was annotated earlier.
 * Scans across current working entities, all document passages (entities and originalEntities),
 * and persistent local annotation history.
 */
export function getTopEarlierAnnotations(text, doc, workingEntities = []) {
  if (!text || typeof text !== 'string') return [];
  const q = text.trim().toLowerCase();
  if (!q) return [];

  const labelStats = {};

  const registerOccurrence = (entTextRaw, label, source = 'doc', confidence = 1.0) => {
    if (!label || !entTextRaw) return;
    const entText = entTextRaw.trim().toLowerCase();
    if (!entText) return;

    const isExact = entText === q;
    const isPartial = !isExact && (entText.includes(q) || q.includes(entText)) && (q.length >= 3 || entText.length >= 3);

    if (isExact || isPartial) {
      if (!labelStats[label]) {
        labelStats[label] = { label, exact: 0, partial: 0, score: 0, confSum: 0, confCount: 0 };
      }
      if (isExact) {
        labelStats[label].exact += 1;
        labelStats[label].score += (source === 'human' || source === 'manual' ? 12 : 10);
      } else {
        labelStats[label].partial += 1;
        labelStats[label].score += (source === 'human' || source === 'manual' ? 3 : 2);
      }
      if (typeof confidence === 'number') {
        labelStats[label].confSum += confidence;
        labelStats[label].confCount += 1;
      }
    }
  };

  // 1. Current working entities
  if (Array.isArray(workingEntities)) {
    workingEntities.forEach((e) => {
      if (e?.status === 'deleted' || e?.validationStatus === 'rejected') return;
      registerOccurrence(e?.text, e?.label, e?.source || 'human', e?.confidence ?? 1.0);
    });
  }

  // 2. All passages in current document
  if (doc?.segments && Array.isArray(doc.segments)) {
    doc.segments.forEach((seg) => {
      if (!seg) return;
      (seg.entities || []).forEach((e) => {
        if (e?.status === 'deleted' || e?.validationStatus === 'rejected') return;
        registerOccurrence(e?.text, e?.label, e?.source, e?.confidence ?? 1.0);
      });
      (seg.originalEntities || []).forEach((e) => {
        if (e?.status === 'deleted' || e?.validationStatus === 'rejected') return;
        registerOccurrence(e?.text, e?.label, e?.source || 'model', e?.confidence ?? 1.0);
      });
    });
  }

  // 3. Persistent history in localStorage
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(ANNOTATION_HISTORY_KEY);
      if (raw) {
        const history = JSON.parse(raw);
        if (Array.isArray(history)) {
          history.forEach((h) => {
            if (h?.text && h?.label) {
              registerOccurrence(h.text, h.label, 'history', 1.0);
            }
          });
        }
      }
    }
  } catch (_) {}

  const list = Object.values(labelStats);
  if (list.length === 0) return [];

  const totalExact = list.reduce((acc, curr) => acc + (curr.exact > 0 ? curr.exact : curr.partial), 0);

  list.forEach((item) => {
    const primary = item.exact > 0 ? item.exact : item.partial;
    item.count = primary;
    item.percentage = totalExact > 0 ? Math.round((primary / totalExact) * 100) : 0;
    item.avgConfidence = item.confCount > 0 ? item.confSum / item.confCount : null;
  });

  // Sort descending by exact occurrences, then score, then confidence
  list.sort((a, b) => b.exact - a.exact || b.score - a.score || (b.avgConfidence || 0) - (a.avgConfidence || 0));

  // Return at most top 5 predictions
  return list.slice(0, 5);
}

// Legacy CATEGORY_COLORS kept for backward compatibility but now unused in favor of ENTITY_COLOR_MAP
export const CATEGORY_COLORS = {};

export const statusStyle = {
  accepted: 'bg-green-100 border-green-400 text-green-950',
  approved: 'bg-green-200 border-green-600 text-green-950',
  edited: 'bg-blue-100 border-blue-400 text-blue-950',
  review: 'bg-amber-100 border-amber-400 text-amber-950',
};

/**
 * Returns Tailwind color classes based on entity threshold/confidence:
 * - Green if > 0.75
 * - Yellow if 0.50 to 0.75
 * - Red if < 0.50
 */
export function getConfidenceThresholdClass(confidence) {
  const conf = Number(confidence ?? 1.0);
  if (conf > 0.75) {
    return 'bg-green-100 text-green-950 border-green-400';
  }
  if (conf >= 0.50) {
    return 'bg-yellow-100 text-yellow-950 border-yellow-400';
  }
  return 'bg-red-100 text-red-950 border-red-400';
}

export function getConfidenceBadgeColor(confidence) {
  const conf = Number(confidence ?? 1.0);
  if (conf > 0.75) {
    return 'bg-green-500';
  }
  if (conf >= 0.50) {
    return 'bg-yellow-400';
  }
  return 'bg-red-500';
}

/**
 * Splits section text into sentences with exact character offsets.
 * Preserves decimal numbers (e.g. 1.5 litre, 0.5%) and abbreviations.
 */
export function splitSentencesWithOffsets(txt) {
  const sentences = [];
  let start = 0;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    const nextCh = txt[i + 1] || '';
    const prevCh = i > 0 ? txt[i - 1] : '';

    const isNewline = ch === '\n';
    const isPeriod =
      (ch === '.' || ch === '!' || ch === '?') &&
      !(/\d/.test(prevCh) && /\d/.test(nextCh)) && // avoid splitting 1.5 or 0.5%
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

/**
 * Renders highlighted text for a specific range [startOffset, endOffset]
 * Uses entity-specific coloring from ENTITY_COLOR_MAP.
 */
export function renderHighlightedSpan(rawText, startOffset, endOffset, entities) {
  const relevant = entities
    .filter((e) => e.start >= startOffset && e.start < endOffset)
    .sort((a, b) => a.start - b.start);

  const parts = [];
  let pos = startOffset;

  relevant.forEach((e) => {
    if (e.start < pos) return;
    if (e.start > pos) {
      parts.push(rawText.slice(pos, e.start));
    }
    const chunkEnd = Math.min(e.end, endOffset);
    const colorStyle = getEntityColorStyle(e.label);
    parts.push(
      <mark
        key={e._id || `${e.start}-${e.end}`}
        className="mx-0.5 rounded border px-1 py-0.5 font-medium"
        style={colorStyle}
        title={`${e.label} (${(Number(e.confidence ?? 1) * 100).toFixed(1)}%)`}
      >
        {rawText.slice(e.start, chunkEnd)}
        <sup className="ml-1 text-[10px] font-bold uppercase tracking-wider opacity-85">{e.label}</sup>
      </mark>
    );
    pos = chunkEnd;
  });

  if (pos < endOffset) {
    parts.push(rawText.slice(pos, endOffset));
  }
  return parts;
}
