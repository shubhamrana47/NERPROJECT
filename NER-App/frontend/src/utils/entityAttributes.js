/**
 * Entity attribute schema synced verbatim with Attributes table.docx (33 attributes).
 * Attributes are optional key-value metadata attached to tagged entity spans.
 * - 30 attributes use closed fixed dropdown option lists (kind: "enum").
 * - 3 quantitative attributes use validated numeric / ratio inputs:
 *     - value: Numeric (float / ratio string)
 *     - min, max: Numeric (float)
 * Each attribute carries its description (Meaning) and advisory examples for hover tooltips.
 */

const NUMERIC_PATTERN = /^-?\d+(?:\.\d+)?$/;
const RATIO_PATTERN = /^\d+(?:\.\d+)?(?::\d+(?:\.\d+)?)+$/;

export const ATTRIBUTE_DEFINITIONS = {
  "polarity": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Stance, Direction & Certainty",
    "description": "Indicates whether the entity/action mention is framed positively (recommended/beneficial), negatively (avoided/prohibited/excepted, e.g., except sub-mountainous districts), conditionally (only if/when), or as ineffective (e.g., chemical spray not helpful).",
    "values": [
      "positive",
      "negative",
      "conditional",
      "ineffective"
    ],
    "examples": [
      "[negative] \"Avoid irrigation in sarson /raya\" (PUN-0014); \"Do not apply Accord Plus... on Unnat PBW 550\" (PUN-0012); \"except sub mountainous districts\" (PUN-0020)",
      "[ineffective] \"Spray with any chemical will not be helpful to control this disease\" (PUN-0118)",
      "[conditional] \"apply gypsum @ 80 kg per acre particularly in sulphur deficient soils\" (PUN-0065)"
    ]
  },
  "direction": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Stance, Direction & Certainty",
    "description": "Indicates directional trend or change on the entity (e.g., delay maturity/threshing, hasten boll opening, reduce head rice recovery/market price, maintain optimum grain moisture, increase disease).",
    "values": [
      "increase",
      "decrease",
      "delay",
      "hasten",
      "maintain"
    ],
    "examples": [
      "[delay] \"otherwise the maturity of the crop will be delayed\" (PUN-0286); \"The delayed threshing\" (PUN-0198)",
      "[hasten] \"To hasten boll opening last irrigation may be given\" (PUN-0092)",
      "[decrease] \"reduced head rice recovery and ultimately reduces the market price\" (PUN-0198)",
      "[maintain / increase] \"maintain the optimum grain moisture\" (PUN-0190); \"Addition of nitrogen will further increase the disease\" (PUN-0118)"
    ]
  },
  "intensity": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Intensity & Severity",
    "description": "Describes physical strength, level, or depth of a weather/hydrological event, environment state, or agronomic practice (e.g., light irrigation, deep hoeing, heavy rains, high humidity).",
    "values": [
      "light",
      "moderate",
      "heavy",
      "very_heavy",
      "deep",
      "high",
      "low"
    ],
    "examples": [
      "[light] \"Apply light irrigation at regular interval\" (PUN-0016); \"if frost occurs, apply light irrigation\" (PUN-0135)",
      "[deep] \"Avoid deep hoeing to prevent injuries to the trunk bark\" (PUN-0249); \"20-25 cm deep trenches\" (PUN-0072)",
      "[heavy / high] \"After heavy rains, the excess water should be drained\" (PUN-0075); \"If high humidity and cloudy weather persists\" (PUN-0123)"
    ]
  },
  "severity": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Intensity & Severity",
    "description": "Describes seriousness of crop damage, pest/weed infestation, disease, symptom, or meteorological/hydrological hazard (IMD color alerts omitted to avoid confusion with color symptoms like yellow stripes or red rot).",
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
    "aspect": "Stance, Direction & Certainty",
    "description": "Indicates epistemic certainty or forecast likelihood of an event, weather condition, or pest/disease occurrence (replaces redundant probability attribute).",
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
      "[likely / observed] \"where sowing is likely to be delayed\" (PUN-0129); \"Iron deficiency is observed\" (PUN-0173)"
    ]
  },
  "value": {
    "kind": "numeric_or_ratio",
    "kindLabel": "Numeric (float / ratio string)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Exact single numerical value associated with a dosage, quantity, threshold, temperature, environment reading, or monetary amount.",
    "format": "Exact numeric value (e.g., 55, 1.5, 0.5, 20000) or ratio string (e.g., 13:0:45, 2:2:250)",
    "placeholder": "e.g. 55 or 13:0:45",
    "examples": [
      "[55 / 1.5 / 60] \"apply 55 kg DAP... Stomp 30 EC (Pendimethalin) @ 1.5 litre... Awkira/Momiji 85 WG (Pyroxasulfone) @ 60 g\" (PUN-0001)",
      "[0.5 / 20000] \"0.5% manganese sulphate\" (PUN-0004); \"20,000 eggs of Corcyra\" (PUN-0244)",
      "[ratio string] \"potassium nitrate (13:0:45)\" (PUN-0092); \"Bordeaux Mixture (2:2:250)\" (PUN-0249)"
    ]
  },
  "min": {
    "kind": "number",
    "kindLabel": "Numeric (float)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Lower bound of a numerical range for dosages, spacing, durations, temperatures, or readings.",
    "format": "Numeric lower bound (e.g., 10 in 10-15 cm, 25 in 25-50 kg)",
    "placeholder": "e.g. 10",
    "examples": [
      "[10 / 25 / 30] \"plant to plant distance of 10-15 cm\" (PUN-0246); \"add 25-50 kg urea\" (PUN-0075); \"after 30-35 days of sowing\" (PUN-0012)",
      "[4 / 85] \"tree of 4-6 years old\" (PUN-0262); \"leads to 85-90% defoliation\" (PUN-0159)"
    ]
  },
  "max": {
    "kind": "number",
    "kindLabel": "Numeric (float)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Upper bound of a numerical range for dosages, spacing, durations, temperatures, or readings.",
    "format": "Numeric upper bound (e.g., 15 in 10-15 cm, 50 in 25-50 kg)",
    "placeholder": "e.g. 15",
    "examples": [
      "[15 / 50 / 35] \"distance of 10-15 cm\" (PUN-0246); \"25-50 kg urea\" (PUN-0075); \"after 30-35 days of sowing\" (PUN-0012)",
      "[6 / 90] \"tree of 4-6 years old\" (PUN-0262); \"85-90% defoliation\" (PUN-0159)"
    ]
  },
  "qualitative_level": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Non-numeric qualitative level or anomaly used when no exact number is stated (e.g., high humidity, below-normal rain, high pest population).",
    "values": [
      "zero",
      "trace",
      "low",
      "below_normal",
      "normal",
      "moderate",
      "above_normal",
      "high",
      "very_high",
      "extreme"
    ],
    "examples": [
      "[high] \"If the population is high, spray 500 mL of Ekalux 25 EC\" (PUN-0223); \"If high humidity... persists\" (PUN-0123)",
      "[moderate] \"In medium fertility soils\" (PUN-0001); \"moderate damage\" (PUN-0085)"
    ]
  },
  "operator": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Comparison or approximation operator qualifying a numeric quantity (e.g., > for 'exceeds 5% dead hearts', ~ for 'about half gram').",
    "values": [
      "=",
      ">",
      ">=",
      "<",
      "<=",
      "~"
    ],
    "examples": [
      "[>] \"showing more than 5% dead hearts (Economic Threshold Level, ETL)\" (PUN-0155); \"if the damage exceeds 5% level\" (PUN-0244)",
      "[<=] \"within 2 days of sowing\" (PUN-0001); \"within 24 hours of spraying\" (PUN-0111)",
      "[~] \"reduces wheat yield by about 1.5 quintal per acre\" (PUN-0139); \"about half gram\" (PUN-0285)"
    ]
  },
  "unit": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Standard unit of measurement (object nouns like traps/cards/sprays stay as AGEQ/AGTE entities; use 'count' here and link via relation).",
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
      "km/h",
      "hours",
      "days",
      "weeks",
      "months",
      "years",
      "count",
      "ratio",
      "shade",
      "INR"
    ],
    "examples": [
      "[weight / vol] \"55 kg DAP\" (PUN-0001); \"60 g\" / \"1.5 litre\" (PUN-0001); \"10 mg\" / \"10 ppm\" (PUN-0073); \"6 tonnes of FYM\" (PUN-0047); \"1.5 quintal\" (PUN-0139)",
      "[time / dim] \"within 24 hours\" (PUN-0111); \"4-6 years old\" (PUN-0262); \"10x15 cm\" (PUN-0021)",
      "[count / shade] \"16 PAU fruit fly traps\" [count] (PUN-0316); \"4 sprays\" [count] (PUN-0064); \"shade no 4\" [shade] (PUN-0118)"
    ]
  },
  "per_unit": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Denominator unit for rate-based measurements, dosages, ETL thresholds, or frequencies (avoid double-tagging 'per acre' as Field_Area when captured here).",
    "values": [
      "acre",
      "ha",
      "tree",
      "plant",
      "kg_seed",
      "kg_soil",
      "litre_water",
      "spot",
      "tiller",
      "leaf",
      "fruiting_body",
      "week"
    ],
    "examples": [
      "[acre / tree] \"55 kg DAP/acre\" (PUN-0001); \"@50ml per tree\" (PUN-0249); \"25-50 kg/tree\" (PUN-0262)",
      "[seed / soil / water] \"15 g/kg seed\" (PUN-0030); \"25 g of Delfin WG... per kg soil\" (PUN-0285); \"3g/litre of water\" (PUN-0249)",
      "[spot / leaf / week] \"40 spots per acre\" (PUN-0021); \"6 leaves out of 10\" (PUN-0118); \"twice a week\" (PUN-0075)"
    ]
  },
  "measurement_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Semantic category of a Quantity/Other_Quantity measurement (Quantity has no Level-1 entity subtypes, so this cleanly classifies what is being measured).",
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
      "repeat_interval",
      "time_window",
      "days_after_sowing",
      "etl_threshold",
      "damage_pct",
      "defoliation_pct",
      "yield_change",
      "lcc_shade",
      "age",
      "dimension"
    ],
    "examples": [
      "[dosage / carrier] \"@ 1.5 litre per acre\" [dosage] + \"200 litres of water\" [carrier_volume] (PUN-0001)",
      "[spacing / depth] \"row spacing of 45cm\" + \"plant to plant distance of 10-15 cm\" (PUN-0273); \"20-25 cm deep trenches\" (PUN-0072)",
      "[etl / lcc / age] \"more than 5% dead hearts (Economic Threshold Level, ETL)\" (PUN-0155); \"shade no 4\" (PUN-0118); \"30 days old seedlings\" (PUN-0029)"
    ]
  },
  "crop_group": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Crop & Cultivar Traits",
    "description": "Broad agronomic category NOT already defined inside Crop Level-1 subtypes (FieldCrop already covers cereals/grain/oilseed/cash crops; Vegetable & Fruit are separate subtypes).",
    "values": [
      "pulse",
      "fodder"
    ],
    "examples": [
      "[fodder] \"Sow fodder maize (J-1007 and J-1006) for fodder\" (PUN-0086); \"meet the fodder scarcity\" (PUN-0004)",
      "[pulse] Applies to gram/chickpea, lentil, arhar, moong, mash (PUN-0023, PUN-0030, PUN-0286)"
    ]
  },
  "crop_subtype": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Crop & Cultivar Traits",
    "description": "Genetic, varietal, or market subgroup not covered by Crop subtypes that changes fertilizer dose, seedling age, or pest ETL threshold.",
    "values": [
      "desi",
      "kabuli",
      "bt",
      "non_bt",
      "hybrid",
      "durum",
      "canola",
      "basmati"
    ],
    "examples": [
      "[desi / kabuli] \"50 kg single superphosphate per acre for desi gram but in case of Kabuli gram, drill... 100 kg single superphosphate/acre\" (PUN-0023)",
      "[non_bt / desi] \"in desi cotton... 25 % plants... In non-Bt cotton... damage exceeds 5%\" (PUN-0183)",
      "[hybrid / durum / canola] \"Gobhi Sarson hybrid Hyola PAC 401\" (PUN-0100); \"durum wheat WHD 943\" (PUN-0020); \"canola gobhi sarson\" (PUN-0029)"
    ]
  },
  "water_regime": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Crop & Cultivar Traits",
    "description": "Water supply regime under which a crop, cultivar, or field is cultivated (not captured by any entity subtype).",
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
    "aspect": "Crop & Cultivar Traits",
    "description": "Relative sowing/transplanting timing qualifier of a crop or cultivar (plain sowing/transplanting operations remain AGTE entities).",
    "values": [
      "early_sown",
      "timely_sown",
      "normal_sown",
      "optimum_sowing",
      "late_sown",
      "early_transplanted"
    ],
    "examples": [
      "[timely / late / normal] \"45 kg urea for timely sown crops\" & \"late sown irrigated conditions\" (PUN-0001); \"normal sown gram crop\" (PUN-0003)",
      "[early / optimum] \"early sown oats\" (PUN-0004); \"early transplanted crop\" (PUN-0118); \"optimum sowing time\" (PUN-0107)"
    ]
  },
  "planting_cycle": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Crop & Cultivar Traits",
    "description": "Crop cycle or rotation sequence position (e.g., sugarcane plant crop vs ratoon crop, succeeding rabi crop).",
    "values": [
      "plant_crop",
      "ratoon_crop",
      "succeeding_crop"
    ],
    "examples": [
      "[plant_crop / ratoon_crop] \"Iron deficiency is observed both in the ratoon and plant crop\" (PUN-0173); \"kept ratoon crop of sugarcane\" (PUN-0135)",
      "[succeeding_crop] \"timely sowing of succeeding crop in the same field\" (PUN-0190)"
    ]
  },
  "propagule_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Crop & Cultivar Traits",
    "description": "Planting material used to establish the crop (harvest residues like stubble stay under Agri_Waste entity).",
    "values": [
      "seed",
      "seedling",
      "cane_sett"
    ],
    "examples": [
      "[seed / seedling] \"Treat the seed of pea\" (PUN-0030); \"Use 30 days old seedlings for canola gobhi sarson\" (PUN-0029)",
      "[cane_sett] \"place the cane setts at the bottom of the trenches\" (PUN-0072)"
    ]
  },
  "physical_damage_loss": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Crop & Cultivar Traits",
    "description": "Non-pathological physical damage or harvest loss (pathological symptoms like wilting, withering, and stunting are tagged as Symptom entities instead).",
    "values": [
      "lodging",
      "shattering",
      "over_ripening",
      "shedding",
      "mechanical_injury",
      "denudation",
      "defoliation",
      "cane_breaking"
    ],
    "examples": [
      "[shattering / lodging] \"avoid losses owing to shattering\" (PUN-0014); \"trash-twist method to minimize lodging\" (PUN-0063)",
      "[shedding / over_ripening] \"lot of shedding of flowers and bolls\" (PUN-0092); \"Delayed harvesting may cause over-ripening\" (PUN-0198)",
      "[injury / denudation / defoliation] \"prevent injuries to the trunk bark\" (PUN-0249); \"totally denuded\" (PUN-0223); \"85-90% defoliation\" (PUN-0159)"
    ]
  },
  "purity_status": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Crop & Cultivar Traits",
    "description": "Genetic/varietal purity status of plants in a field (e.g., roguing off-type paddy plants).",
    "values": [
      "true_to_type",
      "off_type"
    ],
    "examples": [
      "[off_type] \"Rogue out the weeds and off type plants from the paddy\" (PUN-0081, 6 recs total)",
      "[note] Niche (6/323 recs; true_to_type has 0 hits)—keep only if roguing/seed-purity tracking matters."
    ]
  },
  "maturity_group": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Crop & Cultivar Traits",
    "description": "Duration or maturity class of a cultivar.",
    "values": [
      "short_duration",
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
    "aspect": "Crop & Cultivar Traits",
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
    "aspect": "Agrochemicals & Scheduling",
    "description": "Agrochemical formulation code or physical form stated on the product (not covered by Pesticide subtypes).",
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
      "paint",
      "mixture",
      "talc_formulation"
    ],
    "examples": [
      "[EC / WG / SE / WDG] \"Stomp 30 EC... Awkira/Momiji 85 WG... platform 385 SE\" (PUN-0001); \"Atlantis 3.6 WDG\" (PUN-0012)",
      "[SC / SG / DF / DC / SL] \"Amistar Top 325 SC... Kocide 46 DF\" (PUN-0071); \"Sefina 50 DC... Osheen 20 SG\" (PUN-0322); \"Confidor 200 SL\" (PUN-0305)",
      "[G / L / paint / ester / talc] \"encapsulated 3G\" (PUN-0244); \"Dipel 8 L\" (PUN-0285); \"Bordeaux paint\" (PUN-0249); \"2,4-D ester\" (PUN-0117); \"Talc based\" (PUN-0030)"
    ]
  },
  "application_timing": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Agrochemicals & Scheduling",
    "description": "Compact pre/at/post timing qualifier attached directly to a chemical or operation (full operations like preparatory tillage or cutting stay as separate AGTE entities linked via relations).",
    "values": [
      "pre_sowing",
      "at_sowing",
      "pre_emergence",
      "post_emergence",
      "before_irrigation",
      "after_irrigation",
      "pre_harvest",
      "post_harvest"
    ],
    "examples": [
      "[sowing / emergence] \"55 kg DAP... at sowing\" + \"pre-emergence herbicides\" (PUN-0001); \"pre-sowing irrigation\" (PUN-0020)",
      "[irrigation / harvest] \"before first irrigation\" (PUN-0256); \"After first irrigation\" (PUN-0012); \"Soon after the harvesting\" (PUN-0002)"
    ]
  },
  "mix_or_rotation_rule": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Agrochemicals & Scheduling",
    "description": "Specifies whether agrochemicals/inputs are co-formulated/mixed (+), alternatives (or), prohibited from tank-mixing, or must be rotated across chemical groups to prevent resistance.",
    "values": [
      "premix",
      "tank_mix",
      "alternative",
      "no_tank_mix",
      "rotate_mode_of_action"
    ],
    "examples": [
      "[premix / tank_mix] \"platform 385 SE (Pendimethalin + metribuzin)\" (PUN-0001); \"50g Streptocycline + 25 g Copper sulphate\" (PUN-0262)",
      "[no_tank_mix / rotate] \"Do not use mixture of insecticides\" + \"do not repeat the insecticide of same group in subsequent sprays\" (PUN-0117)",
      "[alternative] \"Use any one of herbicide... Stomp 30 EC... or Awkira/Momiji 85 WG... or use platform 385 SE\" (PUN-0001)"
    ]
  },
  "carrier_medium": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Agrochemicals & Scheduling",
    "description": "Specialized non-entity carrier medium mixed with a pesticide (water and soil are excluded here because they are already Natural Environment → Water / SoilType entities).",
    "values": [
      "dry_sand",
      "moist_sand",
      "talc",
      "kerosenized_water"
    ],
    "examples": [
      "[dry_sand / moist_sand] \"mixed... with 10 kg dry sand\" (PUN-0184); \"mixed with 20 kg of moist sand\" (PUN-0256)",
      "[talc / kerosenized_water] \"Talc based formulation of Pseudomonas\" (PUN-0030); \"putting them into kerosenized water\" (PUN-0223)"
    ]
  },
  "time_role": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Agrochemicals & Scheduling",
    "description": "Functional role of a Time mention (Time has no Level-1 entity subtypes, so this separates calendar dates, seasons, offsets, repeat intervals, and time of day).",
    "values": [
      "calendar_window",
      "season",
      "relative_offset",
      "repeat_interval",
      "time_of_day"
    ],
    "examples": [
      "[calendar / season] \"25 October to 10 November\" (PUN-0023); \"during Kharif season\" (PUN-0012); \"next rabi season\" (PUN-0044)",
      "[relative_offset] \"within 2 days of sowing\" (PUN-0001); \"after 30-35 days of sowing\" (PUN-0012); \"within 24 hours of spraying\" (PUN-0111)",
      "[repeat / time_of_day] \"at weekly interval\" (PUN-0004); \"at 10 days interval\" (PUN-0021); \"Avoid harvesting during night\" (PUN-0106)"
    ]
  },
  "life_stage": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Pests, Weeds & Biological Roles",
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
    "aspect": "Pests, Weeds & Biological Roles",
    "description": "Pest feeding behavior, spatial pattern, or resistance/resurgence phenomenon.",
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
    "aspect": "Pests, Weeds & Biological Roles",
    "description": "Botanical or agronomic category of weed (Weed has no Level-1 entity subtypes in Final Entity Table).",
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
    "aspect": "Pests, Weeds & Biological Roles",
    "description": "Ecological or agricultural role of beneficial organisms (Other organisms has no Level-1 entity subtypes).",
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
  "moisture_state": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Soil & Moisture State",
    "description": "Normalized 3-level water/moisture polarity (normalizes varied SoilMoisture/HYDPH expressions like water stress, optimum moisture, and standing water without repeating entity names).",
    "values": [
      "deficit",
      "optimum",
      "excess"
    ],
    "examples": [
      "[deficit] \"suffer from water stress during flowering\" (PUN-0092); \"fields should not be allowed to develop cracks\" (PUN-0062)",
      "[optimum] \"When the soil attains the optimum moisture condition, loosen it\" (PUN-0002)",
      "[excess] \"highly sensitive to standing water so drain out excessive water\" (PUN-0046); \"Avoid stagnation of water\" (PUN-0311)"
    ]
  }
};

