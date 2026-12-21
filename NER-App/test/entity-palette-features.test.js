const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { JSDOM } = require('jsdom');

const FRONTEND = path.join(__dirname, '..', 'frontend');
const esbuild = require(path.join(FRONTEND, 'node_modules', 'esbuild'));

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ner-test-'));

function bundleModule(relPath, outName) {
  const out = path.join(tmpDir, outName);
  esbuild.buildSync({
    entryPoints: [path.join(FRONTEND, 'src', relPath)],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: out,
    loader: { '.jsx': 'jsx' },
    define: { 'import.meta.env': '{}' },
    nodePaths: [path.join(FRONTEND, 'node_modules')],
    logLevel: 'error',
  });
  return require(out);
}

const {
  ENTITY_TYPES,
  ENTITY_GROUPS,
  ENTITY_DESCRIPTIONS,
  ENTITY_SHORTCUTS,
  getTopEarlierAnnotations,
  getTopWordsByLabel,
  getTopWordsBySubtype,
  formatEntityLabel,
  formatSubtypeLabel,
} = bundleModule(path.join('utils', 'textUtils.jsx'), 'textUtils.cjs');

const {
  ENTITY_SUBTYPES,
  getEntitySubtypes,
  getEntityLeafSubtypes,
  getEntitySubtypeCount,
  INDEPENDENT_ENTITIES,
  SUBSUMED_ENTITY_TYPES,
} = bundleModule(path.join('utils', 'entitySubtypes.js'), 'entitySubtypes.cjs');

const {
  ATTRIBUTE_DEFINITIONS,
  ENTITY_ALLOWED_ATTRIBUTES,
  SUBTYPE_ALLOWED_ATTRIBUTES,
  getAllowedAttributes,
  getAttributeDescription,
  getAttributeOptions,
  isValidAttributeValue,
  parseAttributeValue,
  cleanAttributes,
  filterAttributesForEntity,
} = bundleModule(path.join('utils', 'entityAttributes.js'), 'entityAttributes.cjs');

const { CANONICAL_TYPES, normalizeLabel } = require(path.join(
  __dirname,
  '..',
  'backend',
  'src',
  'utils',
  'exportUtils'
));

let harnessBundlePath;
function getHarnessBundle() {
  if (harnessBundlePath) return harnessBundlePath;
  const hOut = path.join(tmpDir, 'harness.cjs');
  esbuild.buildSync({
    entryPoints: [path.join(__dirname, 'ui-harness.jsx')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: hOut,
    loader: { '.jsx': 'jsx' },
    define: { 'import.meta.env': '{}' },
    nodePaths: [path.join(FRONTEND, 'node_modules')],
    logLevel: 'error',
  });
  harnessBundlePath = hOut;
  return hOut;
}

function setupDom() {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>');
  Object.assign(global, {
    window: dom.window,
    document: dom.window.document,
    Node: dom.window.Node,
    HTMLElement: dom.window.HTMLElement,
    HTMLSelectElement: dom.window.HTMLSelectElement,
    HTMLInputElement: dom.window.HTMLInputElement,
    Event: dom.window.Event,
    MouseEvent: dom.window.MouseEvent,
    getComputedStyle: dom.window.getComputedStyle,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  global.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ ok: true, savedEntities: [], stats: {} }),
  });
  dom.window.URL.createObjectURL = () => 'blob:stub';
  dom.window.URL.revokeObjectURL = () => {};
  return dom;
}

