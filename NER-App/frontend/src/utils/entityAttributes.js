/**
 * Entity attribute schema synced verbatim with Section 7 of
 * AgNER_Entity_Attribute_Relation_Separation_Guide.docx (16 pure contextual
 * semantic attributes) and aligned with the 3-level entity hierarchy in
 * FINAL_ENTITY_TABLE (1).docx (30 active entities).
 *
 * Attributes are optional key-value metadata attached to tagged entity spans:
 * - All 16 attributes use fixed dropdown option lists (kind: "enum").
 * - Numeric measurement fields (value, min, max, unit, per_unit) live in the
 *   backend auto-derived measurement schema rather than manual annotator UI.
 * - Relation-overlapping fields (e.g. recommended_area, application_method,
 *   trigger_condition, use_restriction, reference_event, establishment_method,
 *   substitution_rule, carrier_medium, nutrient_element) belong in Relations.
 * Each attribute carries its description (Meaning) for hover tooltips and
 * subtype-scoped allowed lists where applicable (SUBTYPE_ALLOWED_ATTRIBUTES).
 */

const NUMERIC_PATTERN = /^-?\d+(?:\.\d+)?$/;
const RATIO_PATTERN = /^\d+(?:\.\d+)?(?::\d+(?:\.\d+)?)+$/;
const NUMERIC_PERCENT_PATTERN = /^\d+(?:\.\d+)?%?$/;
const FLAG_TEXT_PREFIX = 'has_substitution_rule';
const LEGACY_FLAG_TEXT_PREFIX = 'has substitution rule';

