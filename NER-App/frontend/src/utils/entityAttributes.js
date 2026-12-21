/**
 * Entity attribute schema synced verbatim with Attributes_Table_Merged.docx (43 mandatory
 * advisory attributes) and aligned with the 3-level entity hierarchy in
 * FINAL_ENTITY_TABLE (1).docx (30 active entities).
 *
 * Attributes are optional key-value metadata attached to tagged entity spans:
 * - 38 attributes use fixed dropdown option lists (kind: "enum").
 * - 1 attribute accepts numeric float or colon-delimited ratio input (value: "numeric_or_ratio").
 * - 2 attributes accept numeric float input (min, max: "number").
 * - 1 attribute accepts numeric / percentage input (concentration: "numeric_percent").
 * - 1 attribute uses flag + optional free-text detail (substitution_rule: "flag_text").
 * Each attribute carries its description (Meaning) for hover tooltips and entity/subtype-scoped
 * option lists where applicable (valuesByTarget).
 */

const NUMERIC_PATTERN = /^-?\d+(?:\.\d+)?$/;
const RATIO_PATTERN = /^\d+(?:\.\d+)?(?::\d+(?:\.\d+)?)+$/;
const NUMERIC_PERCENT_PATTERN = /^\d+(?:\.\d+)?%?$/;
const FLAG_TEXT_PREFIX = 'has_substitution_rule';
const LEGACY_FLAG_TEXT_PREFIX = 'has substitution rule';

