/**
 * Entity attribute schema with strictly fixed dropdown options for every attribute.
 * Attributes are optional key-value metadata attached to tagged entity spans.
 * All attributes use closed enum option lists to maintain annotation certainty.
 */

export const ATTRIBUTE_DEFINITIONS = {
  "polarity": {
    "kind": "enum",
    "values": [
      "positive",
      "negative"
    ]
  },
  "direction": {
    "kind": "enum",
    "values": [
      "increase",
      "decrease",
      "delay",
      "hasten",
      "maintain"
    ]
  },
  "intensity": {
    "kind": "enum",
    "values": [
      "light",
      "moderate",
      "heavy",
      "very_heavy",
      "deep",
      "high",
      "low"
    ]
  },
  "severity": {
    "kind": "enum",
    "values": [
      "mild",
      "moderate",
      "severe",
      "yellow",
      "orange",
      "red"
    ]
  },
  "certainty": {
    "kind": "enum",
    "values": [
      "confirmed",
      "observed",
      "expected",
      "likely",
      "possible"
    ]
  },
  "probability": {
    "kind": "enum",
    "values": [
      "very_low",
      "low",
      "moderate",
      "high",
      "very_high",
      "unlikely",
      "possible",
      "likely",
      "very_likely",
      "certain"
    ]
  },
  "value": {
    "kind": "enum",
    "values": [
      "zero",
      "trace",
      "low",
      "moderate",
      "high",
      "very_high",
      "below_normal",
      "normal",
      "above_normal",
      "exact",
      "approximate"
    ]
  },
  "min": {
    "kind": "enum",
    "values": [
      "zero",
      "very_low",
      "low",
      "below_normal",
      "normal",
      "moderate",
      "high"
    ]
  },
  "max": {
    "kind": "enum",
    "values": [
      "low",
      "moderate",
      "normal",
      "above_normal",
      "high",
      "very_high",
      "extreme"
    ]
  },
  "operator": {
    "kind": "enum",
    "values": [
      "=",
      ">",
      ">=",
      "<",
      "<=",
      "~"
    ]
  },
  "unit": {
    "kind": "enum",
    "values": [
      "kg",
      "g",
      "mg",
      "quintal",
      "tonnes",
      "litre",
      "ml",
      "cm",
      "mm",
      "m",
      "%",
      "ppm",
      "°C",
      "km/h",
      "days",
      "weeks",
      "months",
      "count",
      "ratio",
      "shade",
      "INR"
    ]
  },
  "per_unit": {
    "kind": "enum",
    "values": [
      "acre",
      "ha",
      "tree",
      "plant",
      "kg_seed",
      "kg_soil",
      "litre_water",
      "spot"
    ]
  },
  "measurement_type": {
    "kind": "enum",
    "values": [
      "dosage",
      "carrier_volume",
      "seed_rate",
      "row_spacing",
      "plant_spacing",
      "depth",
      "concentration",
      "npk_ratio",
      "spray_count",
      "etl_threshold",
      "yield_change",
      "trap_density",
      "lcc_shade",
      "age",
      "dimension"
    ]
  },
  "crop_group": {
    "kind": "enum",
    "values": [
      "pulse",
      "fodder"
    ]
  },
  "water_regime": {
    "kind": "enum",
    "values": [
      "irrigated",
      "rainfed"
    ]
  },
  "sowing_window": {
    "kind": "enum",
    "values": [
      "early_sown",
      "timely_sown",
      "normal_sown",
      "late_sown",
      "early_transplanted"
    ]
  },
  "planting_cycle": {
    "kind": "enum",
    "values": [
      "plant_crop",
      "ratoon_crop",
      "succeeding_crop"
    ]
  },
  "propagule_type": {
    "kind": "enum",
    "values": [
      "seed",
      "seedling",
      "cane_sett"
    ]
  },
  "physical_damage_loss": {
    "kind": "enum",
    "values": [
      "lodging",
      "shattering",
      "over_ripening",
      "shedding",
      "mechanical_injury",
      "denudation",
      "stunting"
    ]
  },
  "purity_status": {
    "kind": "enum",
    "values": [
      "true_to_type",
      "off_type"
    ]
  },
  "maturity_group": {
    "kind": "enum",
    "values": [
      "short_duration",
      "early_maturing",
      "medium_maturing",
      "late_maturing"
    ]
  },
  "resistance_trait": {
    "kind": "enum",
    "values": [
      "disease_resistant",
      "pest_resistant",
      "drought_tolerant",
      "heat_tolerant",
      "cold_tolerant",
      "salinity_tolerant",
      "waterlogging_tolerant",
      "lodging_resistant",
      "shattering_resistant",
      "herbicide_tolerant",
      "stress_tolerant"
    ]
  },
  "formulation_type": {
    "kind": "enum",
    "values": [
      "EC",
      "WG",
      "WP",
      "SC",
      "SG",
      "SL",
      "SE",
      "DF",
      "GR",
      "DC",
      "SP",
      "encapsulated",
      "ester",
      "solution",
      "paint"
    ]
  },
  "chemical_class": {
    "kind": "enum",
    "values": [
      "organophosphate",
      "synthetic_pyrethroid",
      "neonicotinoid",
      "carbamate",
      "diamide",
      "triazole",
      "strobilurin",
      "benzimidazole",
      "dithiocarbamate",
      "copper_based",
      "sulphur_based",
      "biopesticide",
      "growth_regulator",
      "sulfonylurea",
      "dinitroaniline",
      "chloroacetamide"
    ]
  },
  "origin_type": {
    "kind": "enum",
    "values": [
      "botanical_biopesticide",
      "microbial_biopesticide",
      "bio_fertilizer",
      "mineral_amendment"
    ]
  },
  "application_timing": {
    "kind": "enum",
    "values": [
      "pre_sowing",
      "at_sowing",
      "pre_emergence",
      "post_emergence",
      "before_irrigation",
      "after_irrigation",
      "pre_harvest",
      "post_harvest"
    ]
  },
  "target_spectrum": {
    "kind": "enum",
    "values": [
      "antibacterial",
      "disinfectant",
      "broad_spectrum"
    ]
  },
  "carrier_medium": {
    "kind": "enum",
    "values": [
      "dry_sand",
      "moist_sand",
      "talc",
      "kerosenized_water"
    ]
  },
  "life_stage": {
    "kind": "enum",
    "values": [
      "egg",
      "larva",
      "caterpillar",
      "nymph",
      "pupa",
      "adult"
    ]
  },
  "behavior_resistance": {
    "kind": "enum",
    "values": [
      "gregarious",
      "insecticide_resistance",
      "pest_resurgence",
      "patchy_infestation"
    ]
  },
  "moisture_state": {
    "kind": "enum",
    "values": [
      "deficit",
      "optimum",
      "excess"
    ]
  },
  "weed_type": {
    "kind": "enum",
    "values": [
      "grassy",
      "broadleaf",
      "hardy_broadleaf",
      "sedge",
      "parasitic_contaminant"
    ]
  },
  "cropping_system": {
    "kind": "enum",
    "values": [
      "paddy_based",
      "crop_rotation"
    ]
  },
  "equipment_role": {
    "kind": "enum",
    "values": [
      "seeder_planter",
      "tillage_implement",
      "harvester",
      "sprayer_nozzle",
      "pest_trap",
      "diagnostic_tool"
    ]
  },
  "quality_metric": {
    "kind": "enum",
    "values": [
      "grain_yield",
      "milling_quality",
      "head_rice_recovery",
      "grain_moisture",
      "fibre_quality",
      "fruit_quality",
      "fodder_availability"
    ]
  },
  "functional_role": {
    "kind": "enum",
    "values": [
      "biocontrol_parasitoid",
      "biocontrol_host",
      "bio_inoculant"
    ]
  }
};