export const ATTRIBUTE_DEFINITIONS = {
  "modality": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Directive polarity and execution phase of a management action—critical for separating positive agronomic advice from strict prohibitions.",
    "values": [
      "advised",
      "recommended",
      "continue",
      "start",
      "complete",
      "stop",
      "avoid",
      "do_not"
    ],
    "examples": [
      "[advised / start / continue / complete] \"Farmers are advised to sow varieties...\" (PUN-0001); \"Start crushing/harvesting\" (PUN-0002); \"Continue sowing\" (PUN-0020); \"Complete the planting\" (PUN-0045)",
      "[stop / avoid / do_not] \"Stop irrigating the crop two weeks before harvesting\" (PUN-0044); \"Avoid irrigation in sarson/raya\" (PUN-0014); \"Do not pond water in the field\" (PUN-0118)"
    ]
  },
  "intensity": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Qualitative physical strength, level, or depth of a weather event, natural disaster, or management action (numeric depths stay on Measurement > Other_Quantity; soil texture stays on Soil types (SOIL) via soil_property).",
    "values": [
      "very_light",
      "light",
      "moderate",
      "heavy",
      "very_heavy",
      "extremely_heavy",
      "deep",
      "high",
      "low"
    ],
    "examples": [
      "[light] \"Apply light irrigation at regular interval\" (PUN-0016); \"if frost occurs, apply light irrigation\" (PUN-0135)",
      "[deep] \"Avoid deep hoeing to prevent injuries to the trunk bark\" (PUN-0249)",
      "[heavy / high] \"After heavy rains, the excess water should be drained\" (PUN-0075); \"If high humidity and cloudy weather persists\" (PUN-0123)"
    ]
  },
  "severity": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Seriousness of crop/part/seedling damage, pest/weed infestation, disease infection, symptom, natural disaster, or weather warning (distinct from event magnitude on intensity).",
    "values": [
      "mild",
      "moderate",
      "severe"
    ],
    "examples": [
      "[moderate / severe] \"in case of moderate to severe damage\" (PUN-0085); \"causes severe damage during July-August\" (PUN-0156)",
      "[severe] \"in case of severe infection only\" (PUN-0249); \"crop may be totally denuded due to severe attack\" (PUN-0223)"
    ]
  },
  "certainty": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Forecast or occurrence status of a weather condition, meteorological parameter, natural disaster, weather warning, or pest/disease/symptom risk (distinguishes forecasted/possible risks from observed outbreaks).",
    "values": [
      "confirmed",
      "observed",
      "expected",
      "likely",
      "possible",
      "unlikely"
    ],
    "examples": [
      "[expected] \"as dry and cold weather expected in coming 4-5 days\" (PUN-0003)",
      "[possible] \"damage from possible rainfall/thunderstorm/gusty winds\" (PUN-0044); \"possible dry weather\" (PUN-0009)",
      "[observed / likely] \"Iron deficiency is observed\" (PUN-0173); \"there are chances of false smut\" (PUN-0224)"
    ]
  },
  "measurement_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Semantic category of a Measurement > Quantity / Other_Quantity span (time windows, intervals, days after sowing, and crop/seedling/tree ages belong on Time (TIME) via time_role).",
    "values": [
      "dosage",
      "carrier_volume",
      "seed_rate",
      "row_spacing",
      "plant_spacing",
      "depth",
      "concentration",
      "npk_ratio",
      "count_or_frequency",
      "etl_threshold",
      "damage_pct",
      "defoliation_pct",
      "yield_change",
      "lcc_shade",
      "dimension"
    ],
    "examples": [
      "[dosage / carrier] \"@ 1.5 litre per acre\" [dosage] + \"200 litres of water\" [carrier_volume] (PUN-0001)",
      "[spacing / depth] \"row spacing of 45cm\" + \"plant to plant distance of 10-15 cm\" (PUN-0273); \"20-25 cm deep trenches\" (PUN-0072)",
      "[etl / lcc] \"more than 5% dead hearts (Economic Threshold Level, ETL)\" (PUN-0155); \"shade no 4\" (PUN-0118); \"85-90% defoliation\" (PUN-0159)"
    ]
  },
  "sowing_window": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Direct adjectival sowing/transplanting timing class of a crop, cultivar, or planting material (standalone sowing/optimum-time anchors stay on CropGrowthStage / Period (PER), Management Action (AGTE), and Time (TIME)).",
    "values": [
      "early_sown",
      "timely_sown",
      "normal_sown",
      "late_sown",
      "early_transplanted"
    ],
    "examples": [
      "[timely / late / normal] \"45 kg urea for timely sown crops\" & \"late sown irrigated conditions\" (PUN-0001); \"normal sown gram crop\" (PUN-0003)",
      "[early_sown / early_transplanted] \"early sown oats\" (PUN-0004); \"early transplanted crop\" (PUN-0118)"
    ]
  },
  "water_regime": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Water supply regime under which a crop, cultivar, or field is cultivated (not captured by any active entity or subtype).",
    "values": [
      "irrigated",
      "rainfed"
    ],
    "examples": [
      "[irrigated] \"sow varieties PBW 752, PBW 771 and PBW 757 under late sown irrigated conditions\" (PUN-0001)",
      "[rainfed] \"Start sowing of variety PBW 660 under rainfed conditions\" (PUN-0020); \"PBR-97 under rainfed conditions\" (PUN-0052)"
    ]
  },
  "crop_subtype": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Agronomic, genetic, nutritional, or market subgroup not covered by Crop Level-1 subtypes (FieldCrop/Vegetable/Fruit) that governs fertilizer dose, seedling age, or pest ETL threshold (absorbs pulse/fodder and cultivar quality traits).",
    "values": [
      "pulse",
      "fodder",
      "desi",
      "kabuli",
      "bt",
      "non_bt",
      "hybrid",
      "durum",
      "canola",
      "basmati",
      "zinc_biofortified",
      "chapati_quality"
    ],
    "examples": [
      "[pulse / desi / kabuli] \"50 kg single superphosphate per acre for desi gram but in case of Kabuli gram, drill... 100 kg single superphosphate/acre\" (PUN-0023)",
      "[non_bt / desi] \"in desi cotton... 25 % plants... In non-Bt cotton... damage exceeds 5%\" (PUN-0183)",
      "[hybrid / durum / canola] \"Gobhi Sarson hybrid Hyola PAC 401\" (PUN-0100); \"durum wheat WHD 943\" (PUN-0020); \"canola gobhi sarson\" (PUN-0029)",
      "[zinc / chapati / fodder] \"PBW 1 Chapati, PBW 1 Zn, PBW Zn 2\" (PUN-0020); \"Sow fodder maize (J-1007 and J-1006) for fodder\" (PUN-0073)"
    ]
  },
  "maturity_group": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Duration or maturity length class of a crop or cultivar.",
    "values": [
      "short_duration",
      "medium_duration",
      "long_duration",
      "early_maturing",
      "medium_maturing",
      "late_maturing"
    ],
    "examples": [
      "[early_maturing] \"Start crushing/harvesting early maturing varieties like CoPb 95, CoPb 96...\" (PUN-0033, 23 recs)",
      "[short_duration] \"Use short duration variety TL 17 and TL 15 for better yield\" (PUN-0065, 7 recs)"
    ]
  },
  "planting_cycle": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Crop cycle or agronomic role in a rotation/cropping system (e.g., main crop, sugarcane plant crop vs ratoon crop, intercrop, succeeding rabi crop; intercropping practice itself stays on Management Action (AGTE)).",
    "values": [
      "main_crop",
      "plant_crop",
      "ratoon_crop",
      "intercrop",
      "succeeding_crop"
    ],
    "examples": [
      "[plant_crop / ratoon_crop] \"Iron deficiency is observed both in the ratoon and plant crop\" (PUN-0173); \"kept ratoon crop of sugarcane\" (PUN-0135)",
      "[intercrop] \"Intercropping of wheat, raya, toria, gobhi sarson, pea, gram... in this crop\" (PUN-0045)",
      "[succeeding_crop] \"timely sowing of succeeding crop in the same field\" (PUN-0190)"
    ]
  },
  "application_timing": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Weed-emergence timing class of a herbicide/pesticide (sowing, irrigation, cutting, and harvesting anchors belong on Time (TIME) via reference_event and on standalone Management Action (AGTE) / CropGrowthStage / Period (PER) entities).",
    "values": [
      "pre_emergence",
      "post_emergence"
    ],
    "examples": [
      "[pre_emergence] \"apply pre-emergence herbicides Stomp 30 EC (Pendimethalin)\" (PUN-0001)",
      "[post_emergence] Distinguishes post-emergence herbicides applied after first irrigation / 30-35 DAS (e.g., Clodinafop 15 WP, Atlantis 3.6 WDG in PUN-0012)"
    ]
  },
  "application_sequence": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Ordinal or split-application position in a recurring agronomic schedule (distinct from cardinal counts like '4 sprays' on Measurement > Quantity and from Time (TIME) spans).",
    "values": [
      "first",
      "second",
      "third",
      "last",
      "subsequent",
      "split_dose"
    ],
    "examples": [
      "[first / second] \"each with first and second irrigation\" (PUN-0001); \"First cutting of early sown oats\" (PUN-0004); \"second dose of nitrogen\" (PUN-0243)",
      "[last / split_dose] \"last irrigation may be given\" (PUN-0092); \"Last dose of nitrogen\" (PUN-0118); \"Apply second half dose of nitrogen\" (PUN-0259); \"Soon after the last picking\" (PUN-0142)",
      "[subsequent] \"do not repeat the insecticide of same group in subsequent sprays\" (PUN-0117); \"subsequent spray should be done at 10 days interval\" (PUN-0183)"
    ]
  },
  "soil_property": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Physical particle-size texture, chemical/pH reaction (calcareous/acidic/saline-alkali), or fertility/deficiency status of soil governing fertilizer dose, micronutrient risk, or herbicide restriction (Soil types (SOIL) is a flat entity with no Level-1 subtypes).",
    "values": [
      "light_textured",
      "medium_textured",
      "heavy_textured",
      "sandy_loam",
      "loam",
      "clay",
      "calcareous",
      "acidic",
      "saline_alkali",
      "neutral_alkaline",
      "medium_fertility",
      "nutrient_deficient"
    ],
    "examples": [
      "[light_textured / calcareous] \"In light textured soils in paddy-based system\" (PUN-0004); \"Avoid the use of Shagun 21-11 and ACM-9 on light textured soils\" (PUN-0012); \"light textured and calcareous soils\" (PUN-0063)",
      "[fertility / deficient] \"In medium fertility soils, apply 55 kg DAP/acre\" (PUN-0001); \"In potassium deficient soils\" (PUN-0020); \"particularly in sulphur deficient soils\" (PUN-0065)"
    ]
  },
  "moisture_state": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Non-flooding moisture or dryness state on soil, fields, harvested produce, seed/planting material, crop residues, storage godowns, or water channels (flooding belongs on Natural_Disaster; 'water stress' disorder belongs on Disease > OtherDisease).",
    "values": [
      "deficit",
      "optimum",
      "dry",
      "wet"
    ],
    "examples": [
      "[deficit / optimum] \"Weeding the crop to save from nutrient and moisture stress\" (PUN-0259); \"fields should not be allowed to develop cracks\" (PUN-0062); \"When the soil attains the optimum moisture condition\" (PUN-0002); \"maintain the optimum grain moisture\" (PUN-0190)",
      "[dry / wet] \"Cotton should be picked clean and dry\" + \"Do not keep the picked cotton in wet water channels\" + \"Store kapas in a dry godown\" (PUN-0142)"
    ]
  },
  "weather_state": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Specific routine meteorological condition inside Weather > WeatherCondition, Humidity, or climate-qualified Location (LOC) governing irrigation, spraying, harvesting, or disease risk (severe hazards belong on Natural_Disaster).",
    "values": [
      "dry",
      "clear",
      "rainy",
      "cloudy",
      "sunny",
      "humid",
      "cold"
    ],
    "examples": [
      "[dry / cold / clear] \"dry and cold weather expected in coming 4-5 days\" (PUN-0003); \"dry weather is expected\" (PUN-0033); \"Plan chemical spray when weather become clear\" (PUN-0064)",
      "[rainy / cloudy / sunny] \"possible rainy weather during next 3-4 days\" (PUN-0045); \"If high humidity and cloudy weather persists\" (PUN-0123); \"at weekly interval on sunny days\" (PUN-0004)",
      "[humid] \"in the entire state except humid areas\" (PUN-0023); \"At boot stage, if high humidity occurs\" (PUN-0224)"
    ]
  },
  "time_role": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Functional role of a Time (TIME) or Time (TIME) > Season mention (Time owns all calendar dates, months, fortnights, weeks, seasons, DAS/relative offsets, repeat intervals, time-of-day expressions, forecast horizons/durations, pest occurrence windows, and crop/seedling/tree/egg ages).",
    "values": [
      "calendar_window",
      "season",
      "relative_offset",
      "repeat_interval",
      "time_of_day",
      "duration_or_age"
    ],
    "examples": [
      "[calendar / season] \"25 October to 10 November\" (PUN-0023); \"during Kharif season\" (PUN-0012); \"next rabi season\" (PUN-0044)",
      "[relative_offset / repeat] \"within 2 days of sowing\" (PUN-0001); \"after 30-35 days of sowing\" (PUN-0012); \"at weekly interval\" (PUN-0004); \"twice a week\" (PUN-0075)",
      "[time_of_day / duration_or_age] \"Avoid harvesting during night\" (PUN-0106); \"in coming 4-5 days\" (PUN-0003); \"30 days old seedlings\" (PUN-0029); \"tree of 4-6 years old\" (PUN-0262)"
    ]
  }
};