test('all 30 active entities from FINAL_ENTITY_TABLE (1).docx are listed strictly alphabetically with verbatim descriptions and synced with backend', () => {
  assert.equal(ENTITY_TYPES.length, 30, 'Exactly 30 top-level entities from FINAL_ENTITY_TABLE (1).docx');
  assert.deepEqual(CANONICAL_TYPES, ENTITY_TYPES, 'Backend CANONICAL_TYPES matches frontend ENTITY_TYPES 1-to-1');

  for (const replaced of [
    'Natural Environment',
    'Meteorological Phenomenon',
    'Hydrological phenomena (HYDPH)',
    'Temperature (TEMP)',
    'Period (PER)',
    'Agricultural technologies (AGTE)',
    'Soil',
    'Quantity',
    'Other_Quantity',
    'Part (PART)',
  ]) {
    assert.ok(
      !ENTITY_TYPES.includes(replaced),
      `Replaced/subsumed entity "${replaced}" must not be a top-level entry in ENTITY_TYPES`
    );
  }

  for (const required of [
    'Weather',
    'WeatherWarning',
    'Natural_Disaster',
    'Measurement',
    'CropGrowthStage',
    'Management Action',
    'Soil types (SOIL)',
    'SoilNutrientElements',
    'SeedOrPlantingMaterial',
    'Part',
    'Location (LOC)',
    'Time (TIME)',
  ]) {
    assert.ok(ENTITY_TYPES.includes(required), `Required entity "${required}" is present`);
  }

  // Shortcuts must all map to valid active top-level entities
  ENTITY_SHORTCUTS.forEach(({ label }) => {
    assert.ok(ENTITY_TYPES.includes(label), `Shortcut label "${label}" is in ENTITY_TYPES`);
  });

  // Backend aliases normalize cleanly
  assert.equal(normalizeLabel('Period (PER)'), 'CropGrowthStage');
  assert.equal(normalizeLabel('Soil'), 'Soil types (SOIL)');
  assert.equal(normalizeLabel('Soil types'), 'Soil types (SOIL)');
  assert.equal(normalizeLabel('Cultivar'), 'Cultivar (CUL)');
  assert.equal(normalizeLabel('Agricultural technologies (AGTE)'), 'Management Action');
  assert.equal(normalizeLabel('Part (PART)'), 'Part');
  assert.equal(normalizeLabel('Location'), 'Location (LOC)');
  assert.equal(normalizeLabel('Time'), 'Time (TIME)');

  assert.deepEqual(
    [...ENTITY_TYPES].sort(),
    Object.keys(ENTITY_ALLOWED_ATTRIBUTES).sort(),
    'ENTITY_TYPES and ENTITY_ALLOWED_ATTRIBUTES must stay 100% synced'
  );

  const sortedByDisplay = [...ENTITY_TYPES].sort((a, b) =>
    formatEntityLabel(a).localeCompare(formatEntityLabel(b))
  );
  assert.deepEqual(ENTITY_TYPES, sortedByDisplay, 'ENTITY_TYPES must be strictly A-Z by displayed label');

  ENTITY_GROUPS.forEach((group) => {
    const labels = group.types.map((t) => formatEntityLabel(t));
    const sorted = [...labels].sort((a, b) => a.localeCompare(b));
    assert.deepEqual(labels, sorted, 'Entities in ENTITY_GROUPS must be sorted A-Z');
  });

  ENTITY_TYPES.forEach((type) => {
    const desc = ENTITY_DESCRIPTIONS[type];
    assert.ok(desc && desc.length > 5, `Missing description for entity type ${type}`);
  });

  // Spot-check verbatim descriptions from FINAL_ENTITY_TABLE (1).docx
  assert.equal(ENTITY_DESCRIPTIONS.Agri_Waste, 'Items of Agricultural wastes');
  assert.equal(
    ENTITY_DESCRIPTIONS['Cultivar (CUL)'],
    'Specific crop varieties, cultivars, or numbered breeding lines.'
  );
  assert.equal(
    ENTITY_DESCRIPTIONS['Soil types (SOIL)'],
    'Soil texture, classification, pH, and fertility properties.'
  );
  assert.equal(
    ENTITY_DESCRIPTIONS.SoilNutrientElements,
    'Soil nutrient elements only indicate words such as nitrogen, phosphorus, potassium, and trace elements.'
  );
  assert.equal(
    ENTITY_DESCRIPTIONS['Management Action'],
    'Agronomic, cultivation, fertilization, pest-control, and processing techniques.'
  );
  assert.equal(ENTITY_DESCRIPTIONS.Weed, 'Names of weeds');
});

test('all 9 hierarchical parents (incl. 3-level Weather) and 21 flat entities match FINAL_ENTITY_TABLE (1).docx (58 rows)', () => {
  const expectedParents = [
    'Crop',
    'Disease',
    'Fertilizer',
    'InsectPest',
    'Location (LOC)',
    'Measurement',
    'Pesticide',
    'Time (TIME)',
    'Weather',
  ];
  assert.deepEqual(Object.keys(ENTITY_SUBTYPES).sort(), expectedParents.sort());
  assert.equal(Object.keys(INDEPENDENT_ENTITIES).length, 21, '21 flat entities');
  assert.equal(
    Object.keys(ENTITY_SUBTYPES).length + Object.keys(INDEPENDENT_ENTITIES).length,
    30,
    '9 hierarchical + 21 flat = 30 top-level entities'
  );
  assert.equal(SUBSUMED_ENTITY_TYPES.size, 0, 'No hidden subsumed entities');

  assert.equal(getEntitySubtypeCount('Crop'), 3);
  assert.equal(getEntitySubtypeCount('Disease'), 5);
  assert.equal(getEntitySubtypeCount('Fertilizer'), 6);
  assert.equal(getEntitySubtypeCount('InsectPest'), 3);
  assert.equal(getEntitySubtypeCount('Location (LOC)'), 1);
  assert.equal(getEntitySubtypeCount('Measurement'), 2);
  assert.equal(getEntitySubtypeCount('Pesticide'), 7);
  assert.equal(getEntitySubtypeCount('Time (TIME)'), 1);
  assert.equal(getEntitySubtypeCount('Weather'), 7, 'Weather has WeatherCondition + 6 Meteorological parameters leaves');

  // Verify 3-level Weather hierarchy
  const weatherL1 = getEntitySubtypes('Weather');
  assert.deepEqual(
    weatherL1.map((s) => s.name),
    ['Meteorological parameters', 'WeatherCondition']
  );
  const metParams = weatherL1.find((s) => s.name === 'Meteorological parameters');
  assert.deepEqual(
    metParams.children.map((c) => c.name),
    ['CloudCover', 'Humidity', 'Rainfall', 'Temp', 'WindDirection', 'WindSpeed']
  );
  assert.deepEqual(
    getEntityLeafSubtypes('Weather').map((s) => s.fullName),
    [
      'Meteorological parameters > CloudCover',
      'Meteorological parameters > Humidity',
      'Meteorological parameters > Rainfall',
      'Meteorological parameters > Temp',
      'Meteorological parameters > WindDirection',
      'Meteorological parameters > WindSpeed',
      'WeatherCondition',
    ]
  );

  // Verify Measurement, Location (LOC), Time (TIME) Level-1 subtypes
  assert.deepEqual(getEntityLeafSubtypes('Measurement').map((s) => s.name), ['Other_Quantity', 'Quantity']);
  assert.deepEqual(getEntityLeafSubtypes('Location (LOC)').map((s) => s.name), ['District']);
  assert.deepEqual(getEntityLeafSubtypes('Time (TIME)').map((s) => s.name), ['Season']);

  // Symptom is flat in FINAL_ENTITY_TABLE (1).docx
  assert.deepEqual(getEntitySubtypes('Symptom'), []);
  assert.ok(INDEPENDENT_ENTITIES.Symptom);
  assert.ok(INDEPENDENT_ENTITIES.WeatherWarning);
  assert.ok(INDEPENDENT_ENTITIES.Natural_Disaster);
  assert.ok(INDEPENDENT_ENTITIES.SeedOrPlantingMaterial);
  assert.ok(INDEPENDENT_ENTITIES.SoilNutrientElements);
  assert.ok(INDEPENDENT_ENTITIES['Soil types (SOIL)']);

  // Verify formatSubtypeLabel displays hierarchy paths cleanly
  assert.equal(
    formatSubtypeLabel('Meteorological parameters > Rainfall'),
    'Meteorological parameters › Rainfall'
  );

  // Every subcategory leaf has a description
  for (const parent of expectedParents) {
    getEntityLeafSubtypes(parent).forEach((leaf) => {
      assert.ok(leaf.description && leaf.description.length > 5, `${parent} > ${leaf.fullName} has description`);
    });
  }
});