export const ENTITY_ALLOWED_ATTRIBUTES = {
  "Crop": [
    "polarity",
    "crop_group",
    "water_regime",
    "sowing_window",
    "planting_cycle",
    "propagule_type",
    "physical_damage_loss",
    "purity_status"
  ],
  "Cultivar (CUL)": [
    "polarity",
    "maturity_group",
    "resistance_trait",
    "water_regime",
    "sowing_window"
  ],
  "Part (PART)": [
    "physical_damage_loss",
    "severity"
  ],
  "Period (PER)": [
    "direction"
  ],
  "Products (PRO)": [
    "quality_metric",
    "direction"
  ],
  "Agri_Waste": [
    "polarity"
  ],
  "Pesticide": [
    "polarity",
    "formulation_type",
    "chemical_class",
    "origin_type",
    "application_timing",
    "target_spectrum",
    "carrier_medium"
  ],
  "Fertilizer": [
    "polarity",
    "direction",
    "origin_type",
    "application_timing"
  ],
  "Agricultural technologies (AGTE)": [
    "polarity",
    "intensity",
    "cropping_system",
    "application_timing"
  ],
  "Agricultural machinery (AGEQ)": [
    "equipment_role"
  ],
  "Agricultural infrastructure (AGFA)": [
    "moisture_state"
  ],
  "InsectPest": [
    "severity",
    "intensity",
    "certainty",
    "life_stage",
    "behavior_resistance"
  ],
  "Disease": [
    "severity",
    "certainty",
    "probability",
    "direction"
  ],
  "Symptom": [
    "severity",
    "intensity",
    "certainty"
  ],
  "Weed": [
    "weed_type",
    "intensity",
    "severity",
    "polarity"
  ],
  "Other organisms (OTHER)": [
    "functional_role",
    "life_stage"
  ],
  "Weather": [
    "polarity",
    "certainty",
    "probability"
  ],
  "Natural_Disaster": [
    "intensity",
    "severity",
    "certainty",
    "probability"
  ],
  "Rainfall": [
    "value",
    "min",
    "max",
    "unit",
    "intensity",
    "certainty",
    "probability",
    "direction"
  ],
  "Hydrological phenomena (HYDPH)": [
    "intensity",
    "severity",
    "polarity"
  ],
  "Natural Environment": [
    "value",
    "min",
    "max",
    "unit",
    "direction",
    "intensity",
    "certainty",
    "polarity",
    "moisture_state"
  ],
  "Water bodies (WATBO)": [
    "moisture_state"
  ],
  "Quantity": [
    "value",
    "min",
    "max",
    "operator",
    "unit",
    "per_unit",
    "measurement_type",
    "direction"
  ],
  "Other_Quantity": [
    "value",
    "min",
    "max",
    "operator",
    "unit",
    "per_unit",
    "measurement_type"
  ],
  "Field_Area": [
    "water_regime"
  ],
  "Location (LOC)": [
    "polarity"
  ],
  "Time (TIME)": [
    "polarity"
  ],
  "Organization (ORG)": [],
  "Person": [],
  "Money": [
    "value",
    "unit",
    "direction"
  ]
};