export const ENTITY_ALLOWED_ATTRIBUTES = {
  "Agri_Waste": [
    "moisture_state"
  ],
  "Agricultural infrastructure (AGFA)": [
    "moisture_state"
  ],
  "Agricultural machinery (AGEQ)": [],
  "Crop": [
    "sowing_window",
    "water_regime",
    "crop_subtype",
    "maturity_group",
    "planting_cycle"
  ],
  "CropGrowthStage": [],
  "Cultivar (CUL)": [
    "sowing_window",
    "water_regime",
    "crop_subtype",
    "maturity_group"
  ],
  "Disease": [
    "severity",
    "certainty"
  ],
  "Fertilizer": [
    "application_sequence"
  ],
  "Field_Area": [
    "water_regime",
    "moisture_state"
  ],
  "InsectPest": [
    "severity",
    "certainty"
  ],
  "Location (LOC)": [
    "weather_state"
  ],
  "Management Action": [
    "modality",
    "intensity",
    "application_sequence"
  ],
  "Measurement": [
    "measurement_type"
  ],
  "Money": [],
  "Natural_Disaster": [
    "intensity",
    "severity",
    "certainty"
  ],
  "Organization (ORG)": [],
  "Other organisms (OTHER)": [],
  "Part": [
    "severity"
  ],
  "Person": [],
  "Pesticide": [
    "application_timing",
    "application_sequence"
  ],
  "Products (PRO)": [
    "moisture_state"
  ],
  "SeedOrPlantingMaterial": [
    "severity",
    "sowing_window",
    "crop_subtype",
    "moisture_state"
  ],
  "Soil types (SOIL)": [
    "soil_property",
    "moisture_state"
  ],
  "SoilNutrientElements": [
    "application_sequence"
  ],
  "Symptom": [
    "severity",
    "certainty"
  ],
  "Time (TIME)": [
    "time_role"
  ],
  "Water bodies (WATBO)": [
    "moisture_state"
  ],
  "Weather": [
    "intensity",
    "certainty",
    "weather_state"
  ],
  "WeatherWarning": [
    "severity",
    "certainty"
  ],
  "Weed": [
    "severity"
  ]
};

