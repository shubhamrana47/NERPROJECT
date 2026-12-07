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
      "heavy",
      "above_etl",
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
  "temporal_scope": {
    "kind": "enum",
    "values": [
      "past",
      "current",
      "upcoming",
      "short_term",
      "medium_term",
      "seasonal",
      "kharif",
      "rabi",
      "zaid",
      "pre_monsoon",
      "monsoon",
      "post_monsoon",
      "winter",
      "summer"
    ]
  },
  "spatial_scope": {
    "kind": "enum",
    "values": [
      "field_level",
      "farm_level",
      "local",
      "block_level",
      "district_level",
      "regional",
      "state_level",
      "agro_climatic_zone",
      "isolated_places",
      "scattered_places",
      "widespread"
    ]
  },
  "crop_group": {
    "kind": "enum",
    "values": [
      "cereal",
      "oilseed",
      "pulse",
      "fodder",
      "cash_crop",
      "vegetable",
      "fruit"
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
      "spring",
      "autumn",
      "intercrop",
      "succeeding_crop"
    ]
  },
  "crop_subtype": {
    "kind": "enum",
    "values": [
      "desi",
      "kabuli",
      "durum",
      "non_bt",
      "canola",
      "basmati",
      "evergreen",
      "hybrid"
    ]
  },
  "propagule_type": {
    "kind": "enum",
    "values": [
      "seed",
      "seedling",
      "cane_sett",
      "seed_cane"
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
      "stunting",
      "delayed_maturity"
    ]
  },
  "purity_status": {
    "kind": "enum",
    "values": [
      "true_to_type",
      "off_type",
      "weed_free"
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
      "WDG",
      "WP",
      "SC",
      "SG",
      "SL",
      "SE",
      "DF",
      "GR",
      "G",
      "DC",
      "SP",
      "granules",
      "encapsulated",
      "ester",
      "talc_based",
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
      "synthetic_chemical",
      "botanical_biopesticide",
      "microbial_biopesticide",
      "bio_fertilizer",
      "organic_manure",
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
      "antifungal",
      "antibacterial",
      "disinfectant",
      "broadleaf_weed",
      "grassy_weed",
      "broad_spectrum"
    ]
  },
  "carrier_medium": {
    "kind": "enum",
    "values": [
      "water",
      "dry_sand",
      "moist_sand",
      "talc",
      "soil",
      "kerosenized_water"
    ]
  },
  "nutrient_tier": {
    "kind": "enum",
    "values": [
      "primary_macro",
      "secondary_macro",
      "micronutrient",
      "organic_bio"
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
  "etl_threshold": {
    "kind": "enum",
    "values": [
      "below_etl",
      "at_etl",
      "above_etl",
      "low_incidence",
      "moderate_incidence",
      "high_incidence"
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
  "causal_agent": {
    "kind": "enum",
    "values": [
      "fungus",
      "bacteria",
      "virus",
      "phytoplasma",
      "nematode",
      "oomycete",
      "abiotic_stress",
      "nutrient_deficiency",
      "unknown"
    ]
  },
  "soil_texture": {
    "kind": "enum",
    "values": [
      "light_textured",
      "calcareous",
      "sandy_loam",
      "clay",
      "loam",
      "generic_soil"
    ]
  },
  "soil_fertility_status": {
    "kind": "enum",
    "values": [
      "medium_fertility",
      "potassium_deficient",
      "sulphur_deficient",
      "nutrient_deficient"
    ]
  },
  "moisture_state": {
    "kind": "enum",
    "values": [
      "deficit",
      "optimum",
      "excess",
      "waterlogged"
    ]
  },
  "agronomic_suitability": {
    "kind": "enum",
    "values": [
      "favourable",
      "unfavourable",
      "ideal"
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
      "intercropping",
      "ratoon_system",
      "crop_rotation",
      "zero_till_residue"
    ]
  },
  "application_method": {
    "kind": "enum",
    "values": [
      "foliar_spray",
      "broadcast",
      "drill",
      "whorl_spot_application",
      "soil_drench",
      "trunk_paint",
      "seed_treatment",
      "stapling_cards",
      "manual_roguing",
      "burying"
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
      "bio_inoculant",
      "wild_organism"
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
    "crop_subtype",
    "propagule_type",
    "physical_damage_loss",
    "purity_status",
    "temporal_scope",
    "spatial_scope"
  ],
  "Cultivar (CUL)": [
    "polarity",
    "maturity_group",
    "resistance_trait",
    "water_regime",
    "sowing_window",
    "crop_subtype",
    "temporal_scope",
    "spatial_scope"
  ],
  "Part (PART)": [
    "physical_damage_loss",
    "severity"
  ],
  "Period (PER)": [
    "direction",
    "temporal_scope"
  ],
  "Products (PRO)": [
    "quality_metric",
    "direction",
    "temporal_scope"
  ],
  "Agri_Waste": [
    "polarity",
    "temporal_scope"
  ],
  "Pesticide": [
    "polarity",
    "formulation_type",
    "chemical_class",
    "origin_type",
    "application_timing",
    "target_spectrum",
    "carrier_medium",
    "temporal_scope",
    "spatial_scope"
  ],
  "Fertilizer": [
    "polarity",
    "direction",
    "nutrient_tier",
    "origin_type",
    "application_timing",
    "temporal_scope",
    "spatial_scope"
  ],
  "Agricultural technologies (AGTE)": [
    "polarity",
    "intensity",
    "cropping_system",
    "application_method",
    "application_timing",
    "temporal_scope",
    "spatial_scope"
  ],
  "Agricultural machinery (AGEQ)": [
    "equipment_role",
    "spatial_scope"
  ],
  "Agricultural infrastructure (AGFA)": [
    "moisture_state",
    "spatial_scope"
  ],
  "InsectPest": [
    "severity",
    "intensity",
    "certainty",
    "life_stage",
    "etl_threshold",
    "behavior_resistance",
    "temporal_scope",
    "spatial_scope"
  ],
  "Disease": [
    "severity",
    "certainty",
    "probability",
    "direction",
    "causal_agent",
    "temporal_scope",
    "spatial_scope"
  ],
  "Symptom": [
    "severity",
    "intensity",
    "certainty",
    "temporal_scope"
  ],
  "Weed": [
    "weed_type",
    "intensity",
    "severity",
    "polarity",
    "purity_status"
  ],
  "Other organisms (OTHER)": [
    "functional_role",
    "life_stage",
    "temporal_scope"
  ],
  "Weather": [
    "certainty",
    "probability",
    "agronomic_suitability",
    "temporal_scope",
    "spatial_scope"
  ],
  "Natural_Disaster": [
    "intensity",
    "severity",
    "certainty",
    "probability",
    "temporal_scope",
    "spatial_scope"
  ],
  "Rainfall": [
    "value",
    "min",
    "max",
    "unit",
    "intensity",
    "certainty",
    "probability",
    "direction",
    "temporal_scope",
    "spatial_scope"
  ],
  "Hydrological phenomena (HYDPH)": [
    "intensity",
    "severity",
    "polarity",
    "moisture_state",
    "temporal_scope"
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
    "soil_texture",
    "soil_fertility_status",
    "moisture_state",
    "temporal_scope",
    "spatial_scope"
  ],
  "Water bodies (WATBO)": [
    "moisture_state",
    "spatial_scope"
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
    "water_regime",
    "spatial_scope"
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
