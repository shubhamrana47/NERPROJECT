/**
 * Hierarchical Entity -> Level-1 -> Level-2 subcategory definitions and verbatim
 * descriptions synced with FINAL_ENTITY_TABLE (1)_with_references.docx (29 top-level
 * entities, 58 entity rows: 10 hierarchical parents + 19 flat independent entities).
 *
 * Level-1 grouping nodes that contain Level-2 leaves (e.g., Weather > Meteorological parameters)
 * declare a `children` array where each leaf carries both its short `name` and its canonical
 * hierarchy path `fullName` (e.g., "Meteorological parameters > Rainfall").
 */

export const ENTITY_SUBTYPES = {
  "Crop": [
    {
      "name": "FieldCrop",
      "description": "Field crops refer to plants cultivated in large fields, mainly used for providing food, oil, and raw materials for clothing. Specifically, they include grain crops such as cereals and tubers, as well as cash crops such as oil crops, cotton, hemp, and kudzu."
    },
    {
      "name": "Fruit",
      "description": "Fruits refer to the fruits of plants, generally developed from the gametes or sexual organs of plants. The definition of fruits is usually subjective; therefore, this specification strictly classifies them in accordance with the SB/T 11024-2013 Classification and Codes of Fresh Fruits."
    },
    {
      "name": "Vegetable",
      "description": "Vegetables refer to herbaceous plants that can be used as non-staple food, as well as a small number of woody plants and fungi. In this specification, the specific classification and codes of vegetables follow the SB/T 10029-2012 Classification and Codes of Fresh Vegetables."
    }
  ],
  "Disease": [
    {
      "name": "BacterialDisease",
      "description": "Bacterial diseases: a type of disease caused by bacterial pathogen infection."
    },
    {
      "name": "FungalDisease",
      "description": "Fungal diseases: a type of disease caused by fungal pathogen infection."
    },
    {
      "name": "NematodeDisease",
      "description": "Nematode diseases: a type of plant disease caused by the invasion and parasitism of plant-parasitic nematodes."
    },
    {
      "name": "OtherDisease",
      "description": "Physiological diseases other than insect pests, such as those caused by lack of trace elements, adverse natural environments, phytotoxicity, fertilizer damage, etc."
    },
    {
      "name": "ViralDisease",
      "description": "Viral diseases: a type of disease caused by plant virus parasitism."
    }
  ],
  "Fertilizer": [
    {
      "name": "CompoundFertilizer",
      "description": "Compound fertilizer, containing two or three of the three nutrient elements nitrogen, phosphorus, and potassium with labeled contents, is called compound fertilizer."
    },
    {
      "name": "MicronutrientFertilizer",
      "description": "Micronutrient fertilizer, usually referred to as micro-fertilizer for short, refers to fertilizers containing trace nutrient elements, including boron, zinc, molybdenum, iron, manganese, copper, etc."
    },
    {
      "name": "NitrogenFertilizer",
      "description": "Nitrogen fertilizer refers to a unit fertilizer with nitrogen (N) as the main component, which can provide nitrogen nutrition for plants when applied to the soil."
    },
    {
      "name": "OrganicFertilizer",
      "description": "Organic fertilizer is a natural fertilizer mainly made from organic substances through decomposition and maturation. It can supply comprehensive nutrients for crops, improve soil properties and increase soil organic matter content."
    },
    {
      "name": "PhosphorusFertilizer",
      "description": "Phosphorus fertilizer refers to a unit fertilizer with phosphorus (P) as the main component, which can provide phosphorus nutrition for plants when applied to the soil."
    },
    {
      "name": "PotassiumFertilizer",
      "description": "Potassium fertilizer, full name potassium fertilizer, refers to a unit fertilizer with potassium (K) as the main component, which can provide potassium nutrition for plants when applied to the soil."
    }
  ],
  "InsectPest": [
    {
      "name": "ArachnidaPest",
      "description": "Arachnida pests: a type of insect damage caused by the invasion of animals of the class Arachnida, phylum Arthropoda, to plants."
    },
    {
      "name": "InsectaPest",
      "description": "Insecta pests: a type of insect damage caused by the invasion of animals of the class Insecta, phylum Arthropoda, to plants."
    },
    {
      "name": "OtherPest",
      "description": "Other pests: a type of insect damage caused by the invasion of animals other than Insecta and Arachnida to plants."
    }
  ],
  "Location (LOC)": [
    {
      "name": "District",
      "description": "Proper names of official administrative districts, counties, or equivalent second-level administrative subdivisions"
    }
  ],
  "Measurement": [
    {
      "name": "Other_Quantity",
      "description": "Any quantitative expression not measuring the physical amount, yield, or dosage of an agricultural commodity or farm input (and not covered by Temp, Duration, Money, Rainfall, Humidity, Date_and_Time)"
    },
    {
      "name": "Quantity",
      "description": "Any crops, fruits, etc. quantity"
    }
  ],
  "Pesticide": [
    {
      "name": "Acaricide",
      "description": "Agents used to control phytophagous mites are called acaricides."
    },
    {
      "name": "Fungicide",
      "description": "It refers to chemical agents that can effectively control or kill microorganisms (bacteria, fungi, and algae)."
    },
    {
      "name": "Herbicide",
      "description": "It refers to agents that can completely or selectively cause weeds to die, also known as weed killers, which are a type of substance used to eliminate or inhibit plant growth."
    },
    {
      "name": "Insecticide",
      "description": "It refers to chemical agents used to control insect pests."
    },
    {
      "name": "PlantGrowthRegulator",
      "description": "It generally refers to a type of substance with similar physiological and biological effects to plant hormones."
    },
    {
      "name": "Rodenticide",
      "description": "It generally refers to chemical agents used to control rodents."
    },
    {
      "name": "Synergist",
      "description": "It refers to a type of substance that itself does not have a specific activity or has low activity, but can substantially improve the performance of active substances when mixed with them."
    }
  ],
  "Time (TIME)": [
    {
      "name": "Season",
      "description": "agricultural periods of the year characterized by distinct weather patterns or cropping cycles."
    }
  ],
  "Weather": [
    {
      "name": "Meteorological parameters",
      "description": "Quantitative meteorological parameter measurements and forecast variables (CloudCover, Humidity, Rainfall, Temp, WindDirection, WindSpeed).",
      "children": [
        {
          "name": "CloudCover",
          "fullName": "Meteorological parameters > CloudCover",
          "description": "Quantitative cloudiness / sky-cover measurements expressed in octas or percentage cloud cover. Annotate parameter cue + value + unit as one span ('Cloud Cover 0-3 Octa', 'cloud cover 5 octas'). Exclude qualitative sky states without numeric octa values ('cloudy sky', 'cloudy weather', 'clear weather' -> WeatherCondition)."
        },
        {
          "name": "Humidity",
          "fullName": "Meteorological parameters > Humidity",
          "description": "Atmospheric / relative humidity (qualitative high humidity or numeric % RH)."
        },
        {
          "name": "Rainfall",
          "fullName": "Meteorological parameters > Rainfall",
          "description": "Routine/forecast precipitation mentions and quantitative rainfall measurements. Exclude extreme 'heavy rains' (Natural_Disaster), climate zone 'arid and semi-arid', and spray tank water (MeasurementValue)."
        },
        {
          "name": "Temp",
          "fullName": "Meteorological parameters > Temp",
          "description": "Quantitative air temperature values, thresholds, and ranges. Exclude soil temperature and accumulated GDD heat sums."
        },
        {
          "name": "WindDirection",
          "fullName": "Meteorological parameters > WindDirection",
          "description": "Routine/forecast wind bearing angles (compass degrees ° / Degree) and cardinal/intercardinal wind directions (westerly, easterly, north-westerly, NW). Annotate cue + bearing as one span ('Wind Direction 318°-340°', 'westerly winds'). In combined phrases ('westerly winds at 10 kmph'), split direction -> WindDirection and velocity -> WindSpeed. Exclude wind speed (WindSpeed) and air temperature degrees (°C -> Temp)."
        },
        {
          "name": "WindSpeed",
          "fullName": "Meteorological parameters > WindSpeed",
          "description": "Routine/forecast quantitative wind velocity values and ranges (kmph, km/h, m/s, knots). Annotate parameter cue + value + unit as one span ('Wind Speed 5-12 kmph', 'wind speed 2 km/h'). Exclude wind direction bearings (WindDirection) and severe crop-damaging wind hazards ('gusty winds', 'squall', 'cyclone' -> Natural_Disaster; if paired with a speed like 'gusty winds 40 kmph', split hazard -> Natural_Disaster and speed -> WindSpeed)."
        }
      ]
    },
    {
      "name": "WeatherCondition",
      "description": "Qualitative general atmospheric/sky states and routine weather forecast descriptions (no numeric parameter values, no severe hazards)."
    }
  ],
  "Weather Risk": [
    {
      "name": "Natural_Disaster",
      "description": "Extreme crop-damaging meteorological events and anomalous multi-day dry/wet spells. Tightened from AgriNER to exclude non-advisory 'fodder deficits', 'climate change', and 'global warming'. Exclude agency alert words (WeatherWarning) and surface flooding (HYDPH)."
    },
    {
      "name": "WeatherWarning",
      "description": "Official IMD or agency bulletin warning, alert, or color-coded advisory label for hazardous weather. MUST contain an explicit warning/alert/watch cue or IMD color-code ('warning', 'alert', 'No Warning', 'yellow/orange/red warning'). Strictly exclude bare physical hazards without warning cues ('cold wave', 'dense fog', 'frost', 'thunderstorm' -> Natural_Disaster) and plant color signs ('yellow stripes' -> Symptom)."
    }
  ]
};

