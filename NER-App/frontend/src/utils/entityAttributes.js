/**
 * Entity attribute schema synced verbatim with Attributes_Table_Formatted.docx (67 attributes)
 * and aligned with the 3-level entity hierarchy in FINAL_ENTITY_TABLE (1).docx (30 active entities).
 *
 * Attributes are optional key-value metadata attached to tagged entity spans:
 * - 64 attributes use fixed dropdown option lists (kind: "enum", incl. months dropdown).
 * - 1 attribute uses numeric / percentage input (concentration: "numeric_percent").
 * - 1 attribute uses numeric / range + time-unit input (days_after_sowing: "numeric_unit").
 * - 1 attribute uses flag + optional free-text detail (substitution_rule: "flag_text").
 * Each attribute carries its description (Meaning) for hover tooltips and entity/subtype-scoped
 * option lists where applicable (valuesByTarget).
 */

const NUMERIC_PERCENT_PATTERN = /^\d+(?:\.\d+)?%?$/;
const NUMERIC_UNIT_PATTERN = /^\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s+(?:day|days|week|weeks|month|months|DAS)$/i;
const FLAG_TEXT_PREFIX = 'has substitution rule';

export const ATTRIBUTE_DEFINITIONS = {
  "sky_condition": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Standard IMD 5-tier cloud/sky cover classification measured in octas (0 to >7), distinguishing routine sky state from qualitative weather descriptions.",
    "label": "Sky Condition / Sky Class",
    "values": [
      "Clear sky (0 octa)",
      "Mainly clear (1–2 octa)",
      "Partly cloudy (3–4 octa)",
      "Generally cloudy (5–7 octa)",
      "Cloudy (>7 octa)"
    ],
    "examples": [
      "[Mainly clear / Partly cloudy] \"Cloud Cover 0-3 Octa\" (IMD Ludhiana Bulletin, 2025-12-05 / 2025-12-09)",
      "[Generally cloudy] \"cloud cover 5 octas\" (IMD Bulletin / IMD Forecasting & Warning SOP 2021)",
      "[note] Zero octa mentions in the 323 Punjab text passages; populated from paired IMD bulletins / SOP."
    ]
  },
  "observation_status": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Temporal data perspective indicating whether a weather condition or meteorological parameter is real-time recorded (Observed), long-term climatology (Normal), or predicted (Forecast).",
    "values": [
      "Observed",
      "Normal",
      "Forecast"
    ],
    "valuesByTarget": {
      "Weather::Meteorological parameters > CloudCover": [
        "Observed",
        "Forecast"
      ],
      "Weather::WeatherCondition": [
        "Observed",
        "Normal",
        "Forecast"
      ],
      "Weather::Meteorological parameters > Rainfall": [
        "Observed",
        "Normal",
        "Forecast"
      ],
      "Weather::Meteorological parameters > Humidity": [
        "Observed",
        "Normal",
        "Forecast"
      ],
      "Weather::Meteorological parameters > Temp": [
        "Observed",
        "Normal",
        "Forecast"
      ],
      "Weather::Meteorological parameters > WindSpeed": [
        "Observed",
        "Normal",
        "Forecast"
      ]
    },
    "examples": [
      "[Forecast] \"as dry and cold weather expected in coming 4-5 days\" (PUN-0003); \"rainfall is expected in next 3-4 days\" (PUN-0064)",
      "[Observed] \"Prevailing weather is favourable for false smut\" (PUN-0071); Daily gridded Rainfall/TMax/TMin (IMD DCWC Manual, p. 3)",
      "[Normal] Weekly Normal Weather Data table: Max/Min/Avg Temp, Rainfall, Humidity % (IMD DCWC Manual, p. 12)"
    ]
  },
  "forecast_horizon": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Look-ahead validity window of a weather condition forecast stated in crop advisories or IMD DCWC outputs (7-day MME weather/pest forecast; 10-day phenology forecast).",
    "values": [
      "next 2–3 days",
      "next 3–4 days",
      "next 4–5 days",
      "coming days",
      "during the period",
      "next 7 days",
      "next 10 days"
    ],
    "examples": [
      "[next 2–3 / 3–4 / 4–5 days] \"dry weather is expected in the coming 2-3 days\" (PUN-0033); \"possible rainy weather during next 3-4 days\" (PUN-0045); \"dry and cold weather expected in coming 4-5 days\" (PUN-0003)",
      "[coming days / during the period] \"As rainfall is expected in coming days\" (PUN-0174); \"possible dry weather during the period\" (PUN-0009)",
      "[next 7 / 10 days] 7-day IMD MME forecast & 10-day phenology forecast (IMD DCWC Manual, pp. 2–3)"
    ]
  },
  "favourability": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Evaluative assessment of whether prevailing or forecast weather helps or hinders a farm operation (e.g., picking) or a crop disease/pest outbreak (e.g., false smut).",
    "values": [
      "favourable",
      "unfavourable",
      "ideal",
      "not stated"
    ],
    "examples": [
      "[favourable] \"Prevailing weather is favourable for false smut\" (PUN-0071); \"Due to favorable weather, monitor the infestation of rice leaf roller\" (PUN-0184)",
      "[ideal] \"Weather would remain ideal for picking of mature crops during the period\" (PUN-0051)",
      "[unfavourable] Conditions outside stage thresholds or adverse to pest development (IMD DCWC Manual, pp. 4, 10)"
    ]
  },
  "expression": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Distinguishes how a meteorological parameter is stated in text — qualitative phrase vs. numeric reading (Rainfall/Humidity) or compass degree bearing vs. cardinal direction (WindDirection).",
    "values": [
      "Qualitative mention",
      "Quantitative value",
      "Qualitative (e.g. high humidity)",
      "Numeric % RH",
      "Compass bearing (degrees)",
      "Cardinal/intercardinal term"
    ],
    "valuesByTarget": {
      "Weather::Meteorological parameters > Rainfall": [
        "Qualitative mention",
        "Quantitative value"
      ],
      "Weather::Meteorological parameters > Humidity": [
        "Qualitative (e.g. high humidity)",
        "Numeric % RH"
      ],
      "Weather::Meteorological parameters > WindDirection": [
        "Compass bearing (degrees)",
        "Cardinal/intercardinal term"
      ]
    },
    "examples": [
      "[Qualitative] \"possible rainfall/thunderstorm/gusty winds\" (PUN-0044); \"At boot stage, if high humidity occurs\" (PUN-0219)",
      "[Quantitative / Numeric % RH] \"Rainfall: 25.00 mm\", \"MAX HUMIDITY: 90.00 %\" (IMD DCWC Manual, p. 11); \"RH 91%\" (IMD Bulletin)",
      "[Bearing / Cardinal] \"Wind Direction 318°-340°\" [bearing]; \"westerly winds\" [cardinal] (IMD Ludhiana Bulletin)"
    ]
  },
  "intensity_class": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Official IMD 24-hour accumulated rainfall intensity class (IMD Forecasting & Warning SOP 2021, Table 1.5).",
    "values": [
      "Very light (trace–2.4 mm)",
      "Light (2.5–15.5 mm)",
      "Moderate (15.6–64.4 mm)",
      "Heavy (64.5–115.5 mm)",
      "Very heavy (115.6–204.4 mm)",
      "Extremely heavy (≥204.5 mm)",
      "Exceptionally heavy"
    ],
    "examples": [
      "[Heavy] \"After heavy rains, the excess water should be drained from the fields\" (PUN-0075)",
      "[Quantitative bins] Very light (trace–2.4 mm) through Extremely heavy (≥204.5 mm) (IMD Forecasting & Warning SOP 2021, Table 1.5; paired bulletins)"
    ]
  },
  "spatial_distribution": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Official IMD percentage-of-stations spatial spread category for rainfall forecasts and bulletins.",
    "values": [
      "Dry (no station)",
      "Isolated (≤25%)",
      "Scattered (26–50%)",
      "Fairly widespread (51–75%)",
      "Widespread (76–100%)"
    ],
    "examples": [
      "[IMD SOP categories] Dry (0%), Isolated (≤25% stations), Scattered (26–50%), Fairly widespread (51–75%), Widespread (76–100%) (IMD Forecasting & Warning SOP 2021)",
      "[note] IMD bulletin-only attribute; zero occurrences in the 323 Punjab crop-specific passages."
    ]
  },
  "probability_of_occurrence": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Official IMD probabilistic likelihood tier assigned to forecast rainfall events.",
    "values": [
      "Unlikely (<25%)",
      "Likely (25–50%)",
      "Very likely (50–75%)",
      "Most likely (>75%)"
    ],
    "examples": [
      "[IMD SOP tiers] Unlikely (<25%), Likely (25–50%), Very likely (50–75%), Most likely (>75%) (IMD Forecasting & Warning SOP 2021)",
      "[note] IMD bulletin-only attribute; advisories use informal 'possible' / 'expected' without probability bands."
    ]
  },
  "departure_from_normal": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Standard IMD anomaly class comparing observed or forecast Rainfall (% departure) or Temperature (°C departure) against climatological normal.",
    "values": [
      "Large excess (+60% or more)",
      "Excess (+20 to +59%)",
      "Normal (+19 to −19%)",
      "Deficient (−20 to −59%)",
      "Large deficient (−60% or less)",
      "No rain (−100%)",
      "Markedly below normal (≤−5.0 °C)",
      "Appreciably below normal (−3.1 to −5.0)",
      "Below normal (−1.6 to −3.0)",
      "Normal (−1.5 to +1.5)",
      "Above normal (+1.6 to +3.0)",
      "Appreciably above normal (+3.1 to +5.0)",
      "Markedly above normal (≥+5.0)"
    ],
    "valuesByTarget": {
      "Weather::Meteorological parameters > Rainfall": [
        "Large excess (+60% or more)",
        "Excess (+20 to +59%)",
        "Normal (+19 to −19%)",
        "Deficient (−20 to −59%)",
        "Large deficient (−60% or less)",
        "No rain (−100%)"
      ],
      "Weather::Meteorological parameters > Temp": [
        "Markedly below normal (≤−5.0 °C)",
        "Appreciably below normal (−3.1 to −5.0)",
        "Below normal (−1.6 to −3.0)",
        "Normal (−1.5 to +1.5)",
        "Above normal (+1.6 to +3.0)",
        "Appreciably above normal (+3.1 to +5.0)",
        "Markedly above normal (≥+5.0)"
      ]
    },
    "examples": [
      "[Rainfall %] Large excess (+60% or more) through No rain (−100%) (IMD Forecasting & Warning SOP 2021)",
      "[Temp °C] Markedly below normal (≤−5.0 °C) through Markedly above normal (≥+5.0 °C) (IMD Forecasting & Warning SOP 2021)"
    ]
  },
  "accumulation_period": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Time integration window over which rainfall totals are accumulated or compared against climatological normals.",
    "values": [
      "24 hours",
      "Standard Meteorological Week (SMW)",
      "Seasonal"
    ],
    "examples": [
      "[24 hours] Daily gridded rainfall (0.25° × 0.25°, mm) & 24-hour intensity bins (IMD SOP 2021; IMD DCWC Manual, p. 3)",
      "[SMW / Seasonal] Weekly Normal Rainfall per Standard Meteorological Week (SMW) & seasonal rainfall (IMD DCWC Manual, pp. 4, 12)"
    ]
  },
  "humidity_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Specifies whether humidity is expressed as Relative Humidity (% RH) or general atmospheric humidity.",
    "values": [
      "Relative humidity (RH)",
      "Atmospheric humidity"
    ],
    "examples": [
      "[Relative humidity (RH)] \"Relative Humidity (%)\" weekly normals & stage thresholds (IMD DCWC Manual, pp. 3, 11–12)",
      "[Atmospheric humidity] \"At boot stage, if high humidity occurs\" (PUN-0219); \"except humid areas\" (PUN-0023)"
    ]
  },
  "aggregation": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Statistical aggregation reported for relative humidity in IMD bulletins and DCWC threshold/normal tables.",
    "values": [
      "Maximum RH",
      "Minimum RH",
      "Weekly normal"
    ],
    "examples": [
      "[Maximum / Minimum RH] \"MAX HUMIDITY: 90.00 %\", \"MIN HUMIDITY: 55.00 %\" (IMD DCWC Manual, p. 11)",
      "[Weekly normal] Normal Weekly Data table: HUMIDITY % by SMW (IMD DCWC Manual, p. 12)"
    ]
  },
  "parameter": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Specific daily or weekly air temperature metric reported in IMD observations, forecasts, or normals.",
    "values": [
      "Maximum temperature (TMax)",
      "Minimum temperature (TMin)",
      "Mean/average temperature"
    ],
    "examples": [
      "[TMax / TMin] \"maximum temperature 31°C, minimum temperature 21°C\" (IMD Bulletin); Daily gridded TMax & TMin 0.5° × 0.5° (IMD DCWC Manual, p. 3)",
      "[Mean/average] Normal Weekly Data table: MAX TEMP (°C), MIN TEMP (°C), AVG TEMP (°C) (IMD DCWC Manual, p. 12)"
    ]
  },
  "value_form": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Structural form of a numeric meteorological parameter — exact point value, lower–upper range, or threshold comparison.",
    "values": [
      "Single value",
      "Range",
      "Threshold",
      "Single bearing"
    ],
    "valuesByTarget": {
      "Weather::Meteorological parameters > Temp": [
        "Single value",
        "Range",
        "Threshold"
      ],
      "Weather::Meteorological parameters > WindSpeed": [
        "Single value",
        "Range"
      ],
      "Weather::Meteorological parameters > WindDirection": [
        "Single bearing",
        "Range"
      ],
      "Weather::Meteorological parameters > CloudCover": [
        "Single value",
        "Range"
      ]
    },
    "examples": [
      "[Single value] \"MAX TEMP: 30.00 °C\", \"MIN TEMP: 22.00 °C\" (IMD DCWC Manual, p. 11); \"wind speed 2 km/h\" (IMD Bulletin)",
      "[Range] \"Max Temp: 28–35 °C\" (IMD DCWC, p. 10); \"Wind Speed 5-12 kmph\", \"Wind Direction 318°-340°\", \"Cloud Cover 0-3 Octa\" (IMD Ludhiana Bulletin)",
      "[Threshold] \"Tmin ≤ 4 °C = cold wave; Tmax ≥ 45 °C = heat wave\" (IMD Forecasting & Warning SOP 2021)"
    ]
  },
  "cardinal_value": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "8-point compass abbreviation or adjectival direction naming the azimuth from which routine winds blow.",
    "values": [
      "N",
      "NE",
      "E",
      "SE",
      "S",
      "SW",
      "W",
      "NW",
      "northerly",
      "north-easterly",
      "easterly",
      "south-easterly",
      "southerly",
      "south-westerly",
      "westerly",
      "north-westerly"
    ],
    "examples": [
      "[westerly] \"westerly winds\" (IMD Ludhiana Bulletin / FINAL_ENTITY_TABLE Row 41)",
      "[note] IMD bulletin-only attribute; zero occurrences in the 323 Punjab text passages."
    ]
  },
  "unit": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Standardized unit of measurement attached to a weather parameter or quantitative measurement span (includes °C and °F for Temp as edited).",
    "values": [
      "mm",
      "cm",
      "%",
      "°C",
      "°F",
      "kmph",
      "km/h",
      "m/s",
      "knots",
      "° (degree)",
      "octa",
      "kg",
      "g",
      "ml",
      "mL",
      "litre",
      "litres",
      "tonnes",
      "ppm",
      "°",
      "acre",
      "days",
      "weeks",
      "quintal"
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
        "kmph",
        "km/h",
        "m/s",
        "knots"
      ],
      "Weather::Meteorological parameters > WindDirection": [
        "° (degree)"
      ],
      "Weather::Meteorological parameters > CloudCover": [
        "octa",
        "%"
      ],
      "Measurement": [
        "kg",
        "g",
        "ml",
        "mL",
        "litre",
        "litres",
        "tonnes",
        "cm",
        "mm",
        "%",
        "ppm",
        "octa",
        "kmph",
        "°C",
        "°",
        "acre",
        "days",
        "weeks",
        "quintal"
      ]
    },
    "examples": [
      "[kg / g / litre / ml] \"55 kg DAP\", \"60 g per acre\", \"1.5 litre per acre\", \"200 litres of water\" (PUN-0001); \"60 mL Coragen\" (PUN-0155)",
      "[tonnes / quintal / cm / ppm / %] \"6 tonnes of FYM\" (PUN-0047); \"1.5 quintal per acre\" (PUN-0139); \"15 cm row spacing\" (PUN-0243); \"10 ppm\" (PUN-0073); \"0.5%\" (PUN-0004)",
      "[Weather units] \"mm\" / \"°C\" / \"%\" (IMD DCWC); \"°F\" (user addition); \"5-12 kmph\", \"318°-340°\", \"0-3 Octa\" (IMD Ludhiana Bulletin)"
    ]
  },
  "warning_level": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Official 4-tier IMD operational warning severity and farmer action posture published in weather bulletins.",
    "values": [
      "NO WARNING (no action)",
      "WATCH (be updated)",
      "ALERT (be prepared)",
      "WARNING (take action)"
    ],
    "examples": [
      "[NO WARNING] \"No Warning\" (12x in IMD Ludhiana Bulletins, 2025-12-05 / 2025-12-09)",
      "[WATCH / ALERT / WARNING] IMD 4-level warning action scale (IMD Forecasting & Warning SOP 2021)"
    ]
  },
  "colour_code": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Official IMD colour-coded alert band corresponding 1-to-1 with warning_level (Table 1.11, IMD SOP 2021).",
    "values": [
      "Green",
      "Yellow",
      "Orange",
      "Red"
    ],
    "examples": [
      "[Green / Yellow / Orange / Red] \"yellow warning\", \"orange warning\", \"red alert\" (IMD Forecasting & Warning SOP 2021, Table 1.11; bulletin-only)"
    ]
  },
  "hazard_subject": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Specific hazardous weather phenomenon for which an IMD WeatherWarning is issued.",
    "values": [
      "heavy rainfall",
      "thunderstorm",
      "lightning",
      "hailstorm",
      "gusty winds/squall",
      "cold wave",
      "heat wave",
      "dense fog",
      "frost",
      "dust storm"
    ],
    "examples": [
      "[IMD Bulletin warnings] \"cold wave warning\", \"heat wave warning\", \"dense fog warning\", \"frost warning\", \"thunderstorm warning\", \"heavy rainfall warning\" (IMD SOP 2021 & DCWC)"
    ]
  },
  "validity_period": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Lead-time day or validity horizon covered by a published weather warning.",
    "values": [
      "Day 1",
      "Day 2",
      "Day 3",
      "Day 4",
      "Day 5",
      "next 24 hours",
      "next 7 days"
    ],
    "examples": [
      "[Day 1–5 / next 24 h / next 7 d] 5-day IMD district warning validity (IMD Forecasting & Warning SOP 2021) & 7-day forecast alerts (IMD DCWC Manual, p. 10)"
    ]
  },
  "issuing_agency": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Meteorological or agricultural advisory institution issuing the weather warning or bulletin.",
    "values": [
      "IMD",
      "AMFU",
      "PAU"
    ],
    "examples": [
      "[IMD / AMFU] India Meteorological Department (IMD) / Agrometeorological Field Units (AMFU) under GKMS (IMD DCWC Manual, pp. 1, 13–14)",
      "[PAU] \"recommended by Punjab Agricultural University, Ludhiana\" (PUN-0128); PAU Ludhiana AMFU bulletins"
    ]
  },
  "hazard_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Physical category of an extreme crop-damaging meteorological event or anomalous multi-day dry/wet spell.",
    "values": [
      "frost",
      "thunderstorm",
      "gusty winds",
      "heavy rain",
      "hail",
      "cold wave",
      "heat wave",
      "dense fog",
      "dry spell",
      "wet spell",
      "lightning",
      "flood",
      "drought"
    ],
    "examples": [
      "[frost / thunderstorm / gusty winds] \"Save the crop from frost by applying irrigation\" (PUN-0002); \"possible rainfall/thunderstorm/gusty winds during 5-7 October\" (PUN-0044)",
      "[heavy rain / flood] \"After heavy rains, the excess water should be drained\" (PUN-0075); \"If sugarcane fields get flooded with water\" (PUN-0063)",
      "[dry spell / wet spell / heat & cold wave] Occurrence of dry spell / wet spell / Heat Wave / Cold Wave (IMD DCWC Manual, pp. 5–6, 11)"
    ]
  },
  "severity": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "IMD meteorological hazard severity tier distinguishing standard vs. severe waves (e.g., cold wave vs. severe cold wave; heat wave vs. severe heat wave).",
    "values": [
      "Normal",
      "Severe"
    ],
    "examples": [
      "[Normal / Severe] Cold wave (Tmin ≤4 °C) vs. Severe cold wave (≤2 °C); Heat wave (Tmax ≥45 °C) vs. Severe heat wave (≥47 °C) (IMD SOP 2021)"
    ]
  },
  "fog_class": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "IMD horizontal visibility classification for fog events reported in winter bulletins.",
    "values": [
      "Shallow fog (500–1000 m)",
      "Moderate fog (200–500 m)",
      "Dense fog (50–200 m)",
      "Very dense fog (<50 m)"
    ],
    "examples": [
      "[IMD visibility table] Shallow (500–1000 m), Moderate (200–500 m), Dense (50–200 m), Very dense (<50 m) (IMD Forecasting & Warning SOP 2021; bulletin-only)"
    ]
  },
  "criterion_basis": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Indicates whether an IMD heat wave or cold wave was declared based on absolute temperature thresholds or departure from normal.",
    "values": [
      "Actual value",
      "Departure from normal",
      "Not stated"
    ],
    "examples": [
      "[Actual value / Departure] Cold wave plains: Tmin ≤4 °C [Actual value] OR Tmin ≤10 °C with departure −4.5 to −6.4 °C [Departure from normal] (IMD SOP 2021)"
    ]
  },
  "spatial_extent": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Geographic coverage over which a natural disaster or severe weather hazard is observed or expected.",
    "values": [
      "Isolated places",
      "Few places",
      "Scattered",
      "Fairly widespread",
      "Widespread"
    ],
    "examples": [
      "[IMD SOP extent] Isolated places, Few places, Scattered, Fairly widespread, Widespread (IMD Forecasting & Warning SOP 2021; bulletin-only)"
    ]
  },
  "formulation_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Standard pesticide formulation code stated alongside the commercial product name (all 13 codes attested in the 323 Punjab advisories).",
    "values": [
      "SC",
      "WG",
      "EC",
      "SG",
      "WP",
      "DF",
      "SL",
      "SE",
      "WDG",
      "DC",
      "SP",
      "G",
      "GR"
    ],
    "examples": [
      "[EC / WG / SE / WDG / WP] \"Stomp 30 EC... Awkira/Momiji 85 WG... platform 385 SE\" (PUN-0001); \"Clodinafop 15 WP... Atlantis 3.6 WDG\" (PUN-0012)",
      "[SC / SG / DF / DC / SL / SP] \"Coragen 18.5 SC... Fame 480 SC... Mortar 75 SG... Supremo 50 SP\" (PUN-0155); \"Kocide 46 DF\" (PUN-0071); \"Sefina 50 DC\" (PUN-0322); \"Confidor 200 SL\" (PUN-0305)",
      "[G / GR] \"Ferterra 0.4 GR or 12 kg Furadan... 3G\" (PUN-0244)"
    ]
  },
  "concentration": {
    "kind": "numeric_percent",
    "kindLabel": "Numeric + %",
    "description": "Active ingredient strength or concentration percentage embedded in a pesticide product name or spray solution.",
    "format": "Numeric strength / active concentration (e.g., 18.5, 480, 325, 85, 75, 50, 46, 30, 25, 20, 15, 3.6, 0.4, 0.3, or 39%)",
    "placeholder": "e.g. 18.5 or 39%",
    "examples": [
      "[18.5 / 480 / 325 / 46] \"Coragen 18.5 SC\", \"Fame 480 SC\" (PUN-0155); \"Amistar Top 325 SC\", \"Kocide 46 DF\" (PUN-0071)",
      "[30 / 85 / 3.6 / 0.4 / 0.3] \"Stomp 30 EC\", \"Awkira 85 WG\" (PUN-0001); \"Atlantis 3.6 WDG\" (PUN-0012); \"Ferterra 0.4 GR\" (PUN-0244); \"Fipronil 0.3 G\" (PUN-0184)"
    ]
  },
  "nutrient_grade": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Explicit N:P:K nutrient grade ratio printed on compound fertilizers in the advisory corpus.",
    "values": [
      "13:0:45 (potassium nitrate)",
      "not stated"
    ],
    "examples": [
      "[13:0:45] \"Apply 4 sprays of 2% potassium nitrate (13:0:45) solution at weekly intervals\" (PUN-0064)",
      "[not stated] \"apply 55 kg DAP or 155 kg single super-phosphate per acre\" (PUN-0001)"
    ]
  },
  "dose_unit": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Measurement unit of an applied pesticide or fertilizer dose (must be paired with dose_basis for safe prescription extraction).",
    "values": [
      "ml",
      "mL",
      "g",
      "kg",
      "litre",
      "litres",
      "tonnes",
      "%"
    ],
    "valuesByTarget": {
      "Pesticide": [
        "ml",
        "mL",
        "g",
        "kg",
        "litre",
        "litres"
      ],
      "Fertilizer": [
        "kg",
        "tonnes",
        "g",
        "%"
      ]
    },
    "examples": [
      "[ml / g / litre — Pesticide] \"Stomp 30 EC @ 1.5 litre per acre or Awkira 85 WG @ 60 g per acre\" (PUN-0001); \"60 mL Coragen 18.5 SC\" (PUN-0155)",
      "[kg / tonnes / g / % — Fertilizer] \"55 kg DAP\" (PUN-0001); \"6 tonnes of FYM\" (PUN-0047); \"Zinc sulphate @ 4.7 g\" (PUN-0249); \"0.5% manganese sulphate\" (PUN-0004)"
    ]
  },
  "dose_basis": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Reference denominator specifying what unit of land, water, tree, seed, or plant a pesticide or fertilizer dose applies to.",
    "values": [
      "per acre",
      "per litre of water",
      "per tree",
      "per kg seed",
      "per plant"
    ],
    "valuesByTarget": {
      "Pesticide": [
        "per acre",
        "per litre of water",
        "per tree",
        "per kg seed",
        "per plant"
      ],
      "Fertilizer": [
        "per acre",
        "per litre of water",
        "per tree"
      ]
    },
    "examples": [
      "[per acre] \"apply 55 kg DAP... per acre\" (PUN-0001); \"Kocide 46 DF @ 500g in 200 liters of water per acre\" (PUN-0071)",
      "[per litre / per tree] \"Copper oxychloride 50 WP (3g/litre of water)\" (PUN-0249); \"Apply FYM @ 25-50 kg/tree\" (PUN-0262); \"sodium hypochlorite 5% @50ml per tree\" (PUN-0249)",
      "[per kg seed] \"Treat the seed of pea with Talc based formulation of Pseudomonas fluorescence @ 15 g/kg seed\" (PUN-0030)"
    ]
  },
  "carrier_water_volume": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Dilution water volume required to mix and spray a pesticide safely at the recommended dose.",
    "values": [
      "60 litres per acre",
      "80–100 litres per acre",
      "100 litres per acre",
      "125–150 litres per acre",
      "150 litres per acre",
      "200 litres per acre",
      "500 litres per acre",
      "10 litres per tree"
    ],
    "examples": [
      "[60 / 80–100 / 100 L] \"30 ml Coragen in 60 litres of water per acre\" (PUN-0285); \"500 mL Ekalux in 80-100 litres of water\" (PUN-0223); \"in 100 litres of water per acre\" (PUN-0155)",
      "[125–150 / 150 / 200 L] \"in 125-150 litres of water\" (PUN-0111); \"in 150 litres of water\" (PUN-0012); \"by using 200 litres of water per acre\" (PUN-0001)",
      "[500 L / 10 L per tree] \"50g Streptocycline + 25 g Copper sulphate in 500 litres of water/ acre\" (PUN-0262); \"diluting it in 10 litres of water near the trunk\" (PUN-0249)"
    ]
  },
  "application_method": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Physical delivery technique used to apply a pesticide or fertilizer to crop, seed, soil, or tree trunk.",
    "values": [
      "spray",
      "broadcast",
      "drill",
      "drench",
      "dust / soil application",
      "seed treatment",
      "paint",
      "mix with sand",
      "whorl application",
      "earth up",
      "apply/soil application",
      "foliar spray",
      "inoculate (seed)",
      "with preparatory tillage"
    ],
    "valuesByTarget": {
      "Pesticide": [
        "spray",
        "broadcast",
        "drill",
        "drench",
        "dust / soil application",
        "seed treatment",
        "paint",
        "mix with sand",
        "whorl application",
        "earth up"
      ],
      "Fertilizer": [
        "broadcast",
        "drill",
        "apply/soil application",
        "foliar spray",
        "inoculate (seed)",
        "with preparatory tillage"
      ]
    },
    "examples": [
      "[spray / broadcast / drill] \"Broadcast 45 kg urea\" (PUN-0001); \"drill 13 kg urea and 50 kg single superphosphate\" (PUN-0023); \"Spray 1 % ferrous sulphate solution\" (PUN-0063)",
      "[drench / paint / whorl / sand] \"Drench the soil with Ridomil Gold\" + \"Paint the tree trunk with Bordeaux paint\" (PUN-0249); \"whorl application of insecticide mixture\" (PUN-0285); \"mixed with 20 kg of moist sand\" (PUN-0256)",
      "[seed treatment / inoculate / tillage] \"Treat the seed of pea\" (PUN-0030); \"Inoculate the berseem seed with Rhizobium\" (PUN-0047); \"with the preparatory tillage\" (PUN-0020)"
    ]
  },
  "application_timing": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Scheduled growth stage, operation anchor, or repeat interval at which a pesticide or fertilizer must be applied.",
    "values": [
      "pre-emergence",
      "within 2 days of sowing",
      "post-emergence",
      "after first irrigation",
      "30–35 DAS",
      "35–45 DAS",
      "45–55 DAS",
      "before first irrigation",
      "at boot stage",
      "at flower initiation",
      "at weekly intervals",
      "at 10 days interval",
      "at 15–20 days interval",
      "at sowing / at the time of sowing",
      "before pre-sowing irrigation",
      "with first irrigation",
      "with second irrigation",
      "after each cutting",
      "at the time of planting",
      "two weeks after cutting",
      "3 weeks after sowing"
    ],
    "valuesByTarget": {
      "Pesticide": [
        "pre-emergence",
        "within 2 days of sowing",
        "post-emergence",
        "after first irrigation",
        "30–35 DAS",
        "35–45 DAS",
        "45–55 DAS",
        "before first irrigation",
        "at boot stage",
        "at flower initiation",
        "at weekly intervals",
        "at 10 days interval",
        "at 15–20 days interval"
      ],
      "Fertilizer": [
        "at sowing / at the time of sowing",
        "before pre-sowing irrigation",
        "with first irrigation",
        "with second irrigation",
        "after each cutting",
        "at the time of planting",
        "two weeks after cutting",
        "3 weeks after sowing"
      ]
    },
    "examples": [
      "[pre-emergence / DAS] \"apply pre-emergence herbicides... within 2 days of sowing\" (PUN-0001); \"after 30-35 days of sowing\" (PUN-0012); \"at 35-45 days after sowing... and 45-55 days after sowing\" (PUN-0103)",
      "[stage / irrigation / cutting] \"at the boot stage of the crop\" (PUN-0071); \"each with first and second irrigation\" (PUN-0001); \"after two weeks of cutting\" (PUN-0004); \"3 weeks after sowing\" (PUN-0243)",
      "[intervals] \"at weekly interval on sunny days\" (PUN-0004); \"at 10 days interval\" (PUN-0021); \"at a 15-20 days interval\" (PUN-0073)"
    ]
  },
  "number_of_applications": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Total prescribed spray/application count or rain-washoff conditional repeat rule for a chemical treatment.",
    "values": [
      "1",
      "2",
      "2–3",
      "4",
      "repeat if it rains within 24 hours"
    ],
    "examples": [
      "[1 / 2–3 / 4] \"single spray of Ethrel 39%\" (PUN-0159); \"Two to three sprays are required\" (PUN-0004); \"Apply 4 sprays of 2% potassium nitrate\" (PUN-0064)",
      "[repeat if rains 24h] \"Repeat the spray if it rains within 24 hours of spraying\" (PUN-0111)"
    ]
  },
  "use_restriction": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Safety prohibition or crop/soil/season contraindication restricting where or when a pesticide may be applied.",
    "values": [
      "none stated",
      "not on a named variety (e.g. Unnat PBW 550)",
      "not on light textured soils",
      "succeeding-crop restriction (e.g. no sorghum/maize in Kharif after sulfosulfuron)",
      "seasonal cut-off (e.g. no synthetic pyrethroids on cotton after mid-September)",
      "drift hazard to adjoining crop (2,4-D ester near cotton)"
    ],
    "examples": [
      "[variety / soil / succeeding crop] \"Do not apply Accord Plus, Shagun 21-11 and ACM-9 on Unnat PBW 550... Avoid on light textured soils. Do not sow sorghum and maize during Kharif season where Sulfosulfuron has been used\" (PUN-0012)",
      "[seasonal cut-off / drift hazard] \"Do not use synthetic pyrethroids on cotton... after mid-September\" (PUN-0092); \"avoid the application of this herbicide [2,4-D ester] in maize, if cotton is grown in the adjoining fields\" (PUN-0117)"
    ]
  },
  "soil_condition_trigger": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Specific soil fertility, chemistry, or texture condition that triggers a conditional fertilizer or micronutrient recommendation.",
    "values": [
      "potassium deficient soils",
      "sulphur deficient soils",
      "deficient soils",
      "light textured soils",
      "medium fertility soils",
      "calcareous soils",
      "not stated"
    ],
    "examples": [
      "[medium fertility / K / S deficient] \"In medium fertility soils, apply 55 kg DAP/acre\" (PUN-0001); \"In potassium deficient soils, apply 20 kg muriate of potash/acre\" (PUN-0020); \"gypsum @ 80 kg per acre particularly in sulphur deficient soils\" (PUN-0065)",
      "[light textured / calcareous] \"Iron deficiency may be observed... on light textured and calcareous soils\" (PUN-0063); \"In light textured soils... deficiency of manganese\" (PUN-0004)"
    ]
  },
  "substitution_rule": {
    "kind": "flag_text",
    "kindLabel": "Free text + flag",
    "description": "Captures conditional fertilizer swap rules where substituting one nutrient source alters the dose of another (e.g., SSP for DAP + urea; FYM reducing SSP).",
    "flagOptions": [
      "none",
      "has substitution rule"
    ],
    "format": "Flag: has substitution rule / none + Free text describing the exact substitute nutrient and compensating dose",
    "placeholder": "e.g. SSP for DAP + 20 kg urea per acre",
    "examples": [
      "[SSP for DAP + urea] \"if single superphosphate is used then apply 20 kg urea per acre\" (PUN-0001)",
      "[FYM reduces SSP] \"If 6 tonnes of FYM has been applied then 125 kg superphosphate/acre will be sufficient [instead of 185 kg]\" (PUN-0047)"
    ]
  },
  "crop_category": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Broad agronomic commodity grouping of a crop mentioned in the advisory.",
    "values": [
      "FieldCrop",
      "Vegetable",
      "Fruit",
      "Fodder"
    ],
    "examples": [
      "[FieldCrop / Fodder] \"wheat\", \"rice/paddy\", \"cotton\", \"sugarcane\" (PUN-0001, PUN-0044); \"First cutting of early sown oats... meet the fodder scarcity\" (PUN-0004)",
      "[Vegetable / Fruit] \"Intercropping of... potato, cabbage, radish, garlic\" (PUN-0045); \"evergreen fruit plants such as citrus, mango, litchi, guava, loquat, ber, amla and papaya\" (PUN-0316)"
    ]
  },
  "season": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Official Indian cropping season associated with a crop cycle or seasonal time expression (Kharif & Rabi attested in Punjab corpus; Zaid in IMD DCWC).",
    "label": "Season / Season Value",
    "values": [
      "Kharif (June–October)",
      "Rabi (October–March)",
      "Zaid (March–June)"
    ],
    "examples": [
      "[Kharif] \"Do not sow sorghum and maize during Kharif season where Sulfosulfuron has been used\" (PUN-0012)",
      "[Rabi] \"timely sowing of next rabi season crop\" (PUN-0044)",
      "[Zaid] Zaid Season (March–June, summer season between Rabi and Kharif) (IMD DCWC Manual, p. 8)"
    ]
  },
  "duration_class": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Crop cycle maturity length category required by IMD DCWC to select the crop-specific ACGDD phenology model (e.g., rice: 90–120 d / 120–150 d / >150 d).",
    "values": [
      "Short duration",
      "Medium duration",
      "Long duration"
    ],
    "examples": [
      "[Short duration] \"Use short duration varieties like TL 17 and TL 15 for better yield\" (PUN-0065)",
      "[Medium / Long duration] Medium-Duration (120–150 d) & Long-Duration (>150 d) crop selection dropdown (IMD DCWC Manual, p. 7)"
    ]
  },
  "water_regime": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Water supply condition under which the crop is cultivated, governing variety choice, sowing date, and fertilizer dose.",
    "values": [
      "Irrigated",
      "Rainfed"
    ],
    "examples": [
      "[Irrigated] \"sow varieties PBW 752, PBW 771 and PBW 757 under late sown irrigated conditions\" (PUN-0001)",
      "[Rainfed] \"Start sowing of variety PBW 660 under rainfed conditions\" (PUN-0020); \"PBR-97 under rainfed conditions\" (PUN-0052)"
    ]
  },
  "sowing_timeliness": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Relative sowing timing class of a crop that determines fertilizer top-dressing rate, herbicide timing, and cutting schedule.",
    "values": [
      "Early sown",
      "Timely sown",
      "Normal sown",
      "Late sown"
    ],
    "examples": [
      "[Timely / Late sown] \"Broadcast 45 kg urea for timely sown crops and 35 kg per acre for wheat crop sown after mid-December [late sown]\" (PUN-0001)",
      "[Early / Normal sown] \"First cutting of early sown oats\" (PUN-0004); \"Give irrigation to normal sown gram crop\" (PUN-0003)"
    ]
  },
  "establishment_method": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Method by which a crop stand is planted or established in the field.",
    "values": [
      "Direct sowing",
      "Transplanting",
      "Broadcast",
      "Trench planting",
      "Happy Seeder / Super Seeder sowing"
    ],
    "examples": [
      "[Transplanting / Direct sowing] \"Under late sowing, transplanting of gobhi sarson is more profitable than direct sowing\" (PUN-0029)",
      "[Trench / Happy Seeder / Broadcast] \"paired row trench planting method\" (PUN-0045); \"paddy straw managed with happy seeder & super seeder\" (PUN-0001); \"broadcast 1 kg seed of toria\" (PUN-0065)"
    ]
  },
  "role_in_system": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Agronomic position of a crop within the multi-crop rotation or field cropping system.",
    "values": [
      "Main crop",
      "Intercrop",
      "Ratoon",
      "Fodder crop",
      "Succeeding crop"
    ],
    "examples": [
      "[Intercrop / Ratoon] \"Intercropping of wheat, raya, toria, gobhi sarson, pea, gram... in this crop\" (PUN-0045); \"both in the ratoon and plant crop\" (PUN-0063)",
      "[Fodder / Succeeding] \"Sow fodder maize (J-1007 and J-1006) for fodder\" (PUN-0073); \"timely sowing of succeeding crop in the same field\" (PUN-0190)"
    ]
  },
  "release_institution": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Breeding or recommending institution behind a named crop cultivar.",
    "values": [
      "PAU",
      "ICAR/national",
      "private/commercial",
      "not stated"
    ],
    "examples": [
      "[PAU] \"use PAU recommended short duration varieties like TL 17 and TL 15\" (PUN-0079); \"PBW-752 and PBW-771 as recommended by Punjab Agricultural University, Ludhiana\" (PUN-0128)",
      "[ICAR / private] \"DBW 187, HD 3226, HD-3086\" [ICAR/national] (PUN-0020); \"Gobhi Sarson hybrid Hyola PAC 401\" [private] (PUN-0100)"
    ]
  },
  "suitability_regime": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Water and sowing-time conditions under which a specific cultivar is recommended.",
    "values": [
      "Irrigated",
      "Rainfed",
      "Timely sown",
      "Late sown"
    ],
    "examples": [
      "[Late sown / Irrigated] \"sow varieties PBW 752, PBW 771 and PBW 757 under late sown irrigated conditions\" (PUN-0001)",
      "[Timely sown / Rainfed] \"recommended varieties for timely sown irrigated conditions like PBW 872...\" (PUN-0104); \"Grow chickpea variety PDG-4 under rainfed conditions\" (PUN-0053)"
    ]
  },
  "recommended_area": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Geographic recommendation zone or exclusion zone stated for a cultivar in Punjab advisories.",
    "values": [
      "entire state",
      "South-Western Punjab",
      "sub-mountainous districts",
      "all districts",
      "except sub-mountainous districts"
    ],
    "examples": [
      "[entire state / except sub-mtn / SW Punjab] \"DBW 222 can also sow in the entire state except sub mountainous districts and PBW 803 is recommended for sowing in south western Punjab\" (PUN-0020)",
      "[sub-mountainous / all districts] \"Sow variety PBG 5 in the sub-mountainous districts of Punjab and varieties PBG 10 and PBG-7 in all the districts\" (PUN-0023)"
    ]
  },
  "special_trait": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Distinguishing genetic, nutritional, market, or maturity trait explicitly noted for a named cultivar.",
    "values": [
      "durum",
      "zinc-biofortified",
      "chapati quality",
      "canola",
      "hybrid",
      "desi",
      "kabuli",
      "early maturing",
      "short duration",
      "none stated"
    ],
    "examples": [
      "[durum / zinc / chapati] \"PBW 1 Chapati, PBW 1 Zn, PBW Zn 2 and durum wheat WHD 943 and PDW 291\" (PUN-0020)",
      "[canola / hybrid / desi / kabuli] \"canola gobhi sarson\" (PUN-0029); \"hybrid PGSH 1707\" (PUN-0052); \"Desi and Kabuli gram\" (PUN-0023)",
      "[early maturing / short duration] \"early maturing varieties like CoPb 95, CoPb 96...\" (PUN-0033); \"short duration variety TL 17 and TL 15\" (PUN-0065)"
    ]
  },
  "phenology_basis": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Indicates whether a reported crop growth stage comes from actual AGDD weather (Observed), climatological expectation (Normal), or 10-day forecast AGDD (Forecast).",
    "values": [
      "Observed",
      "Normal",
      "Forecast"
    ],
    "examples": [
      "[Observed / Normal / Forecast] Crop Stage with Weather Data panel: Observed (567.25 GDD), Normal (592.05 GDD), Forecast (793.85 GDD) — Tillering (IMD DCWC Manual, p. 9)"
    ]
  },
  "deviation_from_normal": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Comparison of real-time or forecast crop phenological progression against expected normal development.",
    "values": [
      "Ahead of normal",
      "Near normal",
      "Delayed"
    ],
    "examples": [
      "[Ahead / Near / Delayed] \"indicate whether crop development is: Ahead of normal; Near normal; or Delayed compared with normal development\" (IMD DCWC Manual, pp. 3, 6, 9)"
    ]
  },
  "days_after_sowing": {
    "kind": "numeric_unit",
    "kindLabel": "Numeric + unit",
    "description": "Crop age expressed as elapsed days or weeks since sowing, used to time herbicide sprays, thinning, and top-dressing.",
    "format": "Numeric count/range + time unit relative to sowing (e.g., 30–35 days, 35–45 days, 45–55 days, 3 weeks)",
    "placeholder": "e.g. 30–35 days or 3 weeks",
    "examples": [
      "[30–35 / 35–45 / 45–55 days] \"after 30-35 days of sowing\" (PUN-0012); \"at 35-45 days after sowing in case of normal sown... and 45-55 days after sowing for late sown wheat\" (PUN-0103)",
      "[3 weeks] \"Give first irrigation and second dose of nitrogen to wheat crop of 3 weeks after sowing\" (PUN-0243)"
    ]
  },
  "causal_agent_class": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Taxonomic or etiological class of the pathogen, abiotic disorder, or arthropod pest.",
    "values": [
      "Fungal",
      "Bacterial",
      "Viral",
      "Nematode",
      "Physiological/abiotic",
      "Insecta",
      "Arachnida",
      "Other"
    ],
    "examples": [
      "[Fungal / Bacterial / Physiological] \"Sclerotinia stem rot\" (PUN-0014); \"bacterial leaf blight\" (PUN-0118); \"Citrus canker\" (PUN-0262); \"parawilt disorder\" (PUN-0073)",
      "[Insecta / Viral] \"Rice stem borers\" (PUN-0155); \"fall armyworm\" (PUN-0285); \"Tungro Virus\" [Viral] (IMD DCWC Manual, p. 10)"
    ]
  },
  "economic_threshold": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Actionable scouting or Economic Threshold Level (ETL) criterion that triggers chemical intervention (includes corpus LCC shade no. 4 criterion as listed in source table).",
    "values": [
      "more than 5% dead hearts (ETL)",
      "damage exceeds 5% level",
      "leaf damage reaches 10 percent (ETL)",
      "25% plants producing squares",
      "bollworm damage exceeds 5% of fruiting bodies",
      "LCC shade no 4 (6 of 10 leaves lighter)"
    ],
    "examples": [
      "[5% dead hearts / 10% leaf damage] \"fields showing more than 5% dead hearts (Economic Threshold Level, ETL)\" (PUN-0155); \"when the leaf damage reaches 10 percent (ETL)\" (PUN-0175)",
      "[25% squares / >5% fruiting bodies / LCC 4] \"when 25 % plants start producing squares\" + \"when bollworms damage exceeds 5% among freshly shed/intact fruiting bodies\" (PUN-0183); \"6 leaves out of 10 are lighter than shade no 4\" (PUN-0118)"
    ]
  },
  "occurrence_window": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (months)",
    "description": "Recurring seasonal month span during which a specific insect pest appears or causes peak crop damage.",
    "values": [
      "March–October (top borer)",
      "June–October (Gurdaspur borer)",
      "July–August (peak damage)",
      "July–October (stem borer)"
    ],
    "examples": [
      "[March–Oct / July–Aug] \"Top-borer: This pest appears from March to October and causes severe damage during July-August\" (PUN-0156)",
      "[June–Oct / July–Oct] \"Gurdaspur borer: This borer appears from June to October\" (PUN-0212); \"Rice stem borers... cause damage from July to October\" (PUN-0155)"
    ]
  },
  "risk_status": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Binary thumb-rule risk output from the IMD DCWC Pest & Disease Module after comparing weather forecasts against pest thresholds.",
    "values": [
      "No significant pest occurrence",
      "Potential pest occurrence"
    ],
    "examples": [
      "[DCWC Step 7] Decision output: Weather forecast crosses pest threshold? No -> \"No significant pest occurrence\" | Yes -> \"Potential pest occurrence\" (IMD DCWC Manual, p. 6)"
    ]
  },
  "texture_class": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Physical particle-size texture class of agricultural soil governing micronutrient risk and herbicide safety.",
    "values": [
      "light textured",
      "sandy loam",
      "loam",
      "clay"
    ],
    "examples": [
      "[light textured] \"In light textured soils in paddy-based system, the deficiency of manganese may appear\" (PUN-0004); \"Avoid the use of Shagun 21-11 and ACM-9 on light textured soils\" (PUN-0012)",
      "[sandy loam / loam / clay] Standard soil texture classes retained from FINAL_ENTITY_TABLE Row 26 for broader multi-state advisories."
    ]
  },
  "fertility_class": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Overall soil nutrient fertility status that determines basal NPK or amendment application rates.",
    "values": [
      "medium fertility",
      "deficient",
      "not stated"
    ],
    "examples": [
      "[medium fertility] \"In medium fertility soils, apply 55 kg DAP/acre at sowing to irrigated wheat\" (PUN-0001)",
      "[deficient] \"10 kg muriate of potash (only in deficient soils) per acre\" (PUN-0022); \"in sulphur deficient soils\" (PUN-0065)"
    ]
  },
  "chemistry_class": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Chemical/pH reaction class of soil influencing micronutrient availability (especially iron chlorosis in calcareous soils).",
    "values": [
      "calcareous",
      "acidic",
      "saline-alkali",
      "neutral/alkaline",
      "not stated"
    ],
    "examples": [
      "[calcareous] \"Iron deficiency may be observed both in the ratoan and plant crop on light textured and calcareous soils\" (PUN-0063)",
      "[acidic / saline-alkali / neutral] Broader chemical soil classes retained from FINAL_ENTITY_TABLE Row 26."
    ]
  },
  "water_status": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Water balance status derived in IMD DCWC by comparing observed rainfall against Actual Evapotranspiration (AET).",
    "values": [
      "Deficit",
      "Adequate",
      "Surplus"
    ],
    "examples": [
      "[Deficit / Adequate / Surplus] Crop Stage Specific Water Status: Rainfall vs. AET / PET -> Deficit / Adequate / Surplus (IMD DCWC Manual, pp. 4, 6, 11)"
    ]
  },
  "modality": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Directive polarity and execution phase of a management action — critical for separating positive advice from strict prohibitions.",
    "values": [
      "advised",
      "recommended",
      "continue",
      "start",
      "complete",
      "stop",
      "avoid",
      "do not"
    ],
    "examples": [
      "[advised / start / continue / complete] \"Farmers are advised to sow varieties...\" (PUN-0001); \"Start crushing/harvesting\" (PUN-0002); \"Continue sowing\" (PUN-0020); \"Complete the planting\" (PUN-0045)",
      "[stop / avoid / do not] \"Stop irrigating the crop two weeks before harvesting\" (PUN-0044); \"Avoid irrigation in sarson/raya\" (PUN-0014); \"Do not pond water in the field\" (PUN-0118)"
    ]
  },
  "trigger_condition": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Underlying condition or decision driver that prompts the advised agronomic management action.",
    "values": [
      "weather-based",
      "crop-stage-based",
      "threshold/ETL-based",
      "soil-condition-based",
      "calendar-based"
    ],
    "examples": [
      "[weather / calendar-based] \"Save the crop from frost by applying irrigation\" [weather] (PUN-0002); \"For wheat sown after 15th December\" [calendar] (PUN-0001)",
      "[stage / ETL / soil-based] \"at the boot stage of the crop\" [stage] (PUN-0071); \"showing more than 5% dead hearts (ETL)\" [ETL] (PUN-0155); \"In potassium deficient soils\" [soil] (PUN-0020)"
    ]
  },
  "measure_kind": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Semantic category explaining what physical or agronomic property a Measurement span quantifies.",
    "values": [
      "dose",
      "rate",
      "concentration",
      "row spacing",
      "depth",
      "carrier volume",
      "count",
      "threshold",
      "duration",
      "area",
      "seed rate"
    ],
    "examples": [
      "[dose / carrier / concentration] \"@ 1.5 litre per acre\" [dose] + \"200 litres of water\" [carrier volume] (PUN-0001); \"0.5% manganese sulphate\" [concentration] (PUN-0004)",
      "[spacing / depth / seed rate] \"40 kg seed per acre at 15 cm row spacing\" [seed rate / row spacing] (PUN-0243); \"20-25 cm deep trenches\" [depth] (PUN-0045)",
      "[count / threshold] \"4 sprays\" [count] (PUN-0064); \"more than 5% dead hearts (ETL)\" [threshold] (PUN-0155)"
    ]
  },
  "basis": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Denominator or normalization basis of a Measurement value (distinguishes per-unit rates from absolute measurements).",
    "values": [
      "per acre",
      "per tree",
      "per litre",
      "per kg seed",
      "per plant",
      "absolute"
    ],
    "examples": [
      "[per acre / per tree] \"55 kg DAP/acre\" (PUN-0001); \"25-50 kg/tree\" (PUN-0262)",
      "[per litre / per kg seed / absolute] \"10 mg per liter of water\" (PUN-0073); \"15 g/kg seed\" (PUN-0030); \"20-25 cm deep trenches\" [absolute] (PUN-0045)"
    ]
  },
  "admin_level": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Administrative or agro-climatic granularity of a geographic mention in advisories or IMD DCWC forecasts.",
    "values": [
      "State",
      "District",
      "Region/zone",
      "Sub-region",
      "Panchayat"
    ],
    "examples": [
      "[State / District] \"in entire state\" / \"Punjab\" (PUN-0020); \"Punjab Agricultural University, Ludhiana\" (PUN-0128); District-level DCWC selection (IMD DCWC Manual, p. 7)",
      "[Region / Sub-region / Panchayat] \"South-Western Punjab\", \"sub-mountainous districts\" (PUN-0020); \"humid areas\" (PUN-0023); \"Panchayat-level weather forecasts\" (IMD DCWC Manual, p. 2)"
    ]
  },
  "time_type": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Structural type of a temporal expression used for scheduling sowing, spraying, irrigation, or meteorological analysis.",
    "values": [
      "calendar date",
      "month",
      "fortnight",
      "week",
      "Standard Meteorological Week (SMW)",
      "sowing week",
      "duration",
      "relative-to-operation"
    ],
    "examples": [
      "[calendar / month / fortnight / week] \"15th December\" (PUN-0001); \"second fortnight of October\" (PUN-0052); \"4th week of November\" (PUN-0020)",
      "[duration / relative-to-operation] \"30-35 days after sowing\" (PUN-0012); \"two weeks before harvesting\" (PUN-0044); \"weekly intervals\" (PUN-0004)",
      "[SMW / sowing week] Select Sowing Week / Standard Meteorological Week (SMW) (IMD DCWC Manual, pp. 7–8, 12)"
    ]
  },
  "reference_event": {
    "kind": "enum",
    "kindLabel": "Fixed Dropdown (enum)",
    "description": "Agronomic anchor event relative to which a time offset or operational deadline is specified.",
    "values": [
      "after sowing",
      "before sowing",
      "at sowing",
      "before harvesting",
      "after harvesting",
      "after cutting",
      "after irrigation",
      "after spraying"
    ],
    "examples": [
      "[at / before / after sowing] \"at sowing\" (PUN-0001); \"before sowing\" (PUN-0023); \"within 2 days of sowing\" (PUN-0001); \"30-35 days after sowing\" (PUN-0012)",
      "[harvesting / cutting / spraying] \"two weeks before harvesting\" (PUN-0044); \"Soon after the harvesting\" (PUN-0002); \"two weeks after the cutting\" (PUN-0036); \"within 24 hours after spray\" (PUN-0117)"
    ]
  }
};