export const SUBTYPE_ALLOWED_ATTRIBUTES = {
  "Weather::WeatherCondition": [
    "intensity",
    "certainty"
  ],
  "Weather::Meteorological parameters > Rainfall": [
    "intensity",
    "certainty"
  ],
  "Weather::Meteorological parameters > Humidity": [
    "intensity",
    "certainty",
    "weather_state"
  ],
  "Weather::Meteorological parameters > Temp": [],
  "Weather::Meteorological parameters > WindSpeed": [
    "intensity"
  ],
  "Weather::Meteorological parameters > WindDirection": [],
  "Weather::Meteorological parameters > CloudCover": []
};

/**
 * Returns the ordered list of allowed attribute keys for a given entity type
 * and optional subcategory (including Level-2 Weather paths like
 * "Meteorological parameters > Rainfall" or "Meteorological parameters > Humidity").
 */
export function getAllowedAttributes(entityType, subtype) {
  if (!entityType) return [];
  if (subtype) {
    const key = `${entityType}::${subtype}`;
    if (Object.prototype.hasOwnProperty.call(SUBTYPE_ALLOWED_ATTRIBUTES, key)) {
      return SUBTYPE_ALLOWED_ATTRIBUTES[key];
    }
  }
  return ENTITY_ALLOWED_ATTRIBUTES[entityType] || [];
}