export const ATTRIBUTE_DEFINITIONS = {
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
  "value": {
    "kind": "numeric_or_ratio",
    "kindLabel": "Numeric (float / ratio string)",
    "description": "Exact single numerical value associated with a dosage, quantity, threshold, meteorological reading (rainfall, humidity, temperature, wind, cloud cover), or monetary amount (soil measurements live on Measurement > Quantity / Other_Quantity linked via relation).",
    "format": "Exact numeric value (e.g., 55, 1.5, 0.5, 20000) or ratio string (e.g., 13:0:45, 2:2:250)",
    "placeholder": "e.g. 55, 1.5, or 13:0:45",
    "examples": [
      "[55 / 1.5 / 60] \"apply 55 kg DAP... Stomp 30 EC (Pendimethalin) @ 1.5 litre... Awkira/Momiji 85 WG (Pyroxasulfone) @ 60 g\" (PUN-0001)",
      "[0.5 / 20000] \"0.5% manganese sulphate\" (PUN-0004); \"20,000 eggs of Corcyra\" (PUN-0244)",
      "[ratio string] \"potassium nitrate (13:0:45)\" (PUN-0092); \"Bordeaux Mixture (2:2:250)\" (PUN-0249)"
    ]
  },
  "min": {
    "kind": "number",
    "kindLabel": "Numeric (float)",
    "description": "Lower bound of a numerical range for dosages, spacing, depth, spray volume, percentages, meteorological readings, or monetary amounts (time durations and ages stay on Time (TIME)).",
    "format": "Numeric lower bound (e.g., 10 in 10-15 cm, 25 in 25-50 kg)",
    "placeholder": "e.g. 10 or 25.5",
    "examples": [
      "[10 / 20 / 25] \"plant to plant distance of 10-15 cm\" (PUN-0246); \"20-25 cm deep trenches\" (PUN-0072); \"add 25-50 kg urea\" (PUN-0075)",
      "[80 / 85] \"in 80-100 litres of water\" (PUN-0223); \"leads to 85-90% defoliation\" (PUN-0159)"
    ]
  },
  "max": {
    "kind": "number",
    "kindLabel": "Numeric (float)",
    "description": "Upper bound of a numerical range for dosages, spacing, depth, spray volume, percentages, meteorological readings, or monetary amounts (time durations and ages stay on Time (TIME)).",
    "format": "Numeric upper bound (e.g., 15 in 10-15 cm, 50 in 25-50 kg)",
    "placeholder": "e.g. 15 or 50",
    "examples": [
      "[15 / 25 / 50] \"distance of 10-15 cm\" (PUN-0246); \"20-25 cm deep trenches\" (PUN-0072); \"25-50 kg urea\" (PUN-0075)",
      "[100 / 90] \"in 80-100 litres of water\" (PUN-0223); \"85-90% defoliation\" (PUN-0159)"
    ]
  },
  "unit": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Non-temporal unit of measurement for weight, volume, length, concentration, temperature (°C/°F), wind speed/direction, cloud cover (octa), counts, or currency (time units belong on Time (TIME); object nouns stay as Agricultural machinery (AGEQ) / Management Action (AGTE)).",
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
      "feet",
      "%",
      "ppm",
      "°C",
      "°F",
      "km/h",
      "m/s",
      "knots",
      "°",
      "octa",
      "count",
      "ratio",
      "shade",
      "INR"
    ],
    "examples": [
      "[weight / vol] \"55 kg DAP\" (PUN-0001); \"60 g\" / \"1.5 litre\" (PUN-0001); \"10 mg\" / \"10 ppm\" (PUN-0073); \"6 tonnes of FYM\" (PUN-0047); \"1.5 quintal\" (PUN-0139)",
      "[dimension] \"10x15 cm\" / \"5 x 0.75 cm size\" (PUN-0021); \"15 cm row spacing\" (PUN-0243)",
      "[count / shade] \"16 PAU fruit fly traps\" [count] (PUN-0316); \"4 sprays\" [count] (PUN-0064); \"shade no 4\" [shade] (PUN-0118)",
      "[weather units] \"°C\" / \"°F\" (Temp); \"km/h\" / \"m/s\" / \"knots\" (WindSpeed); \"°\" (WindDirection); \"octa\" (CloudCover)"
    ],
    "valuesByTarget": {
      "Weather::Meteorological parameters > Rainfall": [
        "mm",
        "cm"
      ],
      "Weather::Meteorological parameters > Humidity": [
        "%"
      ],
      "Weather::Meteorological parameters > Temp": [
        "°C",
        "°F"
      ],
      "Weather::Meteorological parameters > WindSpeed": [
        "km/h",
        "m/s",
        "knots"
      ],
      "Weather::Meteorological parameters > WindDirection": [
        "°"
      ],
      "Weather::Meteorological parameters > CloudCover": [
        "octa",
        "%"
      ],
      "Money": [
        "INR"
      ],
      "Measurement": [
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
        "feet",
        "%",
        "ppm",
        "°C",
        "°F",
        "km/h",
        "m/s",
        "knots",
        "°",
        "octa",
        "count",
        "ratio",
        "shade",
        "INR"
      ]
    }
  },
  "per_unit": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Compound dosage denominator when tagging a single rate span such as '55 kg/acre', '25-50 kg/tree', '15 g/kg seed', '25 g ... per kg soil', or '3g/litre of water' (standalone land area stays on Field_Area; time intervals belong on Time (TIME)).",
    "values": [
      "acre",
      "tree",
      "plant",
      "kg_seed",
      "kg_soil",
      "litre_water"
    ],
    "examples": [
      "[acre / tree] \"55 kg DAP/acre\" (PUN-0001); \"Apply FYM @ 25-50 kg/tree\" (PUN-0262); \"sodium hypochlorite 5% @50ml per tree\" (PUN-0249)",
      "[kg_seed] \"Pseudomonas fluorescence @ 15 g/kg seed\" (PUN-0030)",
      "[kg_soil] \"25 g of Delfin WG... per kg soil\" (PUN-0285)",
      "[litre_water] \"Copper oxychloride 50 WP (3g/litre of water)\" (PUN-0249); \"Ethrel 39% (Ethephon 39%) @ 5.0 ml per litre of water\" (PUN-0159); \"cobalt chloride 10 mg/litre of water\" (PUN-0174)"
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
  "resistance_trait": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Disease, pest, or abiotic stress resistance/tolerance trait explicitly stated for a cultivar.",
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
    ],
    "examples": [
      "[disease_resistant] \"To manage gram blight, grow resistant varieties PBG 7 and PBG 5\" (PUN-0030, PUN-0035, PUN-0038)",
      "[note] Sparse in current 323 recs (3 hits); remaining tolerance traits retained for future multi-state advisories."
    ]
  },
  "formulation_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Agrochemical formulation code or physical form stated on the product (not covered by Pesticide or Fertilizer subtypes; talc carrier stays on carrier_medium; chemical mixing stays in Relations).",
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
      "L",
      "granules",
      "encapsulated",
      "ester",
      "solution",
      "paint"
    ],
    "examples": [
      "[EC / WG / SE / WDG] \"Stomp 30 EC... Awkira/Momiji 85 WG... platform 385 SE\" (PUN-0001); \"Atlantis 3.6 WDG\" (PUN-0012)",
      "[SC / SG / DF / DC / SL] \"Amistar Top 325 SC... Kocide 46 DF\" (PUN-0071); \"Sefina 50 DC... Osheen 20 SG\" (PUN-0322); \"Confidor 200 SL\" (PUN-0305)",
      "[G / L / paint / solution] \"encapsulated 3G\" (PUN-0244); \"Dipel 8 L\" (PUN-0285); \"Bordeaux paint\" (PUN-0249); \"0.5% manganese sulphate solution\" (PUN-0004)"
    ]
  },
  "pesticide_origin": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Origin/class of a pesticide when explicitly distinguished (Pesticide entity subtypes are target-based—Insecticide, Fungicide, etc.—and do not distinguish bio/botanical vs synthetic chemicals).",
    "values": [
      "synthetic",
      "biopesticide",
      "botanical"
    ],
    "examples": [
      "[synthetic] \"Do not use synthetic pyrethroids on cotton for the control of bollworm complex\" (PUN-0092, PUN-0117)",
      "[biopesticide] \"Delfin WG ( Bacillus thuringiensis subsp.kurstaki*) or 25 ml of Dipel 8 L... biopesticide\" (PUN-0285)",
      "[botanical / biopesticide] \"80 mL neem based bio pesticide, Ecotin (azadirachtin 5%)\" (PUN-0155)"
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
  "carrier_medium": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Non-entity carrier substance mixed with a pesticide, foliar fertilizer, biocontrol agent, or pest-destruction method (soil is excluded because Soil types (SOIL) is an active entity; water is included because no Water entity exists, while spray volume stays on Measurement > Quantity).",
    "values": [
      "water",
      "dry_sand",
      "moist_sand",
      "talc",
      "kerosenized_water"
    ],
    "examples": [
      "[water] \"by using 200 litres of water per acre\" (PUN-0001); \"1/2 kg manganese sulphate in 100 litres of water per acre\" (PUN-0004)",
      "[dry_sand / moist_sand] \"mixed... with 10 kg dry sand\" (PUN-0184); \"mixed with 20 kg of moist sand\" (PUN-0256)",
      "[talc / kerosenized_water] \"Talc based formulation of Pseudomonas\" (PUN-0030); \"putting them into kerosenized water\" (PUN-0223)"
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
  },
  "life_stage": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Developmental stage of an insect pest or biocontrol organism (not covered by InsectPest or Other organisms subtypes).",
    "values": [
      "egg",
      "larva",
      "caterpillar",
      "nymph",
      "pupa",
      "adult"
    ],
    "examples": [
      "[egg] \"Tricho-cards having 20,000 eggs of Corcyra cephalonica\" (PUN-0244, 6 recs)",
      "[larva / caterpillar] \"The larvae of these insects bore into the stem\" (PUN-0155, 8 recs); \"Hairy caterpillar in Mash... grown-up caterpillars\" (PUN-0223)"
    ]
  },
  "behavior_resistance": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Pest feeding behavior, spatial infestation pattern, or insecticide resistance/resurgence trait.",
    "values": [
      "gregarious",
      "insecticide_resistance",
      "pest_resurgence",
      "patchy_infestation"
    ],
    "examples": [
      "[gregarious / patchy] \"When young, they feed gregariously... in scattered spots\" (PUN-0223); \"in case of fall armyworm in patches\" (PUN-0285)",
      "[resistance / resurgence] \"faster development of resistance and resurgence of pests\" (PUN-0117, 3 recs)"
    ]
  },
  "weed_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Botanical or agronomic category of weed (Weed is a flat entity with no Level-1 subtypes in Final Entity Table).",
    "values": [
      "grassy",
      "broadleaf",
      "hardy_broadleaf",
      "sedge",
      "parasitic_contaminant"
    ],
    "examples": [
      "[grassy / broadleaf] \"To control both grassy and broadleaf weeds apply Atlantis 3.6 WDG\" (PUN-0012)",
      "[hardy_broadleaf] \"control of Kandia wali Palak (Jangli Palak) and other hardy broadleaf weeds\" (PUN-0103)",
      "[parasitic_contaminant] \"Berseem seed should be free from Kashni seed\" (PUN-0047)"
    ]
  },
  "functional_role": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Ecological or agricultural role of beneficial organisms (Other organisms is a flat entity with no Level-1 subtypes).",
    "values": [
      "biocontrol_parasitoid",
      "biocontrol_host",
      "biocontrol_antagonist",
      "bio_inoculant"
    ],
    "examples": [
      "[parasitoid / host] \"eggs of Corcyra cephalonica [host] parasitized... by Trichogramma chilonis [parasitoid]\" (PUN-0244)",
      "[antagonist / bio_inoculant] \"Pseudomonas fluorescence... for control of wilt\" (PUN-0030); \"Inoculate the seed with Rhizobium culture\" (PUN-0023)"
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
  "nutrient_element": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Specific nutrient element represented by SoilNutrientElements or implicated in a nutrient-deficient soil or crop physiological deficiency disorder (NOT used on Fertilizer, which already has Nitrogen, Phosphorus, Potassium, Compound, and Micronutrient subtypes).",
    "values": [
      "nitrogen",
      "phosphorus",
      "potassium",
      "sulphur",
      "iron",
      "manganese",
      "zinc"
    ],
    "examples": [
      "[potassium / sulphur] \"In potassium deficient soils, apply 20 kg muriate of potash/acre\" (PUN-0020); \"particularly in sulphur deficient soils\" (PUN-0065)",
      "[iron / manganese] \"Iron deficiency may be observed both in the ratoan and plant crop\" (PUN-0063); \"the deficiency of manganese may appear in berseem crop\" (PUN-0004)"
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
  "trigger_condition": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Underlying condition or decision driver that prompts an advised agronomic management action.",
    "values": [
      "weather_based",
      "crop_stage_based",
      "threshold_etl_based",
      "soil_condition_based",
      "calendar_based"
    ],
    "examples": [
      "[weather / calendar_based] \"Save the crop from frost by applying irrigation\" [weather] (PUN-0002); \"For wheat sown after 15th December\" [calendar] (PUN-0001)",
      "[stage / etl / soil_based] \"at the boot stage of the crop\" [stage] (PUN-0071); \"showing more than 5% dead hearts (ETL)\" [ETL] (PUN-0155); \"In potassium deficient soils\" [soil] (PUN-0020)"
    ]
  },
  "application_method": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Physical delivery technique used to apply a pesticide, fertilizer, or soil nutrient to crop, seed/planting material, soil, or tree trunk.",
    "values": [
      "spray",
      "foliar_spray",
      "broadcast",
      "drill",
      "drench",
      "soil_application",
      "seed_treatment",
      "inoculate_seed",
      "paint",
      "mix_with_sand",
      "whorl_application",
      "earth_up",
      "preparatory_tillage"
    ],
    "examples": [
      "[spray / broadcast / drill] \"Broadcast 45 kg urea\" (PUN-0001); \"drill 13 kg urea and 50 kg single superphosphate\" (PUN-0023); \"Spray 1 % ferrous sulphate solution\" (PUN-0063)",
      "[drench / paint / whorl / sand] \"Drench the soil with Ridomil Gold\" + \"Paint the tree trunk with Bordeaux paint\" (PUN-0249); \"whorl application of insecticide mixture\" (PUN-0285); \"mixed with 20 kg of moist sand\" (PUN-0256)",
      "[seed_treatment / inoculate / tillage] \"Treat the seed of pea\" (PUN-0030); \"Inoculate the berseem seed with Rhizobium\" (PUN-0047); \"with the preparatory tillage\" (PUN-0020)"
    ]
  },
  "use_restriction": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Safety prohibition or crop, cultivar, soil, seasonal, or drift contraindication restricting where or when a pesticide may be applied (e.g., not on named variety, not on light soils, no sorghum/maize after sulfosulfuron, seasonal pyrethroid cut-off, 2,4-D drift near cotton).",
    "values": [
      "variety_restriction",
      "light_soil_restriction",
      "succeeding_crop_restriction",
      "seasonal_cutoff",
      "drift_hazard"
    ],
    "examples": [
      "[variety / soil / succeeding_crop] \"Do not apply Accord Plus, Shagun 21-11 and ACM-9 on Unnat PBW 550... Avoid on light textured soils. Do not sow sorghum and maize during Kharif season where Sulfosulfuron has been used\" (PUN-0012)",
      "[seasonal_cutoff / drift_hazard] \"Do not use synthetic pyrethroids on cotton... after mid-September\" (PUN-0092); \"avoid the application of this herbicide [2,4-D ester] in maize, if cotton is grown in the adjoining fields\" (PUN-0117)"
    ]
  },
  "concentration": {
    "kind": "numeric_percent",
    "kindLabel": "Numeric (float / %)",
    "description": "Active ingredient strength or percentage embedded inside a commercial pesticide formulation name (distinct from standalone spray-solution concentrations on Measurement > Quantity via measurement_type=concentration).",
    "format": "Numeric strength / active ingredient concentration embedded in a pesticide product name (e.g., 18.5, 480, 325, 85, 75, 50, 46, 30, 25, 20, 15, 3.6, 0.4, 0.3)",
    "placeholder": "e.g. 18.5 or 39%",
    "examples": [
      "[18.5 / 480 / 325 / 46] \"Coragen 18.5 SC\", \"Fame 480 SC\" (PUN-0155); \"Amistar Top 325 SC\", \"Kocide 46 DF\" (PUN-0071)",
      "[30 / 85 / 3.6 / 0.4 / 0.3] \"Stomp 30 EC\", \"Awkira 85 WG\" (PUN-0001); \"Atlantis 3.6 WDG\" (PUN-0012); \"Ferterra 0.4 GR\" (PUN-0244); \"Fipronil 0.3 G\" (PUN-0184)"
    ]
  },
  "substitution_rule": {
    "kind": "flag_text",
    "kindLabel": "Flag + Free text",
    "description": "Captures conditional fertilizer swap rules where substituting one nutrient source alters the dose of another (e.g., SSP replacing DAP requires compensating urea; FYM reducing SSP dose).",
    "flagOptions": [
      "none",
      "has_substitution_rule"
    ],
    "format": "Flag (has_substitution_rule / none) + free text describing the substitute nutrient source and compensating dose",
    "placeholder": "e.g. SSP for DAP + 20 kg urea per acre",
    "examples": [
      "[SSP for DAP + urea] \"if single superphosphate is used then apply 20 kg urea per acre\" (PUN-0001)",
      "[FYM reduces SSP] \"If 6 tonnes of FYM has been applied then 125 kg superphosphate/acre will be sufficient [instead of 185 kg]\" (PUN-0047)"
    ]
  },
  "reference_event": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Agronomic anchor event relative to which a time offset, schedule window, or operational deadline is specified (pairs with time_role=relative_offset on Time (TIME)).",
    "values": [
      "before_sowing",
      "at_sowing",
      "after_sowing",
      "before_harvesting",
      "after_harvesting",
      "after_cutting",
      "before_irrigation",
      "with_irrigation",
      "after_irrigation",
      "after_spraying"
    ],
    "examples": [
      "[at / before / after sowing] \"at sowing\" (PUN-0001); \"before sowing\" (PUN-0023); \"within 2 days of sowing\" (PUN-0001); \"30-35 days after sowing\" (PUN-0012)",
      "[harvesting / cutting / spraying] \"two weeks before harvesting\" (PUN-0044); \"Soon after the harvesting\" (PUN-0002); \"two weeks after the cutting\" (PUN-0036); \"within 24 hours after spray\" (PUN-0117)",
      "[irrigation] \"each with first and second irrigation\" (PUN-0001); \"after first irrigation\" (PUN-0012)"
    ]
  },
  "season": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Official Indian cropping season associated with a crop cycle or seasonal time mention—Kharif (June–October), Rabi (October–March), or Zaid (March–June) (pairs with time_role=season on Time (TIME) > Season).",
    "values": [
      "kharif",
      "rabi",
      "zaid"
    ],
    "examples": [
      "[kharif] \"Do not sow sorghum and maize during Kharif season where Sulfosulfuron has been used\" (PUN-0012)",
      "[rabi] \"timely sowing of next rabi season crop\" (PUN-0044)",
      "[zaid] Zaid Season (March–June, summer season between Rabi and Kharif)"
    ]
  },
  "establishment_method": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Method by which a crop stand or planting material is planted or established in the field.",
    "values": [
      "direct_sowing",
      "transplanting",
      "broadcast",
      "trench_planting",
      "happy_seeder_super_seeder"
    ],
    "examples": [
      "[transplanting / direct_sowing] \"Under late sowing, transplanting of gobhi sarson is more profitable than direct sowing\" (PUN-0029)",
      "[trench / happy_seeder / broadcast] \"paired row trench planting method\" (PUN-0045); \"paddy straw managed with happy seeder & super seeder\" (PUN-0001); \"broadcast 1 kg seed of toria\" (PUN-0065)"
    ]
  },
  "recommended_area": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Geographic recommendation zone or explicit exclusion zone stated for a cultivar or crop in advisories.",
    "values": [
      "entire_state",
      "all_districts",
      "south_western_punjab",
      "sub_mountainous_districts",
      "except_sub_mountainous_districts"
    ],
    "examples": [
      "[entire_state / except_sub_mtn / sw_punjab] \"DBW 222 can also sow in the entire state except sub mountainous districts and PBW 803 is recommended for sowing in south western Punjab\" (PUN-0020)",
      "[sub_mountainous / all_districts] \"Sow variety PBG 5 in the sub-mountainous districts of Punjab and varieties PBG 10 and PBG-7 in all the districts\" (PUN-0023)"
    ]
  },
  "causal_agent_class": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Taxonomic or etiological class of a crop pathogen, abiotic/physiological disorder, or arthropod pest governing choice of control agent (aligns with Disease Level-1 subtypes FungalDisease–OtherDisease and InsectPest Level-1 subtypes InsectaPest–OtherPest).",
    "values": [
      "fungal",
      "bacterial",
      "viral",
      "nematode",
      "physiological_abiotic",
      "insecta",
      "arachnida",
      "other"
    ],
    "examples": [
      "[fungal / bacterial / physiological] \"Sclerotinia stem rot\" (PUN-0014); \"bacterial leaf blight\" (PUN-0118); \"Citrus canker\" (PUN-0262); \"parawilt disorder\" (PUN-0073)",
      "[insecta / viral] \"Rice stem borers\" (PUN-0155); \"fall armyworm\" (PUN-0285); \"Tungro Virus\" [viral]"
    ]
  },
  "hazard_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Physical category of an extreme crop-damaging meteorological or hydrological hazard (complements weather_state for routine weather and covers severe hazards on Natural_Disaster and WeatherWarning).",
    "values": [
      "frost",
      "thunderstorm",
      "gusty_winds",
      "heavy_rain",
      "hail",
      "cold_wave",
      "heat_wave",
      "dense_fog",
      "dry_spell",
      "wet_spell",
      "lightning",
      "flood",
      "drought"
    ],
    "examples": [
      "[frost / thunderstorm / gusty_winds] \"Save the crop from frost by applying irrigation\" (PUN-0002); \"possible rainfall/thunderstorm/gusty winds during 5-7 October\" (PUN-0044)",
      "[heavy_rain / flood] \"After heavy rains, the excess water should be drained\" (PUN-0075); \"If sugarcane fields get flooded with water\" (PUN-0063)",
      "[dry_spell / wet_spell / heat_cold_wave] Multi-day dry spell, wet spell, heat wave, and cold wave hazards in crop advisories"
    ]
  },
  "favourability": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Evaluative assessment of whether prevailing or forecast weather helps or hinders a farm operation (e.g., picking, harvesting) or triggers a pest/disease outbreak (e.g., false smut, leaf roller).",
    "values": [
      "favourable",
      "unfavourable",
      "ideal"
    ],
    "examples": [
      "[favourable] \"Prevailing weather is favourable for false smut\" (PUN-0071); \"Due to favorable weather, monitor the infestation of rice leaf roller\" (PUN-0184)",
      "[ideal] \"Weather would remain ideal for picking of mature crops during the period\" (PUN-0051)",
      "[unfavourable] Weather conditions adverse to crop stage development or field operations"
    ]
  },
  "admin_level": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Administrative or agro-climatic granularity of a geographic mention scoping where an advisory applies.",
    "values": [
      "state",
      "district",
      "region_zone",
      "sub_region",
      "panchayat"
    ],
    "examples": [
      "[state / district] \"in entire state\" / \"Punjab\" (PUN-0020); \"Punjab Agricultural University, Ludhiana\" (PUN-0128)",
      "[region / sub_region / panchayat] \"South-Western Punjab\", \"sub-mountainous districts\" (PUN-0020); \"humid areas\" (PUN-0023); Panchayat-level advisories"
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
    "crop_subtype",
    "water_regime",
    "sowing_window",
    "planting_cycle",
    "maturity_group",
    "season",
    "establishment_method",
    "recommended_area"
  ],
  "CropGrowthStage": [],
  "Cultivar (CUL)": [
    "crop_subtype",
    "water_regime",
    "sowing_window",
    "maturity_group",
    "resistance_trait",
    "recommended_area"
  ],
  "Disease": [
    "severity",
    "certainty",
    "causal_agent_class"
  ],
  "Fertilizer": [
    "formulation_type",
    "application_sequence",
    "carrier_medium",
    "application_method",
    "substitution_rule"
  ],
  "Field_Area": [
    "water_regime",
    "moisture_state"
  ],
  "InsectPest": [
    "severity",
    "certainty",
    "life_stage",
    "behavior_resistance",
    "causal_agent_class"
  ],
  "Location (LOC)": [
    "weather_state",
    "admin_level"
  ],
  "Management Action": [
    "intensity",
    "application_sequence",
    "carrier_medium",
    "modality",
    "trigger_condition",
    "application_method",
    "establishment_method"
  ],
  "Measurement": [
    "value",
    "min",
    "max",
    "unit",
    "per_unit",
    "measurement_type"
  ],
  "Money": [
    "value",
    "min",
    "max",
    "unit"
  ],
  "Natural_Disaster": [
    "intensity",
    "severity",
    "certainty",
    "hazard_type"
  ],
  "Organization (ORG)": [],
  "Other organisms (OTHER)": [
    "carrier_medium",
    "life_stage",
    "functional_role"
  ],
  "Part": [
    "severity"
  ],
  "Person": [],
  "Pesticide": [
    "formulation_type",
    "pesticide_origin",
    "application_timing",
    "application_sequence",
    "carrier_medium",
    "application_method",
    "use_restriction",
    "concentration"
  ],
  "Products (PRO)": [
    "moisture_state"
  ],
  "SeedOrPlantingMaterial": [
    "severity",
    "crop_subtype",
    "sowing_window",
    "moisture_state",
    "establishment_method"
  ],
  "Soil types (SOIL)": [
    "soil_property",
    "nutrient_element",
    "moisture_state"
  ],
  "SoilNutrientElements": [
    "application_sequence",
    "nutrient_element",
    "application_method"
  ],
  "Symptom": [
    "severity",
    "certainty"
  ],
  "Time (TIME)": [
    "time_role",
    "reference_event",
    "season"
  ],
  "Water bodies (WATBO)": [
    "moisture_state"
  ],
  "Weather": [
    "intensity",
    "certainty",
    "value",
    "min",
    "max",
    "unit",
    "weather_state",
    "favourability"
  ],
  "WeatherWarning": [
    "severity",
    "certainty",
    "hazard_type"
  ],
  "Weed": [
    "severity",
    "weed_type"
  ]
};