export const ENTITY_ALLOWED_ATTRIBUTES = {
  "Agri_Waste": [],
  "Agricultural infrastructure (AGFA)": [],
  "Agricultural machinery (AGEQ)": [],
  "Crop": [
    "crop_category",
    "season",
    "duration_class",
    "water_regime",
    "sowing_timeliness",
    "establishment_method",
    "role_in_system"
  ],
  "CropGrowthStage": [
    "phenology_basis",
    "deviation_from_normal",
    "days_after_sowing"
  ],
  "Cultivar (CUL)": [
    "release_institution",
    "suitability_regime",
    "recommended_area",
    "special_trait"
  ],
  "Disease": [
    "causal_agent_class",
    "economic_threshold",
    "occurrence_window",
    "risk_status"
  ],
  "Fertilizer": [
    "nutrient_grade",
    "dose_unit",
    "dose_basis",
    "application_method",
    "application_timing",
    "soil_condition_trigger",
    "substitution_rule"
  ],
  "Field_Area": [],
  "InsectPest": [
    "causal_agent_class",
    "economic_threshold",
    "occurrence_window",
    "risk_status"
  ],
  "Location (LOC)": [
    "admin_level"
  ],
  "Management Action": [
    "modality",
    "trigger_condition"
  ],
  "Measurement": [
    "unit",
    "measure_kind",
    "basis"
  ],
  "Money": [],
  "Natural_Disaster": [
    "hazard_type",
    "severity",
    "fog_class",
    "criterion_basis",
    "spatial_extent"
  ],
  "Organization (ORG)": [],
  "Other organisms (OTHER)": [],
  "Part": [],
  "Person": [],
  "Pesticide": [
    "formulation_type",
    "concentration",
    "dose_unit",
    "dose_basis",
    "carrier_water_volume",
    "application_method",
    "application_timing",
    "number_of_applications",
    "use_restriction"
  ],
  "Products (PRO)": [],
  "SeedOrPlantingMaterial": [],
  "Soil types (SOIL)": [
    "texture_class",
    "fertility_class",
    "chemistry_class",
    "water_status"
  ],
  "SoilNutrientElements": [],
  "Symptom": [],
  "Time (TIME)": [
    "time_type",
    "reference_event",
    "season"
  ],
  "Water bodies (WATBO)": [],
  "Weather": [
    "sky_condition",
    "observation_status",
    "forecast_horizon",
    "favourability",
    "expression",
    "intensity_class",
    "spatial_distribution",
    "probability_of_occurrence",
    "departure_from_normal",
    "accumulation_period",
    "humidity_type",
    "aggregation",
    "parameter",
    "value_form",
    "cardinal_value",
    "unit"
  ],
  "WeatherWarning": [
    "warning_level",
    "colour_code",
    "hazard_subject",
    "validity_period",
    "issuing_agency"
  ],
  "Weed": []
};