test('attribute schema is synced verbatim with Attributes_Table_Formatted.docx (67 attributes & scoped values)', () => {
  assert.equal(Object.keys(ATTRIBUTE_DEFINITIONS).length, 67, '67 attribute definitions synced with Attributes_Table_Formatted.docx');
  assert.equal(Object.keys(ENTITY_ALLOWED_ATTRIBUTES).length, 30, '30 active entities configured');
  assert.equal(Object.keys(SUBTYPE_ALLOWED_ATTRIBUTES).length, 8, '8 subtype-scoped attribute sets (7 Weather + Time > Season)');

  // Weather subtype scoping (including user edit: sky_condition is CloudCover-only)
  assert.deepEqual(getAllowedAttributes('Weather', 'WeatherCondition'), [
    'observation_status',
    'forecast_horizon',
    'favourability',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > CloudCover'), [
    'sky_condition',
    'observation_status',
    'value_form',
    'unit',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > Rainfall'), [
    'observation_status',
    'expression',
    'intensity_class',
    'spatial_distribution',
    'probability_of_occurrence',
    'departure_from_normal',
    'accumulation_period',
    'unit',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > Humidity'), [
    'observation_status',
    'expression',
    'humidity_type',
    'aggregation',
    'unit',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > Temp'), [
    'observation_status',
    'departure_from_normal',
    'parameter',
    'value_form',
    'unit',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > WindSpeed'), [
    'observation_status',
    'value_form',
    'unit',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > WindDirection'), [
    'expression',
    'value_form',
    'cardinal_value',
    'unit',
  ]);

  // Top-level weather warning, disaster, pesticide, fertilizer, crop, cultivar, stage, pest/disease, soil, action, measurement, location, time
  assert.deepEqual(getAllowedAttributes('WeatherWarning'), [
    'warning_level', 'colour_code', 'hazard_subject', 'validity_period', 'issuing_agency',
  ]);
  assert.deepEqual(getAllowedAttributes('Natural_Disaster'), [
    'hazard_type', 'severity', 'fog_class', 'criterion_basis', 'spatial_extent',
  ]);
  assert.deepEqual(getAllowedAttributes('Pesticide', 'Herbicide'), [
    'formulation_type', 'concentration', 'dose_unit', 'dose_basis',
    'carrier_water_volume', 'application_method', 'application_timing',
    'number_of_applications', 'use_restriction',
  ]);
  assert.deepEqual(getAllowedAttributes('Fertilizer', 'CompoundFertilizer'), [
    'nutrient_grade', 'dose_unit', 'dose_basis', 'application_method',
    'application_timing', 'soil_condition_trigger', 'substitution_rule',
  ]);
  assert.deepEqual(getAllowedAttributes('Crop', 'FieldCrop'), [
    'crop_category', 'season', 'duration_class', 'water_regime',
    'sowing_timeliness', 'establishment_method', 'role_in_system',
  ]);
  assert.deepEqual(getAllowedAttributes('Cultivar (CUL)'), [
    'release_institution', 'suitability_regime', 'recommended_area', 'special_trait',
  ]);
  assert.deepEqual(getAllowedAttributes('CropGrowthStage'), [
    'phenology_basis', 'deviation_from_normal', 'days_after_sowing',
  ]);
  assert.deepEqual(getAllowedAttributes('Disease', 'FungalDisease'), [
    'causal_agent_class', 'economic_threshold', 'occurrence_window', 'risk_status',
  ]);
  assert.deepEqual(getAllowedAttributes('InsectPest', 'InsectaPest'), [
    'causal_agent_class', 'economic_threshold', 'occurrence_window', 'risk_status',
  ]);
  assert.deepEqual(getAllowedAttributes('Soil types (SOIL)'), [
    'texture_class', 'fertility_class', 'chemistry_class', 'water_status',
  ]);
  assert.deepEqual(getAllowedAttributes('Management Action'), ['modality', 'trigger_condition']);
  assert.deepEqual(getAllowedAttributes('Measurement', 'Quantity'), ['unit', 'measure_kind', 'basis']);
  assert.deepEqual(getAllowedAttributes('Measurement', 'Other_Quantity'), ['unit', 'measure_kind', 'basis']);
  assert.deepEqual(getAllowedAttributes('Location (LOC)'), ['admin_level']);
  assert.deepEqual(getAllowedAttributes('Location (LOC)', 'District'), ['admin_level']);
  assert.deepEqual(getAllowedAttributes('Time (TIME)'), ['time_type', 'reference_event']);
  assert.deepEqual(getAllowedAttributes('Time (TIME)', 'Season'), ['season', 'time_type', 'reference_event']);

  // Entities with no attributes in Attributes_Table_Formatted.docx
  for (const unattributed of [
    'Agri_Waste', 'Agricultural infrastructure (AGFA)', 'Agricultural machinery (AGEQ)',
    'Field_Area', 'Money', 'Organization (ORG)', 'Other organisms (OTHER)',
    'Part', 'Person', 'Products (PRO)', 'SeedOrPlantingMaterial',
    'SoilNutrientElements', 'Symptom', 'Water bodies (WATBO)', 'Weed',
  ]) {
    assert.deepEqual(getAllowedAttributes(unattributed), [], `${unattributed} has no defined attributes`);
  }

  // Context-scoped dropdown options
  assert.deepEqual(getAttributeOptions('unit', 'Weather', 'Meteorological parameters > Temp'), ['°C', '°F']);
  assert.deepEqual(getAttributeOptions('unit', 'Weather', 'Meteorological parameters > Rainfall'), ['mm', 'cm']);
  assert.deepEqual(getAttributeOptions('unit', 'Weather', 'Meteorological parameters > WindDirection'), ['° (degree)']);
  assert.ok(getAttributeOptions('unit', 'Measurement', 'Quantity').includes('quintal'));
  assert.deepEqual(
    getAttributeOptions('observation_status', 'Weather', 'Meteorological parameters > CloudCover'),
    ['Observed', 'Forecast']
  );
  assert.deepEqual(
    getAttributeOptions('value_form', 'Weather', 'Meteorological parameters > WindDirection'),
    ['Single bearing', 'Range']
  );
  assert.deepEqual(getAttributeOptions('dose_unit', 'Pesticide', 'Insecticide'), ['ml', 'mL', 'g', 'kg', 'litre', 'litres']);
  assert.deepEqual(getAttributeOptions('dose_unit', 'Fertilizer', 'NitrogenFertilizer'), ['kg', 'tonnes', 'g', '%']);
  assert.ok(getAttributeOptions('dose_basis', 'Pesticide').includes('per kg seed'));
  assert.ok(!getAttributeOptions('dose_basis', 'Fertilizer').includes('per kg seed'));

  // Special non-enum kinds validation
  assert.equal(isValidAttributeValue('concentration', '18.5'), true);
  assert.equal(isValidAttributeValue('concentration', '39%'), true);
  assert.equal(isValidAttributeValue('concentration', 'abc'), false);
  assert.equal(parseAttributeValue('concentration', '18.5'), 18.5);
  assert.equal(parseAttributeValue('concentration', '39%'), '39%');

  assert.equal(isValidAttributeValue('days_after_sowing', '30–35 days'), true);
  assert.equal(isValidAttributeValue('days_after_sowing', '3 weeks'), true);
  assert.equal(isValidAttributeValue('days_after_sowing', 'sowing'), false);

  assert.equal(isValidAttributeValue('substitution_rule', 'none'), true);
  assert.equal(isValidAttributeValue('substitution_rule', 'has substitution rule'), true);
  assert.equal(isValidAttributeValue('substitution_rule', 'has substitution rule: SSP for DAP + 20 kg urea/acre'), true);
  assert.equal(isValidAttributeValue('substitution_rule', 'random text'), false);

  // Subtype-aware attribute pruning (e.g. Rainfall -> Temp drops Rainfall-only unit 'mm' and intensity_class, keeps observation_status)
  const pruned = filterAttributesForEntity(
    'Weather',
    { observation_status: 'Forecast', intensity_class: 'Heavy (64.5–115.5 mm)', unit: 'mm' },
    'Meteorological parameters > Temp'
  );
  assert.deepEqual(pruned.attributes, { observation_status: 'Forecast' });
  assert.equal(pruned.droppedCount, 2);

  // Every single attribute carries a valid kind and non-empty verbatim description
  for (const [attrKey, def] of Object.entries(ATTRIBUTE_DEFINITIONS)) {
    assert.ok(
      ['enum', 'numeric_percent', 'numeric_unit', 'flag_text'].includes(def.kind),
      `Attribute "${attrKey}" has supported kind`
    );
    assert.ok(
      typeof def.description === 'string' && def.description.length > 15,
      `Attribute "${attrKey}" carries verbatim description`
    );
    assert.equal(getAttributeDescription(attrKey), def.description);
    if (def.kind === 'enum') {
      assert.ok(Array.isArray(def.values) && def.values.length > 0, `Enum "${attrKey}" has options`);
    }
  }

  assert.equal(cleanAttributes({ water_regime: 'Irrigated', concentration: 18.5, empty: '', nil: null }).water_regime, 'Irrigated');
  assert.equal(cleanAttributes({ a: '', b: null }), undefined);
});