export const SUBTYPE_ALLOWED_ATTRIBUTES = {
  "Weather::WeatherCondition": [
    "intensity",
    "certainty",
    "weather_state",
    "favourability"
  ],
  "Weather::Meteorological parameters > Rainfall": [
    "intensity",
    "certainty",
    "value",
    "min",
    "max",
    "unit"
  ],
  "Weather::Meteorological parameters > Humidity": [
    "intensity",
    "certainty",
    "value",
    "min",
    "max",
    "unit",
    "weather_state"
  ],
  "Weather::Meteorological parameters > Temp": [
    "value",
    "min",
    "max",
    "unit"
  ],
  "Weather::Meteorological parameters > WindSpeed": [
    "intensity",
    "value",
    "min",
    "max",
    "unit"
  ],
  "Weather::Meteorological parameters > WindDirection": [
    "value",
    "min",
    "max",
    "unit"
  ],
  "Weather::Meteorological parameters > CloudCover": [
    "value",
    "min",
    "max",
    "unit"
  ],
  "Disease::OtherDisease": [
    "severity",
    "certainty",
    "nutrient_element",
    "causal_agent_class"
  ],
  "Time (TIME)::Season": [
    "time_role",
    "season"
  ]
};

/**
 * Returns the ordered list of allowed attribute keys for a given entity type
 * and optional subcategory (including Level-2 paths like
 * "Meteorological parameters > Rainfall" and subtype-specific attributes like
 * Disease > OtherDisease -> nutrient_element).
 */
export function getAllowedAttributes(entityType, subtype) {
  if (!entityType) return [];
  if (subtype) {
    const key = `${entityType}::${subtype}`;
    if (SUBTYPE_ALLOWED_ATTRIBUTES[key]) {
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
 * active entity type and subtype when the attribute defines per-target values
 * (e.g., unit scoped for Weather parameters, Money, and Measurement).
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