export function getAllowedAttributes(entityType) {
  if (!entityType) return [];
  return ENTITY_ALLOWED_ATTRIBUTES[entityType] || [];
}

export function getAttributeDefinition(attrKey) {
  return ATTRIBUTE_DEFINITIONS[attrKey] || null;
}

export function isValidAttributeValue(attrKey, val) {
  if (val === undefined || val === null || val === '') return false;
  const def = ATTRIBUTE_DEFINITIONS[attrKey];
  if (!def || !Array.isArray(def.values)) return false;
  return def.values.includes(String(val));
}

export function formatAttributeLabel(attrKey) {
  if (!attrKey) return '';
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
    if (typeof v === 'string' && v.trim() === '') continue;
    out[k] = typeof v === 'string' ? v.trim() : v;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Filters an existing attributes object against the allowed attributes of a new
 * entity type. Preserves compatible attributes and reports how many incompatible
 * attributes were dropped.
 */
export function filterAttributesForEntity(entityType, attrs) {
  const cleaned = cleanAttributes(attrs);
  if (!cleaned) return { attributes: undefined, droppedCount: 0 };
  const allowed = new Set(getAllowedAttributes(entityType));
  const kept = {};
  let droppedCount = 0;
  for (const [k, v] of Object.entries(cleaned)) {
    if (allowed.has(k) && isValidAttributeValue(k, v)) {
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