test('getTopWordsByLabel, getTopWordsBySubtype, and getTopEarlierAnnotations work with updated entity types & 3-level subtypes', () => {
  const ent = (text, label, extra = {}) => ({ text, label, ...extra });
  const segments = [
    { entities: [ent('wheat', 'Crop'), ent('Wheat', 'Crop'), ent('rice', 'Crop'), ent('DAP', 'Fertilizer')] },
    { entities: [ent('wheat', 'Crop'), ent('maize', 'Crop'), ent('gram', 'Crop'), ent('bajra', 'Crop'), ent('jowar', 'Crop')] },
    { entities: [ent('rice', 'Crop'), ent('cotton', 'Crop', { status: 'deleted' })] },
  ];
  const top = getTopWordsByLabel(segments, 5);
  assert.equal(top.Crop.length, 5);
  assert.deepEqual(top.Crop.slice(0, 2), [{ text: 'wheat', count: 3 }, { text: 'rice', count: 2 }]);

  const subTop = getTopWordsBySubtype([
    {
      entities: [
        { text: 'rainfall', label: 'Weather', subtype: 'Meteorological parameters > Rainfall' },
        { text: 'Rainfall', label: 'Weather', subtype: 'Meteorological parameters > Rainfall' },
        { text: 'rains', label: 'Weather', subtype: 'Meteorological parameters > Rainfall' },
      ],
    },
  ], 5);
  assert.equal(subTop['Weather::Meteorological parameters > Rainfall'][0].count, 2);

  const preds = getTopEarlierAnnotations('wheat', { segments }, []);
  assert.equal(preds[0].label, 'Crop');
});