export const ENTITY_ALLOWED_ATTRIBUTES = {
  "Crop": [
    "polarity",
    "crop_group",
    "crop_subtype",
    "water_regime",
    "sowing_window",
    "planting_cycle",
    "propagule_type",
    "physical_damage_loss",
    "purity_status"
  ],
  "Cultivar (CUL)": [
    "polarity",
    "crop_subtype",
    "water_regime",
    "sowing_window",
    "maturity_group",
    "resistance_trait"
  ],
  "Part (PART)": [
    "severity",
    "physical_damage_loss"
  ],
  "Period (PER)": [
    "direction"
  ],
  "Products (PRO)": [
    "direction"
  ],
  "Agri_Waste": [
    "polarity"
  ],
  "Pesticide": [
    "polarity",
    "formulation_type",
    "application_timing",
    "mix_or_rotation_rule",
    "carrier_medium"
  ],
  "Fertilizer": [
    "polarity",
    "direction",
    "application_timing",
    "mix_or_rotation_rule"
  ],
  "Agricultural technologies (AGTE)": [
    "polarity",
    "direction",
    "intensity",
    "application_timing"
  ],
  "Agricultural machinery (AGEQ)": [],
  "Agricultural infrastructure (AGFA)": [
    "moisture_state"
  ],
  "InsectPest": [
    "severity",
    "certainty",
    "life_stage",
    "behavior_resistance"
  ],
  "Disease": [
    "direction",
    "severity",
    "certainty"
  ],
  "Symptom": [
    "severity",
    "certainty"
  ],
  "Weed": [
    "polarity",
    "severity",
    "weed_type"
  ],
  "Other organisms (OTHER)": [
    "life_stage",
    "functional_role"
  ],
  "Meteorological Phenomenon": [
    "polarity",
    "direction",
    "intensity",
    "severity",
    "certainty",
    "value",
    "min",
    "max",
    "qualitative_level",
    "unit"
  ],
  "Temperature (TEMP)": [
    "direction",
    "value",
    "min",
    "max",
    "qualitative_level",
    "operator",
    "unit"
  ],
  "Hydrological phenomena (HYDPH)": [
    "polarity",
    "intensity",
    "severity",
    "certainty",
    "moisture_state"
  ],
  "Natural Environment": [
    "polarity",
    "direction",
    "intensity",
    "certainty",
    "value",
    "min",
    "max",
    "qualitative_level",
    "unit",
    "moisture_state"
  ],
  "Water bodies (WATBO)": [
    "moisture_state"
  ],
  "Quantity": [
    "direction",
    "value",
    "min",
    "max",
    "qualitative_level",
    "operator",
    "unit",
    "per_unit",
    "measurement_type"
  ],
  "Other_Quantity": [
    "direction",
    "value",
    "min",
    "max",
    "qualitative_level",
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
    "polarity",
    "time_role"
  ],
  "Organization (ORG)": [],
  "Person": [],
  "Money": [
    "direction",
    "value",
    "unit"
  ]
};

