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

test('all 29 active entities from FINAL_ENTITY_TABLE (1)_with_references.docx are listed strictly alphabetically with verbatim descriptions and synced with backend', () => {
  assert.equal(ENTITY_TYPES.length, 29, 'Exactly 29 top-level entities from FINAL_ENTITY_TABLE (1)_with_references.docx');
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
    'Natural_Disaster',
    'WeatherWarning',
  ]) {
    assert.ok(
      !ENTITY_TYPES.includes(replaced),
      `Replaced/subsumed entity "${replaced}" must not be a top-level entry in ENTITY_TYPES`
    );
  }

  for (const required of [
    'Weather',
    'Weather Risk',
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
  assert.equal(normalizeLabel('Management Action (AGTE)'), 'Management Action');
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

  assert.equal(ENTITY_GROUPS.length, 6, 'ENTITY_GROUPS defines 6 annotator-friendly categories');
  const groupedAll = ENTITY_GROUPS.flatMap((g) => g.types);
  assert.equal(groupedAll.length, 29, 'All 29 entities are assigned to exactly one category');
  assert.deepEqual(
    [...groupedAll].sort(),
    [...ENTITY_TYPES].sort(),
    'ENTITY_GROUPS covers every canonical entity without duplicates or omissions'
  );
  ENTITY_GROUPS.forEach((group) => {
    const labels = group.types.map((t) => formatEntityLabel(t));
    const sorted = [...labels].sort((a, b) => a.localeCompare(b));
    assert.deepEqual(labels, sorted, `Entities in ${group.name} must be sorted A-Z`);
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

test('all 10 hierarchical parents (incl. 3-level Weather and Weather Risk) and 19 flat entities match FINAL_ENTITY_TABLE (1)_with_references.docx (58 rows)', () => {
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
    'Weather Risk',
  ];
  assert.deepEqual(Object.keys(ENTITY_SUBTYPES).sort(), expectedParents.sort());
  assert.equal(Object.keys(INDEPENDENT_ENTITIES).length, 19, '19 flat entities');
  assert.equal(
    Object.keys(ENTITY_SUBTYPES).length + Object.keys(INDEPENDENT_ENTITIES).length,
    29,
    '10 hierarchical + 19 flat = 29 top-level entities'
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
  assert.equal(getEntitySubtypeCount('Weather Risk'), 2, 'Weather Risk has Natural_Disaster and WeatherWarning');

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

  // Symptom is flat in FINAL_ENTITY_TABLE (1)_with_references.docx
  assert.deepEqual(getEntitySubtypes('Symptom'), []);
  assert.ok(INDEPENDENT_ENTITIES.Symptom);
  assert.deepEqual(
    getEntityLeafSubtypes('Weather Risk').map((s) => s.name),
    ['Natural_Disaster', 'WeatherWarning']
  );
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

test('attribute schema is synced verbatim with Attribute.docx (15 pure contextual attributes)', () => {
  assert.equal(
    Object.keys(ATTRIBUTE_DEFINITIONS).length,
    15,
    '15 pure contextual attribute definitions synced with Attribute.docx'
  );
  assert.equal(Object.keys(ENTITY_ALLOWED_ATTRIBUTES).length, 29, '29 active entities configured');
  assert.equal(
    Object.keys(SUBTYPE_ALLOWED_ATTRIBUTES).length,
    9,
    '9 subtype-scoped attribute sets (7 Weather + 2 Weather Risk)'
  );

  // Weather subtype scoping (pure contextual attributes only; Temp/WindDirection/CloudCover have none)
  assert.deepEqual(getAllowedAttributes('Weather', 'WeatherCondition'), [
    'intensity',
    'certainty',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > CloudCover'), []);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > Rainfall'), [
    'intensity',
    'certainty',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > Humidity'), [
    'intensity',
    'certainty',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > Temp'), []);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > WindSpeed'), [
    'intensity',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather', 'Meteorological parameters > WindDirection'), []);

  // Top-level & subtype-specific entity attribute assignments
  assert.deepEqual(getAllowedAttributes('Weather Risk', 'WeatherWarning'), ['severity', 'certainty']);
  assert.deepEqual(getAllowedAttributes('Weather Risk', 'Natural_Disaster'), ['intensity', 'severity', 'certainty']);
  assert.deepEqual(getAllowedAttributes('Pesticide', 'Herbicide'), [
    'application_timing', 'application_sequence',
  ]);
  assert.deepEqual(getAllowedAttributes('Fertilizer', 'CompoundFertilizer'), [
    'application_sequence',
  ]);
  assert.deepEqual(getAllowedAttributes('Crop', 'FieldCrop'), [
    'sowing_window', 'water_regime', 'crop_subtype', 'maturity_group', 'planting_cycle',
  ]);
  assert.deepEqual(getAllowedAttributes('Cultivar (CUL)'), [
    'sowing_window', 'water_regime', 'crop_subtype', 'maturity_group',
  ]);
  assert.deepEqual(getAllowedAttributes('SeedOrPlantingMaterial'), [
    'severity', 'sowing_window', 'crop_subtype', 'moisture_state',
  ]);
  assert.deepEqual(getAllowedAttributes('Disease', 'FungalDisease'), [
    'severity', 'certainty',
  ]);
  assert.deepEqual(getAllowedAttributes('Disease', 'OtherDisease'), [
    'severity', 'certainty',
  ]);
  assert.deepEqual(getAllowedAttributes('InsectPest', 'InsectaPest'), [
    'severity', 'certainty',
  ]);
  assert.deepEqual(getAllowedAttributes('Symptom'), ['severity', 'certainty']);
  assert.deepEqual(getAllowedAttributes('Part'), ['severity']);
  assert.deepEqual(getAllowedAttributes('Weed'), ['severity']);
  assert.deepEqual(getAllowedAttributes('Soil types (SOIL)'), [
    'soil_property', 'moisture_state',
  ]);
  assert.deepEqual(getAllowedAttributes('SoilNutrientElements'), [
    'application_sequence',
  ]);
  assert.deepEqual(getAllowedAttributes('Management Action'), [
    'modality', 'intensity', 'application_sequence',
  ]);
  assert.deepEqual(getAllowedAttributes('Measurement', 'Quantity'), ['measurement_type']);
  assert.deepEqual(getAllowedAttributes('Measurement', 'Other_Quantity'), ['measurement_type']);
  assert.deepEqual(getAllowedAttributes('Field_Area'), ['water_regime', 'moisture_state']);
  assert.deepEqual(getAllowedAttributes('Products (PRO)'), ['moisture_state']);
  assert.deepEqual(getAllowedAttributes('Agri_Waste'), ['moisture_state']);
  assert.deepEqual(getAllowedAttributes('Agricultural infrastructure (AGFA)'), ['moisture_state']);
  assert.deepEqual(getAllowedAttributes('Water bodies (WATBO)'), ['moisture_state']);
  assert.deepEqual(getAllowedAttributes('Location (LOC)'), []);
  assert.deepEqual(getAllowedAttributes('Location (LOC)', 'District'), []);
  assert.deepEqual(getAllowedAttributes('Time (TIME)'), ['time_role']);
  assert.deepEqual(getAllowedAttributes('Time (TIME)', 'Season'), ['time_role']);

  // Removed relation-overlapping, backend-derived, KB-lookup, and sparse attributes
  for (const removed of [
    'weather_state',
    'value',
    'min',
    'max',
    'unit',
    'per_unit',
    'recommended_area',
    'application_method',
    'trigger_condition',
    'use_restriction',
    'reference_event',
    'establishment_method',
    'substitution_rule',
    'carrier_medium',
    'nutrient_element',
    'formulation_type',
    'concentration',
    'admin_level',
    'pesticide_origin',
    'hazard_type',
    'weed_type',
    'resistance_trait',
    'life_stage',
    'behavior_resistance',
    'functional_role',
    'favourability',
    'season',
    'causal_agent_class',
  ]) {
    assert.equal(ATTRIBUTE_DEFINITIONS[removed], undefined, `Removed attribute "${removed}" is absent`);
  }

  // Entities with no manual contextual attributes in Attribute.docx
  for (const unattributed of [
    'Agricultural machinery (AGEQ)',
    'CropGrowthStage',
    'Location (LOC)',
    'Money',
    'Organization (ORG)',
    'Other organisms (OTHER)',
    'Person',
  ]) {
    assert.deepEqual(getAllowedAttributes(unattributed), [], `${unattributed} has no defined manual attributes`);
  }

  // Subtype-aware attribute pruning: Weather Risk (Natural_Disaster -> WeatherWarning) keeps severity & certainty, drops intensity
  const prunedRisk = filterAttributesForEntity(
    'Weather Risk',
    { intensity: 'heavy', severity: 'severe', certainty: 'expected' },
    'WeatherWarning'
  );
  assert.deepEqual(prunedRisk.attributes, { severity: 'severe', certainty: 'expected' });
  assert.equal(prunedRisk.droppedCount, 1);

  // Subtype-aware attribute pruning: Rainfall -> WindSpeed keeps intensity, drops certainty
  const prunedRainToWind = filterAttributesForEntity(
    'Weather',
    { intensity: 'heavy', certainty: 'expected' },
    'Meteorological parameters > WindSpeed'
  );
  assert.deepEqual(prunedRainToWind.attributes, { intensity: 'heavy' });
  assert.equal(prunedRainToWind.droppedCount, 1);

  // Subtype-aware attribute pruning: Rainfall -> Temp drops all contextual attributes
  const prunedRainToTemp = filterAttributesForEntity(
    'Weather',
    { intensity: 'heavy', certainty: 'expected' },
    'Meteorological parameters > Temp'
  );
  assert.equal(prunedRainToTemp.attributes, undefined);
  assert.equal(prunedRainToTemp.droppedCount, 2);

  // Every single attribute is a fixed enum dropdown with non-empty verbatim description & options
  for (const [attrKey, def] of Object.entries(ATTRIBUTE_DEFINITIONS)) {
    assert.equal(def.kind, 'enum', `Attribute "${attrKey}" is Fixed Dropdown (enum)`);
    assert.ok(
      typeof def.description === 'string' && def.description.length > 15,
      `Attribute "${attrKey}" carries verbatim description`
    );
    assert.equal(getAttributeDescription(attrKey), def.description);
    assert.ok(Array.isArray(def.values) && def.values.length > 0, `Enum "${attrKey}" has options`);
    assert.deepEqual(getAttributeOptions(attrKey), def.values);
    assert.equal(isValidAttributeValue(attrKey, def.values[0]), true);
    assert.equal(parseAttributeValue(attrKey, def.values[0]), def.values[0]);
    assert.equal(isValidAttributeValue(attrKey, '__invalid__'), false);
  }

  assert.equal(cleanAttributes({ water_regime: 'irrigated', empty: '', nil: null }).water_regime, 'irrigated');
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
  assert.equal(cardButtons.length, 29, 'All 29 active entity cards render across categorized groups');
  const renderedTypes = cardButtons.map((b) => b.getAttribute('data-entity-card'));
  const expectedOrder = ENTITY_GROUPS.flatMap((g) =>
    [...g.types].sort((a, b) => formatEntityLabel(a).localeCompare(formatEntityLabel(b)))
  );
  assert.deepEqual(renderedTypes, expectedOrder, 'Rendered entity cards are grouped by category and sorted A-Z within each group');

  // Verify 6 category sections and Weather & Hazards filter chip
  const groupSections = [...palette.querySelectorAll('[data-entity-group]')];
  assert.equal(groupSections.length, 6, 'All 6 category sections render by default');
  const weatherSection = palette.querySelector('[data-entity-group="weather-hazards"]');
  assert.ok(weatherSection, 'Weather & Hazards category section renders');
  const weatherCards = [...weatherSection.querySelectorAll('[data-entity-card]')].map((b) =>
    b.getAttribute('data-entity-card')
  );
  assert.deepEqual(
    weatherCards,
    ['Weather', 'Weather Risk'],
    'Weather & Hazards groups Weather and Weather Risk together'
  );

  // Clicking Weather filter chip narrows visible cards to only the 2 weather-related entities, then resets cleanly
  await globalThis.__act(async () => {
    palette.querySelector('[data-category-filter="weather-hazards"]').click();
  });
  assert.equal(
    palette.querySelectorAll('[data-entity-card]').length,
    2,
    'Weather category filter shows only the 2 weather-related entities'
  );
  await globalThis.__act(async () => {
    palette.querySelector('[data-category-filter="all"]').click();
  });
  assert.equal(
    palette.querySelectorAll('[data-entity-card]').length,
    29,
    'All filter restores all 29 entity cards'
  );

  // Dropdown toggles render exclusively for the 10 hierarchical parents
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
      'Weather Risk',
    ],
    'Dropdown toggles exist only on the 10 hierarchical parents'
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
  assert.equal(attrInputs.length, getAllowedAttributes('Crop').length, 'All 5 Crop attributes render');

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

  // Select "irrigated" for water_regime
  const nativeSelectSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLSelectElement.prototype,
    'value'
  ).set;
  const waterRegimeSelect = attrPanel.querySelector('[data-attr-input="water_regime"]');
  await globalThis.__act(async () => {
    nativeSelectSetter.call(waterRegimeSelect, 'irrigated');
    waterRegimeSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  assert.equal(attrPanel.querySelector('[data-attr-input="water_regime"]').value, 'irrigated');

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

  // Verify Weather > Meteorological parameters > Rainfall attributes (intensity, certainty)
  assert.ok(
    palette.querySelector('[data-testid="attributes-change-type-btn"]').textContent.includes('Meteorological parameters › Rainfall')
  );
  const rainfallInputs = [...palette.querySelectorAll('[data-attr-input]')].map((el) =>
    el.getAttribute('data-attr-input')
  );
  assert.deepEqual(rainfallInputs, ['intensity', 'certainty'], 'Rainfall renders only intensity and certainty');

  // Set intensity = heavy and certainty = expected, then switch subtype to WindSpeed -> keeps intensity, prunes certainty!
  await globalThis.__act(async () => {
    nativeSelectSetter.call(palette.querySelector('[data-attr-input="intensity"]'), 'heavy');
    palette.querySelector('[data-attr-input="intensity"]').dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  await globalThis.__act(async () => {
    nativeSelectSetter.call(palette.querySelector('[data-attr-input="certainty"]'), 'expected');
    palette.querySelector('[data-attr-input="certainty"]').dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });

  // Switch subtype to Weather > Meteorological parameters > WindSpeed
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="attributes-change-type-btn"]').click();
  });
  const picker2 = dom.window.document.body.querySelector('[data-testid="span-label-picker"]');
  await globalThis.__act(async () => {
    picker2.querySelector('[data-picker-subtype="Weather::Meteorological parameters > WindSpeed"]').click();
  });

  assert.equal(
    palette.querySelector('[data-attr-input="intensity"]').value,
    'heavy',
    'Compatible intensity attribute preserved across Weather Level-2 subtype switch'
  );
  assert.equal(
    palette.querySelector('[data-attr-input="certainty"]'),
    null,
    'Rainfall-only certainty control removed on WindSpeed'
  );

  // Switch subtype to Weather > Meteorological parameters > Temp -> shows empty state naming the subtype
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="attributes-change-type-btn"]').click();
  });
  const picker3 = dom.window.document.body.querySelector('[data-testid="span-label-picker"]');
  await globalThis.__act(async () => {
    picker3.querySelector('[data-picker-subtype="Weather::Meteorological parameters > Temp"]').click();
  });
  assert.equal(palette.querySelectorAll('[data-attr-input]').length, 0, 'Temp has no manual attributes');
  assert.ok(
    palette.querySelector('[data-testid="entity-attributes-panel"]').textContent.includes('Meteorological parameters › Temp'),
    'Empty-state message names the active Weather subtype'
  );
});

test('contextual enum attributes across Management Action, Measurement, Pesticide, and Soil render cleanly in UI', async (t) => {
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

  const selectSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLSelectElement.prototype,
    'value'
  ).set;

  // 1. Management Action -> modality, intensity, application_sequence
  await globalThis.__act(async () => {
    palette.querySelector('[data-entity-card="Management Action"]').click();
  });
  const mgmtInputs = [...palette.querySelectorAll('[data-attr-input]')].map((el) =>
    el.getAttribute('data-attr-input')
  );
  assert.deepEqual(mgmtInputs, ['modality', 'intensity', 'application_sequence']);
  const modalitySelect = palette.querySelector('[data-attr-input="modality"]');
  assert.equal(modalitySelect.tagName, 'SELECT');
  assert.equal(modalitySelect.getAttribute('data-attr-kind'), 'enum');
  await globalThis.__act(async () => {
    selectSetter.call(modalitySelect, 'avoid');
    modalitySelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  assert.equal(palette.querySelector('[data-attr-input="modality"]').value, 'avoid');

  // 2. Measurement -> measurement_type only (value/min/max/unit/per_unit live in backend schema)
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="tab-entity-labels"]').click();
  });
  await globalThis.__act(async () => {
    palette.querySelector('[data-entity-card="Measurement"]').click();
  });
  const measInputs = [...palette.querySelectorAll('[data-attr-input]')].map((el) =>
    el.getAttribute('data-attr-input')
  );
  assert.deepEqual(measInputs, ['measurement_type']);
  const measSelect = palette.querySelector('[data-attr-input="measurement_type"]');
  await globalThis.__act(async () => {
    selectSetter.call(measSelect, 'dosage');
    measSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  assert.equal(palette.querySelector('[data-attr-input="measurement_type"]').value, 'dosage');

  // 3. Pesticide -> application_timing, application_sequence
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="tab-entity-labels"]').click();
  });
  await globalThis.__act(async () => {
    palette.querySelector('[data-entity-card="Pesticide"]').click();
  });
  const pestInputs = [...palette.querySelectorAll('[data-attr-input]')].map((el) =>
    el.getAttribute('data-attr-input')
  );
  assert.deepEqual(pestInputs, ['application_timing', 'application_sequence']);
  const timingSelect = palette.querySelector('[data-attr-input="application_timing"]');
  await globalThis.__act(async () => {
    selectSetter.call(timingSelect, 'pre_emergence');
    timingSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  assert.equal(palette.querySelector('[data-attr-input="application_timing"]').value, 'pre_emergence');

  // 4. Soil types (SOIL) -> soil_property, moisture_state
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="tab-entity-labels"]').click();
  });
  await globalThis.__act(async () => {
    palette.querySelector('[data-entity-card="Soil types (SOIL)"]').click();
  });
  const soilInputs = [...palette.querySelectorAll('[data-attr-input]')].map((el) =>
    el.getAttribute('data-attr-input')
  );
  assert.deepEqual(soilInputs, ['soil_property', 'moisture_state']);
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
            attributes: { certainty: 'expected', intensity: 'moderate' },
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
            attributes: { water_regime: 'irrigated', sowing_window: 'timely_sown' },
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
    certainty: 'expected',
    intensity: 'moderate',
  });
  assert.equal(annRecord.entities[1].type, 'Crop');
  assert.equal(annRecord.entities[1].subtype, 'FieldCrop');
  assert.deepEqual(annRecord.entities[1].attributes, {
    water_regime: 'irrigated',
    sowing_window: 'timely_sown',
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
    certainty: 'expected',
    intensity: 'moderate',
  });
  assert.equal(valRecord.metadata_entities.length, 2);
});
