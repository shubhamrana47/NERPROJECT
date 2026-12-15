/**
 * Entity attribute schema synced verbatim with Attributes table.docx (36 attributes,
 * strictly synced & deduplicated against active non-red entities in FINAL_ENTITY_TABLE (1).docx).
 * Attributes are optional key-value metadata attached to tagged entity spans.
 * - 33 attributes use closed fixed dropdown option lists (kind: "enum").
 * - 3 quantitative attributes use validated numeric / ratio inputs:
 *     - value: Numeric (float / ratio string)
 *     - min, max: Numeric (float)
 * Each attribute carries its description (Meaning) for hover tooltips.
 */

const NUMERIC_PATTERN = /^-?\d+(?:\.\d+)?$/;
const RATIO_PATTERN = /^\d+(?:\.\d+)?(?::\d+(?:\.\d+)?)+$/;

export const ATTRIBUTE_DEFINITIONS = {
  "polarity": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Stance, Direction & Certainty",
    "description": "Indicates whether the entity/action mention is framed positively (recommended/beneficial/favourable), negatively (avoided/prohibited/excepted, e.g., except sub-mountainous districts), conditionally (only if/when/need-based), or as ineffective (e.g., chemical spray not helpful).",
    "values": [
      "positive",
      "negative",
      "conditional",
      "ineffective"
    ],
    "examples": [
      "[negative] \"Avoid irrigation in sarson /raya\" (PUN-0014); \"Do not apply Accord Plus... on Unnat PBW 550\" (PUN-0012); \"Avoid the use of Shagun 21-11 and ACM-9 on light textured soils\" (PUN-0012)",
      "[ineffective] \"Spray with any chemical will not be helpful to control this disease\" (PUN-0118)",
      "[conditional / positive] \"apply gypsum @ 80 kg per acre particularly in sulphur deficient soils\" (PUN-0065); \"Prevailing weather is favourable for false smut\" (PUN-0071)"
    ]
  },
  "direction": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Stance, Direction & Certainty",
    "description": "Indicates directional trend or change on an entity (e.g., delay maturity/threshing, hasten boll opening, reduce head rice recovery/market price, maintain optimum grain moisture, increase disease or double fertilizer dose).",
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
      "[maintain / increase] \"maintain the optimum grain moisture\" (PUN-0190); \"Addition of nitrogen will further increase the disease\" (PUN-0118); \"double the dose of single superphosphate\" (PUN-0023)"
    ]
  },
  "intensity": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Intensity & Severity",
    "description": "Describes qualitative physical strength, level, or depth of a weather/hydrological event, soil layer, or agronomic practice (numeric depths like 20-25 cm stay on Other_Quantity with measurement_type: depth).",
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
      "[light] \"Apply light irrigation at regular interval\" (PUN-0016); \"if frost occurs, apply light irrigation\" (PUN-0135); \"water after applying light soil\" (PUN-0021)",
      "[deep] \"Avoid deep hoeing to prevent injuries to the trunk bark\" (PUN-0249)",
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
    "description": "Indicates epistemic certainty or forecast likelihood of an event, weather condition, soil stress, sowing delay, or pest/disease occurrence (replaces redundant probability attribute).",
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
    "description": "Exact single numerical value associated with a dosage, quantity, threshold, temperature, rainfall/soil reading, or monetary amount.",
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
    "description": "Lower bound of a numerical range for dosages, spacing, depth, spray volume, percentages, or temperatures (time durations and ages stay on Time entity).",
    "format": "Numeric lower bound (e.g., 10 in 10-15 cm, 25 in 25-50 kg)",
    "placeholder": "e.g. 10",
    "examples": [
      "[10 / 20 / 25] \"plant to plant distance of 10-15 cm\" (PUN-0246); \"20-25 cm deep trenches\" (PUN-0072); \"add 25-50 kg urea\" (PUN-0075)",
      "[80 / 85] \"in 80-100 litres of water\" (PUN-0223); \"leads to 85-90% defoliation\" (PUN-0159)"
    ]
  },
  "max": {
    "kind": "number",
    "kindLabel": "Numeric (float)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Upper bound of a numerical range for dosages, spacing, depth, spray volume, percentages, or temperatures (time durations and ages stay on Time entity).",
    "format": "Numeric upper bound (e.g., 15 in 10-15 cm, 50 in 25-50 kg)",
    "placeholder": "e.g. 15",
    "examples": [
      "[15 / 25 / 50] \"distance of 10-15 cm\" (PUN-0246); \"20-25 cm deep trenches\" (PUN-0072); \"25-50 kg urea\" (PUN-0075)",
      "[100 / 90] \"in 80-100 litres of water\" (PUN-0223); \"85-90% defoliation\" (PUN-0159)"
    ]
  },
  "operator": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Comparison or approximation operator qualifying a numeric quantity or temperature threshold (e.g., > for 'exceeds 5% dead hearts', ~ for 'about half gram').",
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
      "[~] \"reduces wheat yield by about 1.5 quintal per acre\" (PUN-0139); \"about half gram\" (PUN-0285)"
    ]
  },
  "unit": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Non-temporal unit of measurement for weight, volume, length, concentration, temperature, wind speed, counts, or currency (time units belong on Time entity; object nouns stay as AGEQ/AGTE entities).",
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
      "count",
      "ratio",
      "shade",
      "INR"
    ],
    "examples": [
      "[weight / vol] \"55 kg DAP\" (PUN-0001); \"60 g\" / \"1.5 litre\" (PUN-0001); \"10 mg\" / \"10 ppm\" (PUN-0073); \"6 tonnes of FYM\" (PUN-0047); \"1.5 quintal\" (PUN-0139)",
      "[dimension] \"10x15 cm\" / \"5 x 0.75 cm size\" (PUN-0021); \"15 cm row spacing\" (PUN-0243)",
      "[count / shade] \"16 PAU fruit fly traps\" [count] (PUN-0316); \"4 sprays\" [count] (PUN-0064); \"shade no 4\" [shade] (PUN-0118)"
    ]
  },
  "per_unit": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Non-area, non-time compound rate denominator for seed-treatment, soil-mix, and spray-concentration dosages (acre/ha/tree belong on Field_Area; week belongs on Time; leaf/fruiting body belong on Part).",
    "values": [
      "kg_seed",
      "kg_soil",
      "litre_water"
    ],
    "examples": [
      "[kg_seed] \"Pseudomonas fluorescence @ 15 g/kg seed\" (PUN-0030)",
      "[kg_soil] \"25 g of Delfin WG... per kg soil\" (PUN-0285)",
      "[litre_water] \"Copper oxychloride 50 WP (3g/litre of water)\" (PUN-0249); \"Ethrel 39% (Ethephon 39%) @ 5.0 ml per litre of water\" (PUN-0159); \"cobalt chloride 10 mg/litre of water\" (PUN-0174)"
    ]
  },
  "measurement_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Quantitative Measurement & Units",
    "description": "Semantic category of a Quantity/Other_Quantity measurement (time windows, intervals, days after sowing, and crop/seedling/tree ages belong on Time entity via time_role).",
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
  "crop_group": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Crop & Cultivar Traits",
    "description": "Broad agronomic category NOT covered by Crop subtypes (FieldCrop covers cereals/oil crops/cash crops, while standalone 'fodder' is covered by Products (PRO)).",
    "values": [
      "pulse"
    ],
    "examples": [
      "[pulse] Applies to gram/chickpea, lentil, arhar, moong, mash (PUN-0023, PUN-0030, PUN-0286)",
      "[note] Standalone 'fodder' is tagged as Products (PRO); FieldCrop already covers grain/oil/fibre crops."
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
    "aspect": "Crop & Cultivar Traits",
    "description": "Direct adjectival sowing/transplanting timing modifier on a crop or cultivar (standalone 'Sowing'/'optimum time' stays on Period/AGTE/Time entities).",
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
    "aspect": "Crop & Cultivar Traits",
    "description": "Crop cycle or rotation sequence position (e.g., sugarcane plant crop vs ratoon crop, succeeding rabi crop; intercropping stays on AGTE).",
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
  "physical_damage_loss": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "aspect": "Crop & Cultivar Traits",
    "description": "Non-pathological, non-pest mechanical/harvest loss on Crop or Part (pest-induced denudation/cane_breaking belong on Symptom; defoliation on AGTE; over_ripening on Period).",
    "values": [
      "lodging",
      "shattering",
      "shedding",
      "mechanical_injury"
    ],
    "examples": [
      "[shattering / lodging] \"avoid losses owing to shattering\" (PUN-0014); \"trash-twist method to minimize lodging\" (PUN-0063)",
      "[shedding / mechanical_injury] \"lot of shedding of flowers and bolls\" (PUN-0092); \"prevent injuries to the trunk bark\" (PUN-0249)"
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
    "description": "Agrochemical formulation code or physical form stated on the product (not covered by Pesticide or Fertilizer subtypes; talc carrier stays on carrier_medium).",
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
      "mixture"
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
    "aspect": "Agrochemicals & Scheduling",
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
    "aspect": "Agrochemicals & Scheduling",
    "description": "Weed-emergence timing modifier on Pesticide (sowing, irrigation, and harvesting anchors are already tagged as standalone AGTE/Period entities).",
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
    "aspect": "Agrochemicals & Scheduling",
    "description": "Ordinal or split-application position in a recurring agronomic schedule (distinct from cardinal counts like '4 sprays' on Quantity and from Time spans).",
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
    "description": "Carrier substance mixed with a pesticide, foliar fertilizer, biocontrol agent, or pest-destruction method (soil is excluded because Soil is an active entity; water is included because no Water entity exists, while spray volume stays on Quantity).",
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
    "aspect": "Agrochemicals & Scheduling",
    "description": "Functional role of a Time mention (Time owns all dates, seasons, offsets, intervals, time-of-day expressions, forecast durations, and crop/seedling/tree/egg ages).",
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
    "aspect": "Pests, Weeds & Biological Roles",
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
    "aspect": "Soil, Moisture & Weather State",
    "description": "Physical texture, calcareousness, or fertility/deficiency status of soil governing fertilizer dose, micronutrient risk, or herbicide restriction (Soil is a flat entity with no Level-1 subtypes).",
    "values": [
      "light_textured",
      "medium_textured",
      "heavy_textured",
      "calcareous",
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
    "aspect": "Soil, Moisture & Weather State",
    "description": "Specific nutrient element implicated in a nutrient-deficient soil or crop physiological deficiency disorder (NOT used on Fertilizer, which already has N/P/K/Compound/Micronutrient subtypes).",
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
    "aspect": "Soil, Moisture & Weather State",
    "description": "Non-flooding moisture or dryness state on soil, fields, harvested produce, storage godowns, or water channels (excess/standing/flooded water belongs on Hydrological phenomena (HYDPH); 'water stress' disorder belongs on Disease (OtherDisease)).",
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
    "aspect": "Soil, Moisture & Weather State",
    "description": "Specific routine meteorological condition inside the broad Weather Conditions subtype or climate-qualified location governing irrigation, spraying, harvesting, or disease risk (severe hazards belong on Meteorological Disasters; 'favourable/ideal' belongs on polarity).",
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
    "direction",
    "certainty"
  ],
  "Products (PRO)": [
    "direction",
    "moisture_state"
  ],
  "Agri_Waste": [
    "polarity"
  ],
  "Pesticide": [
    "polarity",
    "formulation_type",
    "pesticide_origin",
    "application_timing",
    "application_sequence",
    "mix_or_rotation_rule",
    "carrier_medium"
  ],
  "Fertilizer": [
    "polarity",
    "direction",
    "formulation_type",
    "application_sequence",
    "mix_or_rotation_rule",
    "carrier_medium"
  ],
  "Agricultural technologies (AGTE)": [
    "polarity",
    "direction",
    "intensity",
    "certainty",
    "application_sequence",
    "carrier_medium"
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
    "certainty",
    "nutrient_element"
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
    "carrier_medium",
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
    "unit",
    "weather_state"
  ],
  "Temperature (TEMP)": [
    "direction",
    "value",
    "min",
    "max",
    "operator",
    "unit"
  ],
  "Hydrological phenomena (HYDPH)": [
    "polarity",
    "intensity",
    "severity",
    "certainty"
  ],
  "Soil": [
    "polarity",
    "direction",
    "intensity",
    "certainty",
    "value",
    "min",
    "max",
    "unit",
    "soil_property",
    "nutrient_element",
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
    "operator",
    "unit",
    "per_unit",
    "measurement_type"
  ],
  "Field_Area": [
    "water_regime",
    "moisture_state"
  ],
  "Location (LOC)": [
    "polarity",
    "weather_state"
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
  // Subtype-scoped attributes per Attributes table.docx:
  // - severity on Meteorological Phenomenon applies to Meteorological Disasters (and untyped mentions).
  // - weather_state on Meteorological Phenomenon applies to Weather Conditions (and untyped mentions).
  if (entityType === 'Meteorological Phenomenon') {
    if (subtype === 'Weather Conditions') {
      return list.filter((k) => k !== 'severity');
    }
    if (subtype === 'Meteorological Disasters') {
      return list.filter((k) => k !== 'weather_state');
    }
  }
  // - nutrient_element on Disease applies specifically to Disease (OtherDisease) (and untyped mentions).
  if (entityType === 'Disease' && subtype && subtype !== 'OtherDisease') {
    return list.filter((k) => k !== 'nutrient_element');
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