export function getAttributeDefinition(attrKey) {
  return ATTRIBUTE_DEFINITIONS[attrKey] || null;
}

export function getAttributeDescription(attrKey) {
  return ATTRIBUTE_DEFINITIONS[attrKey]?.description || '';
}

/**
 * Returns the fixed dropdown options for an enum attribute, scoped to the
 * active entity type and subtype when the attribute defines per-target values.
 */
export function getAttributeOptions(attrKey, entityType, subtype) {
  const def = ATTRIBUTE_DEFINITIONS[attrKey];
  if (!def || def.kind !== 'enum') return [];
  if (def.valuesByTarget) {
    if (entityType && subtype) {
      const subKey = `${entityType}::${subtype}`;
      if (Array.isArray(def.valuesByTarget[subKey])) {
        return def.valuesByTarget[subKey];
      }
    }
    if (entityType && Array.isArray(def.valuesByTarget[entityType])) {
      return def.valuesByTarget[entityType];
    }
  }
  return Array.isArray(def.values) ? def.values : [];
}

export function parseFlagTextValue(val) {
  if (val === undefined || val === null) return { flag: '', detail: '' };
  const s = String(val).trim();
  if (!s) return { flag: '', detail: '' };
  if (s === 'none') return { flag: 'none', detail: '' };
  for (const prefix of [FLAG_TEXT_PREFIX, LEGACY_FLAG_TEXT_PREFIX]) {
    if (s === prefix) return { flag: FLAG_TEXT_PREFIX, detail: '' };
    if (s.startsWith(`${prefix}:`)) {
      return {
        flag: FLAG_TEXT_PREFIX,
        detail: s.slice(prefix.length + 1).trim(),
      };
    }
  }
  return { flag: '', detail: '' };
}

export function formatFlagTextValue(flag, detail = '') {
  if (!flag) return undefined;
  if (flag === 'none') return 'none';
  if (flag === FLAG_TEXT_PREFIX || flag === LEGACY_FLAG_TEXT_PREFIX) {
    const cleanDetail = String(detail || '').trim();
    return cleanDetail ? `${FLAG_TEXT_PREFIX}: ${cleanDetail}` : FLAG_TEXT_PREFIX;
  }
  return undefined;
}