export const SUBTYPE_ALLOWED_ATTRIBUTES = {
  "Weather::WeatherCondition": [
    "observation_status",
    "forecast_horizon",
    "favourability"
  ],
  "Weather::Meteorological parameters > Rainfall": [
    "observation_status",
    "expression",
    "intensity_class",
    "spatial_distribution",
    "probability_of_occurrence",
    "departure_from_normal",
    "accumulation_period",
    "unit"
  ],
  "Weather::Meteorological parameters > Humidity": [
    "observation_status",
    "expression",
    "humidity_type",
    "aggregation",
    "unit"
  ],
  "Weather::Meteorological parameters > Temp": [
    "observation_status",
    "departure_from_normal",
    "parameter",
    "value_form",
    "unit"
  ],
  "Weather::Meteorological parameters > WindSpeed": [
    "observation_status",
    "value_form",
    "unit"
  ],
  "Weather::Meteorological parameters > WindDirection": [
    "expression",
    "value_form",
    "cardinal_value",
    "unit"
  ],
  "Weather::Meteorological parameters > CloudCover": [
    "sky_condition",
    "observation_status",
    "value_form",
    "unit"
  ],
  "Time (TIME)::Season": [
    "season",
    "time_type",
    "reference_event"
  ]
};

/**
 * Returns the ordered list of allowed attribute keys for a given entity type
 * and optional subcategory (including Level-2 paths like
 * "Meteorological parameters > Rainfall").
 */