test('UI renders all 30 entities A-Z, 3-level Weather dropdown, scoped attributes, and hover tooltips', async (t) => {
  const dom = setupDom();
  require(getHarnessBundle());
  const mounted = await globalThis.__mount('tagged');
  t.after(() => mounted.unmount?.());

  const palette = [...mounted.host.querySelectorAll('aside')].find((a) =>
    a.textContent.includes('Entity labels')
  );
  assert.ok(palette, 'Entity labels sidebar must be present');

  const cardButtons = [...palette.querySelectorAll('[data-entity-card]')];
  assert.equal(cardButtons.length, 30, 'All 30 active entity cards render');
  const renderedTypes = cardButtons.map((b) => b.getAttribute('data-entity-card'));
  const expectedOrder = [...ENTITY_TYPES].sort((a, b) =>
    formatEntityLabel(a).localeCompare(formatEntityLabel(b))
  );
  assert.deepEqual(renderedTypes, expectedOrder, 'Rendered entity cards are strictly alphabetical A-Z');

  // Dropdown toggles render exclusively for the 9 hierarchical parents
  const toggles = [...palette.querySelectorAll('[data-subtype-toggle]')].map((b) =>
    b.getAttribute('data-subtype-toggle')
  );
  assert.deepEqual(
    toggles.sort(),
    [
      'Crop',
      'Disease',
      'Fertilizer',
      'InsectPest',
      'Location (LOC)',
      'Measurement',
      'Pesticide',
      'Time (TIME)',
      'Weather',
    ],
    'Dropdown toggles exist only on the 9 hierarchical parents'
  );

  // Open Weather dropdown and verify Level-2 Meteorological parameters starts collapsed until dropdown arrow is clicked
  await globalThis.__act(async () => {
    palette.querySelector('[data-subtype-toggle="Weather"]').click();
  });
  const weatherDropdown = palette.querySelector('[data-testid="subtype-dropdown-Weather"]');
  assert.ok(weatherDropdown, 'Weather subcategory dropdown opens');
  const metGroupToggle = weatherDropdown.querySelector('[data-subtype-group-toggle="Meteorological parameters"]');
  assert.ok(metGroupToggle, 'Level-1 Meteorological parameters dropdown toggle renders');
  assert.equal(metGroupToggle.getAttribute('aria-expanded'), 'false', 'Level-2 subtypes are collapsed by default');
  assert.equal(
    Boolean(weatherDropdown.querySelector('[data-subtype-option="Meteorological parameters > Rainfall"]')),
    false,
    'Level-2 subtypes stay hidden until dropdown arrow is clicked'
  );
  assert.ok(weatherDropdown.querySelector('[data-subtype-option="WeatherCondition"]'), 'WeatherCondition leaf renders');

  // Click Meteorological parameters dropdown arrow to expand the 6 Level-2 leaves
  await globalThis.__act(async () => {
    metGroupToggle.click();
  });
  assert.equal(
    weatherDropdown.querySelector('[data-subtype-group-toggle="Meteorological parameters"]').getAttribute('aria-expanded'),
    'true',
    'Level-2 group expands on click'
  );
  for (const leaf of ['CloudCover', 'Humidity', 'Rainfall', 'Temp', 'WindDirection', 'WindSpeed']) {
    assert.ok(
      weatherDropdown.querySelector(`[data-subtype-option="Meteorological parameters > ${leaf}"]`),
      `Level-2 leaf ${leaf} renders after clicking Meteorological parameters dropdown`
    );
  }

  // Click again to collapse cleanly
  await globalThis.__act(async () => {
    weatherDropdown.querySelector('[data-subtype-group-toggle="Meteorological parameters"]').click();
  });
  assert.equal(
    Boolean(weatherDropdown.querySelector('[data-subtype-option="Meteorological parameters > Rainfall"]')),
    false,
    'Level-2 subtypes collapse again on second click'
  );

  // Close Weather dropdown and click "wheat" (Crop) in passage to test selected card styling and Attributes panel
  const taggedSpan = [...mounted.host.querySelectorAll('[data-start][data-end]')].find(
    (el) => el.textContent.trim().toLowerCase() === 'wheat'
  );
  assert.ok(taggedSpan, 'Tagged wheat span exists in passage');
  await globalThis.__act(async () => {
    taggedSpan.click();
  });

  // Selected entity card scales up with tinted background & thicker border, with no tick icon
  const selectedCropBtn = palette.querySelector('[data-entity-card="Crop"]');
  const selectedCropWrap = palette.querySelector('[data-entity-card-wrap="Crop"]');
  assert.equal(selectedCropBtn.getAttribute('data-entity-current'), 'true', 'Focused Crop card is marked current');
  assert.equal(Boolean(selectedCropBtn.querySelector('svg')), false, 'Selected entity card renders no tick icon');
  assert.ok(selectedCropWrap.className.includes('scale-[1.03]'), 'Selected entity card scales up');
  assert.ok(selectedCropWrap.className.includes('border-2'), 'Selected entity card increases border width');
  assert.ok(selectedCropWrap.style.backgroundColor, 'Selected entity card applies tinted background');
  assert.ok(selectedCropWrap.style.borderColor, 'Selected entity card applies entity border color');

  const attrTab = palette.querySelector('[data-testid="tab-entity-attributes"]');
  assert.ok(attrTab, 'Attributes tab appears when a tagged span is focused');
  await globalThis.__act(async () => {
    attrTab.click();
  });

  const attrPanel = palette.querySelector('[data-testid="entity-attributes-panel"]');
  assert.ok(attrPanel, 'Attributes panel renders');
  const attrInputs = [...attrPanel.querySelectorAll('[data-attr-input]')];
  assert.equal(attrInputs.length, getAllowedAttributes('Crop').length, 'All 7 Crop attributes render');

  // Hovering an attribute name shows its verbatim description tooltip
  const waterRegimeLabel = attrPanel.querySelector('[data-attr-label="water_regime"]');
  await globalThis.__act(async () => {
    waterRegimeLabel.dispatchEvent(new dom.window.MouseEvent('mouseover', { bubbles: true }));
  });
  const tooltip = palette.querySelector('[data-testid="attribute-tooltip"]');
  assert.ok(tooltip);
  assert.equal(tooltip.textContent, getAttributeDescription('water_regime'));

  await globalThis.__act(async () => {
    waterRegimeLabel.dispatchEvent(new dom.window.MouseEvent('mouseout', { bubbles: true }));
  });
  assert.equal(palette.querySelector('[data-testid="attribute-tooltip"]'), null);

  // Select "Irrigated" for water_regime
  const nativeSelectSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLSelectElement.prototype,
    'value'
  ).set;
  const waterRegimeSelect = attrPanel.querySelector('[data-attr-input="water_regime"]');
  await globalThis.__act(async () => {
    nativeSelectSetter.call(waterRegimeSelect, 'Irrigated');
    waterRegimeSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  assert.equal(attrPanel.querySelector('[data-attr-input="water_regime"]').value, 'Irrigated');

  // Inline relabel via LabelPicker to Weather > Meteorological parameters > Rainfall
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="attributes-change-type-btn"]').click();
  });
  const picker = dom.window.document.body.querySelector('[data-testid="span-label-picker"]');
  assert.ok(picker, 'LabelPicker opens');

  // Searching "weather" keeps Meteorological parameters collapsed; searching "rain" auto-expands it
  const pickerInputSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLInputElement.prototype,
    'value'
  ).set;
  const pickerSearch = picker.querySelector('input[type="text"]');
  await globalThis.__act(async () => {
    pickerInputSetter.call(pickerSearch, 'weather');
    pickerSearch.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  assert.equal(
    Boolean(picker.querySelector('[data-picker-subtype="Weather::Meteorological parameters > Rainfall"]')),
    false,
    'Searching "weather" keeps Meteorological parameters collapsed'
  );
  await globalThis.__act(async () => {
    pickerInputSetter.call(pickerSearch, 'rain');
    pickerSearch.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  assert.ok(
    picker.querySelector('[data-picker-subtype="Weather::Meteorological parameters > Rainfall"]'),
    'Searching "rain" auto-expands Meteorological parameters to reveal Rainfall'
  );
  await globalThis.__act(async () => {
    pickerInputSetter.call(pickerSearch, '');
    pickerSearch.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });

  await globalThis.__act(async () => {
    picker.querySelector('[data-picker-expand="Weather"]').click();
  });
  // Level-2 Meteorological parameters starts collapsed in LabelPicker too until toggled
  assert.equal(
    Boolean(picker.querySelector('[data-picker-subtype="Weather::Meteorological parameters > Rainfall"]')),
    false,
    'Level-2 options stay collapsed inside LabelPicker until Meteorological parameters dropdown is clicked'
  );
  await globalThis.__act(async () => {
    picker.querySelector('[data-picker-group-expand="Weather::Meteorological parameters"]').click();
  });
  const rainfallOpt = picker.querySelector('[data-picker-subtype="Weather::Meteorological parameters > Rainfall"]');
  assert.ok(rainfallOpt, 'Level-2 Rainfall option appears after clicking Meteorological parameters toggle');
  await globalThis.__act(async () => {
    rainfallOpt.click();
  });

  // Verify Weather > Meteorological parameters > Rainfall attributes & Rainfall-scoped unit options (mm, cm)
  assert.ok(
    palette.querySelector('[data-testid="attributes-change-type-btn"]').textContent.includes('Meteorological parameters › Rainfall')
  );
  const unitSelect = palette.querySelector('[data-attr-input="unit"]');
  const unitOptions = [...unitSelect.querySelectorAll('option')].map((o) => o.value).filter(Boolean);
  assert.deepEqual(unitOptions, ['mm', 'cm'], 'Rainfall unit dropdown is scoped strictly to mm, cm');

  // Set observation_status = Forecast and unit = mm, then switch subtype to Temp -> keeps Forecast, prunes unit = mm!
  await globalThis.__act(async () => {
    nativeSelectSetter.call(palette.querySelector('[data-attr-input="observation_status"]'), 'Forecast');
    palette.querySelector('[data-attr-input="observation_status"]').dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  await globalThis.__act(async () => {
    nativeSelectSetter.call(palette.querySelector('[data-attr-input="unit"]'), 'mm');
    palette.querySelector('[data-attr-input="unit"]').dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });

  // Switch subtype to Weather > Meteorological parameters > Temp
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="attributes-change-type-btn"]').click();
  });
  const picker2 = dom.window.document.body.querySelector('[data-testid="span-label-picker"]');
  await globalThis.__act(async () => {
    picker2.querySelector('[data-picker-subtype="Weather::Meteorological parameters > Temp"]').click();
  });

  assert.equal(
    palette.querySelector('[data-attr-input="observation_status"]').value,
    'Forecast',
    'Compatible observation_status preserved across Weather Level-2 subtype switch'
  );
  assert.equal(
    palette.querySelector('[data-attr-input="unit"]').value,
    '',
    'Incompatible Rainfall unit "mm" pruned when switching to Temp'
  );
  const tempUnitOptions = [...palette.querySelector('[data-attr-input="unit"]').querySelectorAll('option')]
    .map((o) => o.value)
    .filter(Boolean);
  assert.deepEqual(tempUnitOptions, ['°C', '°F'], 'Temp unit dropdown is scoped strictly to °C, °F');
});

test('special attribute inputs (concentration, days_after_sowing, substitution_rule) validate and persist cleanly in UI', async (t) => {
  const dom = setupDom();
  require(getHarnessBundle());
  const mounted = await globalThis.__mount('tagged');
  t.after(() => mounted.unmount?.());

  const palette = [...mounted.host.querySelectorAll('aside')].find((a) =>
    a.textContent.includes('Entity labels')
  );
  const taggedSpan = [...mounted.host.querySelectorAll('[data-start][data-end]')].find(
    (el) => el.textContent.trim().toLowerCase() === 'wheat'
  );
  await globalThis.__act(async () => {
    taggedSpan.click();
  });

  const inputSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLInputElement.prototype,
    'value'
  ).set;
  const selectSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLSelectElement.prototype,
    'value'
  ).set;

  // 1. Pesticide -> concentration (Numeric + %)
  await globalThis.__act(async () => {
    palette.querySelector('[data-entity-card="Pesticide"]').click();
  });
  const concInput = palette.querySelector('[data-attr-input="concentration"]');
  assert.equal(concInput.tagName, 'INPUT');
  assert.equal(concInput.getAttribute('data-attr-kind'), 'numeric_percent');
  await globalThis.__act(async () => {
    inputSetter.call(concInput, '18.5');
    concInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  assert.equal(palette.querySelector('[data-attr-input="concentration"]').value, '18.5');
  await globalThis.__act(async () => {
    inputSetter.call(concInput, 'bad');
    concInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  await globalThis.__act(async () => {
    concInput.dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }));
  });
  assert.ok(palette.querySelector('[role="alert"]'), 'Invalid concentration shows accessible validation alert');

  // 2. CropGrowthStage -> days_after_sowing (Numeric + unit)
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="tab-entity-labels"]').click();
  });
  await globalThis.__act(async () => {
    palette.querySelector('[data-entity-card="CropGrowthStage"]').click();
  });
  const dasInput = palette.querySelector('[data-attr-input="days_after_sowing"]');
  assert.equal(dasInput.tagName, 'INPUT');
  assert.equal(dasInput.getAttribute('data-attr-kind'), 'numeric_unit');
  await globalThis.__act(async () => {
    inputSetter.call(dasInput, '30–35 days');
    dasInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  assert.equal(palette.querySelector('[data-attr-input="days_after_sowing"]').value, '30–35 days');

  // 3. Fertilizer -> substitution_rule (Free text + flag)
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="tab-entity-labels"]').click();
  });
  await globalThis.__act(async () => {
    palette.querySelector('[data-entity-card="Fertilizer"]').click();
  });
  const subSelect = palette.querySelector('[data-attr-input="substitution_rule"]');
  assert.equal(subSelect.tagName, 'SELECT');
  assert.equal(subSelect.getAttribute('data-attr-kind'), 'flag_text');
  assert.equal(palette.querySelector('[data-attr-detail="substitution_rule"]'), null);
  await globalThis.__act(async () => {
    selectSetter.call(subSelect, 'has substitution rule');
    subSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  const subDetail = palette.querySelector('[data-attr-detail="substitution_rule"]');
  assert.ok(subDetail, 'Conditional free-text detail input appears when flag is "has substitution rule"');
  await globalThis.__act(async () => {
    inputSetter.call(subDetail, 'SSP for DAP + 20 kg urea/acre');
    subDetail.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  assert.equal(palette.querySelector('[data-attr-detail="substitution_rule"]').value, 'SSP for DAP + 20 kg urea/acre');
});

test('backend exports preserve 3-level Weather subtype, optional attributes, and metadata_entities cleanly', () => {
  const { buildAnnotatedRecords, buildValidatedRecords } = require(path.join(
    __dirname,
    '..',
    'backend',
    'src',
    'services',
    'datasetBuilder'
  ));

  const annDoc = {
    _id: 'attr-ann',
    kind: 'annotate',
    segments: [
      {
        index: 0,
        section: 'WHEAT (Tillering)',
        text: 'Expected rainfall in next 3-4 days for wheat crop.',
        nerStatus: 'done',
        sourceRecord: { section: 'WHEAT (Tillering)', text: 'Expected rainfall in next 3-4 days for wheat crop.' },
        entities: [
          {
            text: 'WHEAT',
            label: 'Crop',
            subtype: 'FieldCrop',
            field: 'metadata',
            start: 0,
            end: 5,
            confidence: 1,
            status: 'approved',
            source: 'human',
            isManual: true,
          },
          {
            text: 'Tillering',
            label: 'CropGrowthStage',
            field: 'metadata',
            start: 7,
            end: 16,
            confidence: 1,
            status: 'approved',
            source: 'human',
            isManual: true,
          },
          {
            text: 'rainfall',
            label: 'Weather',
            subtype: 'Meteorological parameters > Rainfall',
            attributes: { observation_status: 'Forecast', expression: 'Qualitative mention' },
            start: 9,
            end: 17,
            confidence: 1,
            status: 'approved',
            source: 'human',
            isManual: true,
          },
          {
            text: 'wheat',
            label: 'Crop',
            subtype: 'FieldCrop',
            attributes: { water_regime: 'Irrigated', sowing_timeliness: 'Timely sown' },
            start: 39,
            end: 44,
            confidence: 1,
            status: 'approved',
            source: 'human',
            isManual: true,
          },
        ],
      },
    ],
  };

  const annRecord = buildAnnotatedRecords([annDoc], {}).records[0];
  assert.equal(annRecord.entities.length, 2);
  assert.equal(annRecord.entities[0].type, 'Weather');
  assert.equal(annRecord.entities[0].subtype, 'Meteorological parameters > Rainfall');
  assert.deepEqual(annRecord.entities[0].attributes, {
    observation_status: 'Forecast',
    expression: 'Qualitative mention',
  });
  assert.equal(annRecord.entities[1].type, 'Crop');
  assert.equal(annRecord.entities[1].subtype, 'FieldCrop');
  assert.deepEqual(annRecord.entities[1].attributes, {
    water_regime: 'Irrigated',
    sowing_timeliness: 'Timely sown',
  });
  assert.equal(annRecord.metadata_entities.length, 2);
  assert.equal(annRecord.metadata_entities[1].type, 'CropGrowthStage');

  const valDoc = {
    ...annDoc,
    kind: 'validate',
    segments: [
      {
        ...annDoc.segments[0],
        nerStatus: 'provided',
        sourceRecord: { ...annDoc.segments[0].sourceRecord, entities: [] },
        entities: annDoc.segments[0].entities.map((e) => ({ ...e, validationStatus: 'added' })),
      },
    ],
  };

  const valRecord = buildValidatedRecords([valDoc]).records[0];
  assert.equal(valRecord.entities[0].type, 'Weather');
  assert.equal(valRecord.entities[0].subtype, 'Meteorological parameters > Rainfall');
  assert.deepEqual(valRecord.entities[0].attributes, {
    observation_status: 'Forecast',
    expression: 'Qualitative mention',
  });
  assert.equal(valRecord.metadata_entities.length, 2);
});