export function isValidAttributeValue(attrKey, val, entityType, subtype) {
  if (val === undefined || val === null || val === '') return false;
  const def = ATTRIBUTE_DEFINITIONS[attrKey];
  if (!def) return false;

  if (def.kind === 'number') {
    if (typeof val === 'number') return Number.isFinite(val);
    const s = String(val).trim();
    return NUMERIC_PATTERN.test(s) && Number.isFinite(Number(s));
  }

  if (def.kind === 'numeric_or_ratio') {
    if (typeof val === 'number') return Number.isFinite(val);
    const s = String(val).trim();
    return (
      (NUMERIC_PATTERN.test(s) && Number.isFinite(Number(s))) ||
      RATIO_PATTERN.test(s)
    );
  }

  if (def.kind === 'numeric_percent') {
    if (typeof val === 'number') return Number.isFinite(val) && val >= 0;
    const s = String(val).trim();
    return NUMERIC_PERCENT_PATTERN.test(s);
  }

  if (def.kind === 'flag_text') {
    const s = String(val).trim();
    return (
      s === 'none' ||
      s === FLAG_TEXT_PREFIX ||
      s.startsWith(`${FLAG_TEXT_PREFIX}:`) ||
      s === LEGACY_FLAG_TEXT_PREFIX ||
      s.startsWith(`${LEGACY_FLAG_TEXT_PREFIX}:`)
    );
  }

  const options = getAttributeOptions(attrKey, entityType, subtype);
  if (!Array.isArray(options) || options.length === 0) return false;
  return options.includes(String(val));
}

export function parseAttributeValue(attrKey, val, entityType, subtype) {
  if (!isValidAttributeValue(attrKey, val, entityType, subtype)) return undefined;
  const def = ATTRIBUTE_DEFINITIONS[attrKey];
  if (def.kind === 'number') {
    return typeof val === 'number' ? val : Number(String(val).trim());
  }
  if (def.kind === 'numeric_or_ratio') {
    if (typeof val === 'number') return val;
    const s = String(val).trim();
    return NUMERIC_PATTERN.test(s) ? Number(s) : s;
  }
  if (def.kind === 'numeric_percent') {
    if (typeof val === 'number') return val;
    const s = String(val).trim();
    return s.endsWith('%') ? s : Number(s);
  }
  if (def.kind === 'flag_text') {
    const { flag, detail } = parseFlagTextValue(val);
    return formatFlagTextValue(flag, detail);
  }
  return String(val);
}

export function formatAttributeLabel(attrKey) {
  if (!attrKey) return '';
  const def = ATTRIBUTE_DEFINITIONS[attrKey];
  if (def?.label) return def.label;
  return String(attrKey)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatAttributeOption(val) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/_/g, ' ');
}

/**
 * Returns a clean plain object containing only non-empty attribute entries,
 * or undefined when no attributes are set.
 */
export function cleanAttributes(attrs) {
  if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)) return undefined;
  const out = {};
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'string') {
      const trimmed = v.trim();
      if (!trimmed) continue;
      out[k] = trimmed;
    } else if (typeof v === 'number') {
      if (!Number.isFinite(v)) continue;
      out[k] = v;
    } else if (typeof v === 'boolean') {
      out[k] = v;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Filters an existing attributes object against the allowed attributes (and
 * scoped option values) of a new entity type and optional subtype. Preserves
 * compatible attributes and reports how many incompatible attributes were dropped.
 */
export function filterAttributesForEntity(entityType, attrs, subtype) {
  const cleaned = cleanAttributes(attrs);
  if (!cleaned) return { attributes: undefined, droppedCount: 0 };
  const allowed = new Set(getAllowedAttributes(entityType, subtype));
  const kept = {};
  let droppedCount = 0;
  for (const [k, v] of Object.entries(cleaned)) {
    if (allowed.has(k) && isValidAttributeValue(k, v, entityType, subtype)) {
      kept[k] = v;
    } else {
      droppedCount += 1;
    }
  }
  return {
    attributes: Object.keys(kept).length > 0 ? kept : undefined,
    droppedCount,
  };
}