export const INDEPENDENT_ENTITIES = {
  "Agri_Waste": {
    "description": "Items of Agricultural wastes"
  },
  "Agricultural infrastructure (AGFA)": {
    "description": "Agricultural field layouts, structures, and observation infrastructure."
  },
  "Agricultural machinery (AGEQ)": {
    "description": "Agricultural machinery, implements, sprayers, traps, and water-pumping equipment."
  },
  "CropGrowthStage": {
    "description": "Crop growth stages and phenological/developmental phases."
  },
  "Cultivar (CUL)": {
    "description": "Specific crop varieties, cultivars, or numbered breeding lines."
  },
  "Field_Area": {
    "description": "Any field area for cultivation"
  },
  "Management Action": {
    "description": "Agronomic, cultivation, fertilization, pest-control, and processing techniques."
  },
  "Money": {
    "description": "Any currency, money amount"
  },
  "Organization (ORG)": {
    "description": "Named institutions, research institutes, companies, and political/social organizations"
  },
  "Other organisms (OTHER)": {
    "description": "Non-agricultural wild flora/fauna (merged per Sec. 2.2) and taxonomic ranks such as Order, Family and Genus (per Sec. 2.4). The data also includes ranks such as subphylum."
  },
  "Part": {
    "description": "Anatomical parts or organs of plants (and pests/organisms)."
  },
  "Person": {
    "description": "Names of Persons, farmers, etc."
  },
  "Products (PRO)": {
    "description": "Processed, harvested, or derived agricultural, aquatic, or forage commodities."
  },
  "SeedOrPlantingMaterial": {
    "description": "Propagation materials used to establish crops. Guard: exclude fodder 'First cutting' / '2 cuttings'"
  },
  "Soil types (SOIL)": {
    "description": "Soil texture, classification, pH, and fertility properties."
  },
  "SoilNutrientElements": {
    "description": "Soil nutrient elements only indicate words such as nitrogen, phosphorus, potassium, and trace elements."
  },
  "Symptom": {
    "description": "Symptoms: generally refer to the pathological characteristics of plant physiology, tissue structure, and morphology caused by diseases, insect pests, nutrient deficiency, and adverse environments."
  },
  "Water bodies (WATBO)": {
    "description": "Specific surface/subsurface water bodies and aquatic habitats. A bare generic \"freshwater\" is not treated as an entity mention (implied by the error analysis in Sec. 4.4, not stated as a rule)."
  },
  "Weed": {
    "description": "Names of weeds"
  }
};