export function getAllowedAttributes(entityType, subtype) {
  if (!entityType) return [];
  if (subtype) {
    const key = `${entityType}::${subtype}`;
    if (SUBTYPE_ALLOWED_ATTRIBUTES[key]) {
      return SUBTYPE_ALLOWED_ATTRIBUTES[key];
    }
  }
  // Bare Time (TIME) without Season subtype carries time_type and reference_event;
  // season / season_value applies specifically to Time (TIME) > Season.
  if (entityType === 'Time (TIME)' && !subtype) {
    return ['time_type', 'reference_event'];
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
 * (e.g., unit, expression, departure_from_normal, value_form, observation_status,
 * dose_unit, dose_basis, application_method, application_timing).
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
  if (s === FLAG_TEXT_PREFIX) return { flag: FLAG_TEXT_PREFIX, detail: '' };
  if (s.startsWith(`${FLAG_TEXT_PREFIX}:`)) {
    return {
      flag: FLAG_TEXT_PREFIX,
      detail: s.slice(FLAG_TEXT_PREFIX.length + 1).trim(),
    };
  }
  return { flag: '', detail: '' };
}

export function formatFlagTextValue(flag, detail = '') {
  if (!flag) return undefined;
  if (flag === 'none') return 'none';
  if (flag === FLAG_TEXT_PREFIX) {
    const cleanDetail = String(detail || '').trim();
    return cleanDetail ? `${FLAG_TEXT_PREFIX}: ${cleanDetail}` : FLAG_TEXT_PREFIX;
  }
  return undefined;
}

export function isValidAttributeValue(attrKey, val, entityType, subtype) {
  if (val === undefined || val === null || val === '') return false;
  const def = ATTRIBUTE_DEFINITIONS[attrKey];
  if (!def) return false;

  if (def.kind === 'numeric_percent') {
    if (typeof val === 'number') return Number.isFinite(val) && val >= 0;
    const s = String(val).trim();
    return NUMERIC_PERCENT_PATTERN.test(s);
  }

  if (def.kind === 'numeric_unit') {
    const s = String(val).trim();
    return NUMERIC_UNIT_PATTERN.test(s);
  }

  if (def.kind === 'flag_text') {
    const s = String(val).trim();
    return s === 'none' || s === FLAG_TEXT_PREFIX || s.startsWith(`${FLAG_TEXT_PREFIX}:`);
  }

  const options = getAttributeOptions(attrKey, entityType, subtype);
  if (!Array.isArray(options) || options.length === 0) return false;
  return options.includes(String(val));
}

export function parseAttributeValue(attrKey, val, entityType, subtype) {
  if (!isValidAttributeValue(attrKey, val, entityType, subtype)) return undefined;
  const def = ATTRIBUTE_DEFINITIONS[attrKey];
  if (def.kind === 'numeric_percent') {
    if (typeof val === 'number') return val;
    const s = String(val).trim();
    return s.endsWith('%') ? s : Number(s);
  }
  if (def.kind === 'numeric_unit') {
    return String(val).trim();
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
