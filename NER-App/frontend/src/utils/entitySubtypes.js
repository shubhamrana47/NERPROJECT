/**
 * Strictly paper-sourced Parent -> Level-1 Subcategory hierarchy and descriptions
 * extracted verbatim from FINAL_ENTITY_TABLE.docx.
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
  "Natural Environment": [
    {
      "name": "AirCO2Concentration",
      "description": "Air CO2 concentration only indicates concentration values, concentration ranges, or words related to carbon dioxide description."
    },
    {
      "name": "AirHumidity",
      "description": "The labeling principle of air humidity refers to soil moisture."
    },
    {
      "name": "AirTemperature",
      "description": "Air temperature; the labeling principle refers to soil temperature."
    },
    {
      "name": "SoilMoisture",
      "description": "Soil moisture only indicates humidity values, humidity ranges, or words with humidity implications."
    },
    {
      "name": "SoilNutrientElements",
      "description": "Soil nutrient elements only indicate words such as nitrogen, phosphorus, potassium, and trace elements."
    },
    {
      "name": "SoilpH",
      "description": "Soil pH only indicates pH values, acid-base ranges, or words describing acid-base levels."
    },
    {
      "name": "SoilSalinity",
      "description": "Soil salinity only indicates soil salt content, salinity ranges, or words describing salinity levels."
    },
    {
      "name": "SoilTemperature",
      "description": "Soil temperature only indicates temperature values, temperature ranges, or words with temperature implications. When descriptive words include both temperature and humidity implications, they are uniformly labeled as \"Soil Temperature\"."
    },
    {
      "name": "SoilType",
      "description": "Soil type only indicates specific professional terms such as clay, loam, alluvial loam, sandy loam, or professional terms with short qualifiers."
    },
    {
      "name": "Sunshine",
      "description": "Sunshine only indicates light intensity values, intensity ranges, and related words describing light."
    },
    {
      "name": "Water",
      "description": "Water only indicates water requirement values, water requirement ranges, and related words describing water."
    },
    {
      "name": "WindSpeed",
      "description": "Wind only indicates wind speed values, wind speed ranges, and related words describing wind speed."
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
  "Symptom": [
    {
      "name": "Symptom",
      "description": "Symptoms: generally refer to the pathological characteristics of plant physiology, tissue structure, and morphology caused by diseases, insect pests, nutrient deficiency, and adverse environments."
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
  "Agricultural technologies (AGTE)": {
    "description": "Agronomic, cultivation, fertilization, pest-control, and processing techniques."
  },
  "Cultivar (CUL)": {
    "description": "Specific crop varieties, cultivars, or numbered breeding lines."
  },
  "Field_Area": {
    "description": "Any field area for cultivation"
  },
  "Hydrological phenomena (HYDPH)": {
    "description": "Regular hydrological events and water hazards/disasters in one category (Sec. 2.4 applies the meteorology principle to hydrology). In the data this covers waterlogging, flooding, excess water, flood irrigation and transpiration."
  },
  "Location (LOC)": {
    "description": "Named geographic regions and places. Imprecise agricultural areas such as \"soybean area\" or \"Mulberry Garden\" are excluded (Sec. 2.4)."
  },
  "Meteorological phenomena (METPH)": {
    "description": "Normal weather conditions and meteorological disasters (per Sec. 2.4)."
  },
  "Money": {
    "description": "Any currency, money amount"
  },
  "Natural_Disaster": {
    "description": "Any disaster effecting plant growth"
  },
  "Organization (ORG)": {
    "description": "Named institutions, research institutes, companies, and political/social organizations (many added via the 504 public-NER sentences)."
  },
  "Other organisms (OTHER)": {
    "description": "Non-agricultural wild flora/fauna (merged per Sec. 2.2) and taxonomic ranks such as Order, Family and Genus (per Sec. 2.4). The data also includes ranks such as subphylum."
  },
  "Other_Quantity": {
    "description": "Other Quantity, and Measurements"
  },
  "Part (PART)": {
    "description": "Anatomical parts or organs of plants (and pests/organisms)."
  },
  "Period (PER)": {
    "description": "Crop growth stages and phenological/developmental phases."
  },
  "Person": {
    "description": "Names of Persons, farmers, etc."
  },
  "Products (PRO)": {
    "description": "Processed, harvested, or derived agricultural, aquatic, or forage commodities."
  },
  "Quantity": {
    "description": "Any crops, fruits, etc. quantity"
  },
  "Rainfall": {
    "description": "rainfall measurement, rainwater, etc."
  },
  "Time (TIME)": {
    "description": "Calendar months, dates, dekads, seasons, durations, and relative time expressions."
  },
  "Water bodies (WATBO)": {
    "description": "Specific surface/subsurface water bodies and aquatic habitats. A bare generic \"freshwater\" is not treated as an entity mention (implied by the error analysis in Sec. 4.4, not stated as a rule)."
  },
  "Weather": {
    "description": "Any weather related information"
  },
  "Weed": {
    "description": "Names of weeds"
  }
};

/** No entities from FINAL_ENTITY_TABLE.docx are hidden/subsumed. */
export const SUBSUMED_ENTITY_TYPES = new Set();

export function getEntitySubtypes(entityType) {
  if (!entityType) return [];
  return ENTITY_SUBTYPES[entityType] || [];
}

export function hasEntitySubtypes(entityType) {
  return getEntitySubtypes(entityType).length > 0;
}