/** No entities from FINAL_ENTITY_TABLE (1).docx are hidden/subsumed. */
export const SUBSUMED_ENTITY_TYPES = new Set();

export function getEntitySubtypes(entityType) {
  if (!entityType) return [];
  return ENTITY_SUBTYPES[entityType] || [];
}

/**
 * Returns every selectable leaf subcategory for an entity type, flattening any
 * Level-1 group nodes (e.g., Weather > Meteorological parameters > Rainfall)
 * into `{ name, fullName, parentGroup?, description }`.
 */
export function getEntityLeafSubtypes(entityType) {
  const entries = getEntitySubtypes(entityType);
  const leaves = [];
  for (const entry of entries) {
    if (Array.isArray(entry.children) && entry.children.length > 0) {
      for (const child of entry.children) {
        leaves.push({
          ...child,
          fullName: child.fullName || `${entry.name} > ${child.name}`,
          parentGroup: entry.name,
        });
      }
    } else {
      leaves.push({
        ...entry,
        fullName: entry.fullName || entry.name,
        parentGroup: null,
      });
    }
  }
  return leaves;
}

/**
 * Total count of selectable leaf subcategories under an entity type.
 */
export function getEntitySubtypeCount(entityType) {
  return getEntityLeafSubtypes(entityType).length;
}

export function hasEntitySubtypes(entityType) {
  return getEntitySubtypes(entityType).length > 0;
}