export function getAllowedAttributes(entityType, subtype) {
  if (!entityType) return [];
  const list = ENTITY_ALLOWED_ATTRIBUTES[entityType] || [];
  // Per Attributes table.docx Row 4, severity on Meteorological Phenomenon applies
  // specifically to Meteorological Disasters (and top-level untyped mentions).
  if (entityType === 'Meteorological Phenomenon' && subtype === 'Weather Conditions') {
    return list.filter((k) => k !== 'severity');
  }
  return list;
}

export function getAttributeDefinition(attrKey) {
  return ATTRIBUTE_DEFINITIONS[attrKey] || null;
}

export function getAttributeDescription(attrKey) {
  return ATTRIBUTE_DEFINITIONS[attrKey]?.description || '';
}

export function isValidAttributeValue(attrKey, val) {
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

  if (!Array.isArray(def.values)) return false;
  return def.values.includes(String(val));
}

export function parseAttributeValue(attrKey, val) {
  if (!isValidAttributeValue(attrKey, val)) return undefined;
  const def = ATTRIBUTE_DEFINITIONS[attrKey];
  if (def.kind === 'number') {
    return typeof val === 'number' ? val : Number(String(val).trim());
  }
  if (def.kind === 'numeric_or_ratio') {
    if (typeof val === 'number') return val;
    const s = String(val).trim();
    return NUMERIC_PATTERN.test(s) ? Number(s) : s;
  }
  return String(val);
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
 * Filters an existing attributes object against the allowed attributes of a new
 * entity type (and optional subtype). Preserves compatible attributes and reports
 * how many incompatible attributes were dropped.
 */
export function filterAttributesForEntity(entityType, attrs, subtype) {
  const cleaned = cleanAttributes(attrs);
  if (!cleaned) return { attributes: undefined, droppedCount: 0 };
  const allowed = new Set(getAllowedAttributes(entityType, subtype));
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
