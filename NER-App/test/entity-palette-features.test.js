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
  getTopEarlierAnnotations,
  getTopWordsByLabel,
  getTopWordsBySubtype,
  formatEntityLabel,
} = bundleModule(path.join('utils', 'textUtils.jsx'), 'textUtils.cjs');

const {
  ENTITY_SUBTYPES,
  getEntitySubtypes,
  INDEPENDENT_ENTITIES,
  SUBSUMED_ENTITY_TYPES,
} = bundleModule(path.join('utils', 'entitySubtypes.js'), 'entitySubtypes.cjs');

const {
  ATTRIBUTE_DEFINITIONS,
  ENTITY_ALLOWED_ATTRIBUTES,
  getAllowedAttributes,
  getAttributeDescription,
  isValidAttributeValue,
  parseAttributeValue,
  cleanAttributes,
} = bundleModule(path.join('utils', 'entityAttributes.js'), 'entityAttributes.cjs');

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

test('all 29 active entities from FINAL_ENTITY_TABLE (1).docx are listed strictly alphabetically with verbatim descriptions', () => {
  assert.equal(ENTITY_TYPES.length, 29, 'Exactly 29 active parent entities from FINAL_ENTITY_TABLE (1).docx');
  for (const discarded of ['Natural Environment', 'Weather', 'Natural_Disaster', 'Rainfall', 'Meteorological phenomena (METPH)']) {
    assert.ok(
      !ENTITY_TYPES.includes(discarded),
      `Discarded entity "${discarded}" must not be present in ENTITY_TYPES`
    );
  }
  assert.ok(ENTITY_TYPES.includes('Meteorological Phenomenon'), 'Meteorological Phenomenon is present');
  assert.ok(ENTITY_TYPES.includes('Temperature (TEMP)'), 'Temperature (TEMP) is present');
  assert.ok(ENTITY_TYPES.includes('Soil'), 'Flat Soil (AgriNER) entity is present');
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

  // Spot-check verbatim descriptions from FINAL_ENTITY_TABLE.docx
  assert.equal(ENTITY_DESCRIPTIONS.Agri_Waste, 'Items of Agricultural wastes');
  assert.equal(
    ENTITY_DESCRIPTIONS['Cultivar (CUL)'],
    'Specific crop varieties, cultivars, or numbered breeding lines.'
  );
  assert.ok(ENTITY_DESCRIPTIONS['Location (LOC)'].includes('Named geographic regions and places.'));
  assert.equal(
    ENTITY_DESCRIPTIONS.Soil,
    'Soil types, soil properties, soil fertility, soil health, and soil moisture conditions relevant to crop cultivation.'
  );
  assert.equal(
    ENTITY_DESCRIPTIONS['Time (TIME)'],
    'Calendar months, dates, dekads, seasons, durations, and relative time expressions.'
  );
  assert.equal(ENTITY_DESCRIPTIONS.Weed, 'Names of weeds');
});

test('only the 7 hierarchical parents from FINAL_ENTITY_TABLE (1).docx have subcategories', () => {
  const expectedParents = [
    'Crop',
    'Disease',
    'Fertilizer',
    'InsectPest',
    'Meteorological Phenomenon',
    'Pesticide',
    'Symptom',
  ];
  assert.deepEqual(Object.keys(ENTITY_SUBTYPES).sort(), expectedParents.sort());
  assert.equal(Object.keys(INDEPENDENT_ENTITIES).length, 22, '22 flat entities (including Soil)');
  assert.ok(INDEPENDENT_ENTITIES.Soil, 'Soil is a flat independent entity');
  assert.equal(ENTITY_SUBTYPES['Natural Environment'], undefined, 'Discarded Natural Environment must not have subtypes');
  assert.equal(SUBSUMED_ENTITY_TYPES.size, 0, 'No hidden subsumed entities');

  assert.equal(getEntitySubtypes('Crop').length, 3);
  assert.equal(getEntitySubtypes('Disease').length, 5);
  assert.equal(getEntitySubtypes('Fertilizer').length, 6);
  assert.equal(getEntitySubtypes('InsectPest').length, 3);
  assert.equal(getEntitySubtypes('Meteorological Phenomenon').length, 2);
  assert.deepEqual(
    getEntitySubtypes('Meteorological Phenomenon').map((s) => s.name),
    ['Meteorological Disasters', 'Weather Conditions']
  );
  assert.equal(getEntitySubtypes('Pesticide').length, 7);
  assert.equal(getEntitySubtypes('Symptom').length, 1);

  for (const [parent, subs] of Object.entries(ENTITY_SUBTYPES)) {
    const names = subs.map((s) => s.name);
    const sorted = [...names].sort((a, b) => a.localeCompare(b));
    assert.deepEqual(names, sorted, `Subcategories for ${parent} must be A-Z`);
    subs.forEach((s) => {
      assert.ok(s.description && s.description.length > 5, `${parent} -> ${s.name} has description`);
    });
  }

  assert.deepEqual(getEntitySubtypes('Soil'), []);
  assert.deepEqual(getEntitySubtypes('Quantity'), []);
  assert.deepEqual(getEntitySubtypes('Location (LOC)'), []);
});

test('attribute schema is synced with Attributes table.docx (36 non-overlapping attributes with descriptions)', () => {
  assert.equal(Object.keys(ATTRIBUTE_DEFINITIONS).length, 36, '36 attribute definitions synced with updated schema');
  assert.equal(Object.keys(ENTITY_ALLOWED_ATTRIBUTES).length, 29, '29 active entities configured in ENTITY_ALLOWED_ATTRIBUTES');

  // Discarded red entities from FINAL_ENTITY_TABLE (1).docx must not exist in ENTITY_ALLOWED_ATTRIBUTES
  for (const discarded of ['Natural Environment', 'Weather', 'Natural_Disaster', 'Rainfall', 'Sunshine']) {
    assert.equal(ENTITY_ALLOWED_ATTRIBUTES[discarded], undefined, `Discarded entity "${discarded}" must not be listed`);
  }

  // Subtype-scoped attributes on Meteorological Phenomenon and Disease
  assert.ok(getAllowedAttributes('Meteorological Phenomenon').includes('severity'));
  assert.ok(getAllowedAttributes('Meteorological Phenomenon').includes('weather_state'));
  assert.ok(!getAllowedAttributes('Meteorological Phenomenon', 'Weather Conditions').includes('severity'));
  assert.ok(getAllowedAttributes('Meteorological Phenomenon', 'Weather Conditions').includes('weather_state'));
  assert.ok(getAllowedAttributes('Meteorological Phenomenon', 'Meteorological Disasters').includes('severity'));
  assert.ok(!getAllowedAttributes('Meteorological Phenomenon', 'Meteorological Disasters').includes('weather_state'));
  assert.ok(getAllowedAttributes('Disease').includes('nutrient_element'));
  assert.ok(getAllowedAttributes('Disease', 'OtherDisease').includes('nutrient_element'));
  assert.ok(!getAllowedAttributes('Disease', 'FungalDisease').includes('nutrient_element'));
  assert.ok(!getAllowedAttributes('Fertilizer').includes('nutrient_element'), 'Fertilizer already has N/P/K/Compound/Micronutrient subtypes');

  // Active Soil entity carries soil_property, nutrient_element, and moisture_state
  assert.ok(getAllowedAttributes('Soil').includes('soil_property'));
  assert.ok(getAllowedAttributes('Soil').includes('nutrient_element'));
  assert.ok(getAllowedAttributes('Soil').includes('moisture_state'));
  assert.deepEqual(getAllowedAttributes('Temperature (TEMP)'), [
    'direction',
    'value',
    'min',
    'max',
    'operator',
    'unit',
  ]);

  assert.deepEqual(getAllowedAttributes('Crop'), [
    'polarity',
    'crop_group',
    'crop_subtype',
    'water_regime',
    'sowing_window',
    'planting_cycle',
    'physical_damage_loss',
    'purity_status',
  ]);
  assert.deepEqual(getAllowedAttributes('Time (TIME)'), ['polarity', 'time_role']);
  assert.deepEqual(getAllowedAttributes('Location (LOC)'), ['polarity', 'weather_state']);
  assert.ok(!getAllowedAttributes('Hydrological phenomena (HYDPH)').includes('moisture_state'));
  assert.ok(getAllowedAttributes('Pesticide').includes('application_timing'));
  assert.ok(getAllowedAttributes('Pesticide').includes('pesticide_origin'));
  assert.ok(getAllowedAttributes('Pesticide').includes('application_sequence'));
  assert.ok(getAllowedAttributes('Fertilizer').includes('formulation_type'));
  assert.ok(getAllowedAttributes('Fertilizer').includes('application_sequence'));
  assert.ok(getAllowedAttributes('Fertilizer').includes('carrier_medium'));
  assert.ok(!getAllowedAttributes('Fertilizer').includes('application_timing'));
  assert.ok(!getAllowedAttributes('Agricultural technologies (AGTE)').includes('application_timing'));
  assert.ok(getAllowedAttributes('Agricultural technologies (AGTE)').includes('direction'));
  assert.ok(getAllowedAttributes('Agricultural technologies (AGTE)').includes('certainty'));
  assert.ok(getAllowedAttributes('Agricultural technologies (AGTE)').includes('application_sequence'));
  assert.ok(getAllowedAttributes('Other organisms (OTHER)').includes('carrier_medium'));
  assert.ok(getAllowedAttributes('Products (PRO)').includes('moisture_state'));
  assert.ok(getAllowedAttributes('Field_Area').includes('moisture_state'));
  assert.ok(!getAllowedAttributes('Weed').includes('purity_status'));
  assert.equal(cleanAttributes({ polarity: 'positive', value: 55, empty: '', nil: null }).polarity, 'positive');
  assert.equal(cleanAttributes({ polarity: 'positive', value: 55 }).value, 55);
  assert.equal(cleanAttributes({ a: '', b: null }), undefined);

  // Deduplicated / removed attributes must not exist
  for (const removed of [
    'qualitative_level',
    'propagule_type',
    'probability',
    'chemical_class',
    'origin_type',
    'target_spectrum',
    'cropping_system',
    'equipment_role',
    'quality_metric',
    'application_method',
    'temporal_scope',
    'spatial_scope',
    'soil_texture',
    'soil_fertility_status',
    'nutrient_tier',
    'causal_agent',
    'etl_threshold',
    'agronomic_suitability',
  ]) {
    assert.equal(ATTRIBUTE_DEFINITIONS[removed], undefined, `Removed attribute "${removed}" must not exist`);
  }

  // Every attribute must have a valid kind and non-empty description
  for (const [attrKey, def] of Object.entries(ATTRIBUTE_DEFINITIONS)) {
    assert.ok(
      ['enum', 'number', 'numeric_or_ratio'].includes(def.kind),
      `Attribute "${attrKey}" must have a supported kind`
    );
    assert.ok(
      typeof def.description === 'string' && def.description.length > 15,
      `Attribute "${attrKey}" must carry its description for hover tooltips`
    );
    assert.equal(getAttributeDescription(attrKey), def.description);
    if (def.kind === 'enum') {
      assert.ok(
        Array.isArray(def.values) && def.values.length > 0,
        `Enum attribute "${attrKey}" must define non-empty fixed dropdown values`
      );
    } else {
      assert.ok(typeof def.format === 'string' && def.format.length > 5, `Numeric attribute "${attrKey}" has format hint`);
    }
  }

  // Validate numeric and ratio attribute rules
  assert.equal(isValidAttributeValue('value', 55), true);
  assert.equal(isValidAttributeValue('value', '1.5'), true);
  assert.equal(isValidAttributeValue('value', '13:0:45'), true);
  assert.equal(isValidAttributeValue('value', '2:2:250'), true);
  assert.equal(isValidAttributeValue('value', 'abc'), false);
  assert.equal(parseAttributeValue('value', '55'), 55);
  assert.equal(parseAttributeValue('value', '13:0:45'), '13:0:45');
  assert.equal(isValidAttributeValue('min', '10'), true);
  assert.equal(isValidAttributeValue('min', '13:0:45'), false);
  assert.equal(isValidAttributeValue('max', '25.5'), true);

  // Spot-check updated & deduplicated enum options
  assert.equal(isValidAttributeValue('polarity', 'ineffective'), true);
  assert.equal(isValidAttributeValue('polarity', 'conditional'), true);
  assert.equal(isValidAttributeValue('crop_group', 'pulse'), true);
  assert.equal(isValidAttributeValue('crop_group', 'fodder'), false);
  assert.equal(isValidAttributeValue('crop_group', 'cereal'), false);
  assert.equal(isValidAttributeValue('crop_subtype', 'kabuli'), true);
  assert.equal(isValidAttributeValue('crop_subtype', 'non_bt'), true);
  assert.equal(isValidAttributeValue('sowing_window', 'timely_sown'), true);
  assert.equal(isValidAttributeValue('sowing_window', 'optimum_sowing'), false);
  assert.equal(isValidAttributeValue('physical_damage_loss', 'shattering'), true);
  assert.equal(isValidAttributeValue('physical_damage_loss', 'denudation'), false);
  assert.equal(isValidAttributeValue('physical_damage_loss', 'defoliation'), false);
  assert.equal(isValidAttributeValue('physical_damage_loss', 'cane_breaking'), false);
  assert.equal(isValidAttributeValue('physical_damage_loss', 'over_ripening'), false);
  assert.equal(isValidAttributeValue('application_timing', 'pre_emergence'), true);
  assert.equal(isValidAttributeValue('application_timing', 'post_emergence'), true);
  assert.equal(isValidAttributeValue('application_timing', 'at_sowing'), false);
  assert.equal(isValidAttributeValue('application_timing', 'before_irrigation'), false);
  assert.deepEqual(ATTRIBUTE_DEFINITIONS.per_unit.values, ['kg_seed', 'kg_soil', 'litre_water']);
  assert.equal(isValidAttributeValue('per_unit', 'ha'), false);
  assert.equal(isValidAttributeValue('per_unit', 'acre'), false);
  assert.equal(isValidAttributeValue('per_unit', 'tree'), false);
  assert.equal(isValidAttributeValue('per_unit', 'week'), false);
  assert.equal(isValidAttributeValue('per_unit', 'leaf'), false);
  assert.equal(isValidAttributeValue('unit', 'kg'), true);
  for (const tUnit of ['hours', 'days', 'weeks', 'months', 'years']) {
    assert.equal(isValidAttributeValue('unit', tUnit), false, `Time unit "${tUnit}" moved to Time (TIME)`);
  }
  assert.equal(isValidAttributeValue('measurement_type', 'dosage'), true);
  for (const tType of ['repeat_interval', 'time_window', 'days_after_sowing', 'age']) {
    assert.equal(isValidAttributeValue('measurement_type', tType), false, `Temporal measurement_type "${tType}" moved to Time (TIME)`);
  }
  assert.equal(isValidAttributeValue('severity', 'severe'), true);
  assert.equal(isValidAttributeValue('severity', 'yellow'), false);
  assert.equal(isValidAttributeValue('severity', 'red'), false);
  assert.equal(isValidAttributeValue('formulation_type', 'WDG'), true);
  assert.equal(isValidAttributeValue('formulation_type', 'granules'), true);
  assert.equal(isValidAttributeValue('formulation_type', 'talc_formulation'), false);
  assert.equal(isValidAttributeValue('pesticide_origin', 'biopesticide'), true);
  assert.equal(isValidAttributeValue('pesticide_origin', 'botanical'), true);
  assert.equal(isValidAttributeValue('pesticide_origin', 'synthetic'), true);
  assert.equal(isValidAttributeValue('application_sequence', 'first'), true);
  assert.equal(isValidAttributeValue('application_sequence', 'split_dose'), true);
  assert.equal(isValidAttributeValue('carrier_medium', 'water'), true);
  assert.equal(isValidAttributeValue('carrier_medium', 'dry_sand'), true);
  assert.equal(isValidAttributeValue('carrier_medium', 'talc'), true);
  assert.equal(isValidAttributeValue('time_role', 'repeat_interval'), true);
  assert.equal(isValidAttributeValue('time_role', 'duration_or_age'), true);
  assert.equal(isValidAttributeValue('mix_or_rotation_rule', 'no_tank_mix'), true);
  assert.equal(isValidAttributeValue('soil_property', 'light_textured'), true);
  assert.equal(isValidAttributeValue('soil_property', 'calcareous'), true);
  assert.equal(isValidAttributeValue('soil_property', 'nutrient_deficient'), true);
  assert.equal(isValidAttributeValue('nutrient_element', 'potassium'), true);
  assert.equal(isValidAttributeValue('nutrient_element', 'iron'), true);
  assert.equal(isValidAttributeValue('moisture_state', 'optimum'), true);
  assert.equal(isValidAttributeValue('moisture_state', 'deficit'), true);
  assert.equal(isValidAttributeValue('moisture_state', 'dry'), true);
  assert.equal(isValidAttributeValue('moisture_state', 'wet'), true);
  assert.equal(isValidAttributeValue('moisture_state', 'excess'), false);
  assert.equal(isValidAttributeValue('moisture_state', 'waterlogged'), false);
  assert.equal(isValidAttributeValue('weather_state', 'dry'), true);
  assert.equal(isValidAttributeValue('weather_state', 'humid'), true);
  assert.equal(isValidAttributeValue('weather_state', 'frost'), false);
  assert.equal(isValidAttributeValue('resistance_trait', '__custom__'), false);
});

test('getTopWordsByLabel, getTopWordsBySubtype, and getTopEarlierAnnotations work with new entity types', () => {
  const ent = (text, label, extra = {}) => ({ text, label, ...extra });
  const segments = [
    { entities: [ent('wheat', 'Crop'), ent('Wheat', 'Crop'), ent('rice', 'Crop'), ent('DAP', 'Fertilizer')] },
    { entities: [ent('wheat', 'Crop'), ent('maize', 'Crop'), ent('gram', 'Crop'), ent('bajra', 'Crop'), ent('jowar', 'Crop')] },
    { entities: [ent('rice', 'Crop'), ent('cotton', 'Crop', { status: 'deleted' })] },
  ];
  const top = getTopWordsByLabel(segments, 5);
  assert.equal(top.Crop.length, 5);
  assert.deepEqual(top.Crop.slice(0, 2), [{ text: 'wheat', count: 3 }, { text: 'rice', count: 2 }]);
  assert.deepEqual(top.Fertilizer, [{ text: 'DAP', count: 1 }]);

  const subTop = getTopWordsBySubtype([
    {
      entities: [
        { text: 'wheat', label: 'Crop', subtype: 'Food Crop' },
        { text: 'Wheat', label: 'Crop', subtype: 'Food Crop' },
        { text: 'rice', label: 'Crop', subtype: 'Food Crop' },
      ],
    },
  ], 5);
  assert.equal(subTop['Crop::Food Crop'][0].count, 2);

  const preds = getTopEarlierAnnotations('wheat', { segments }, []);
  assert.equal(preds[0].label, 'Crop');
});

test('UI renders all 29 active entities strictly A-Z with subcategory dropdowns only on the 7 parents and contextual Attributes tab inside Entity labels panel', async (t) => {
  const dom = setupDom();
  require(getHarnessBundle());
  const mounted = await globalThis.__mount('tagged');
  t.after(() => mounted.unmount?.());

  const palette = [...mounted.host.querySelectorAll('aside')].find((a) =>
    a.textContent.includes('Entity labels')
  );
  assert.ok(palette, 'Entity labels sidebar must be present');

  // Verify all 30 entity cards render in strict A-Z order inside a 2-column grid
  const gridContainer = palette.querySelector('[data-testid="entity-grid-container"]');
  assert.ok(gridContainer, 'Entity grid container must be present');
  assert.ok(gridContainer.className.includes('px-4'), 'Entity grid container has wider horizontal padding');
  assert.ok(gridContainer.className.includes('py-1.5'), 'Entity grid container has clean vertical padding');
  const entityGrid = palette.querySelector('[data-testid="alphabetical-entity-grid"]');
  assert.ok(entityGrid, 'Alphabetical entity grid must be present');
  assert.ok(entityGrid.className.includes('grid-cols-2'), 'Entity grid keeps two-column layout');
  assert.ok(entityGrid.className.includes('gap-x-3'), 'Entity grid has wider horizontal gap');
  assert.ok(entityGrid.className.includes('gap-y-2'), 'Entity grid has increased vertical gap');

  const cardButtons = [...palette.querySelectorAll('[data-entity-card]')];
  assert.equal(cardButtons.length, 29, 'All 29 active entity cards render');
  const renderedTypes = cardButtons.map((b) => b.getAttribute('data-entity-card'));
  const expectedOrder = [...ENTITY_TYPES].sort((a, b) =>
    formatEntityLabel(a).localeCompare(formatEntityLabel(b))
  );
  assert.deepEqual(renderedTypes, expectedOrder, 'Rendered entity cards are strictly alphabetical A-Z');

  // Verify dropdown toggles render exclusively for the 7 hierarchical parents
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
      'Meteorological Phenomenon',
      'Pesticide',
      'Symptom',
    ],
    'Dropdown toggles exist only on the 7 hierarchical parents'
  );

  // Open Crop dropdown and check exact subcategories from FINAL_ENTITY_TABLE.docx
  await globalThis.__act(async () => {
    palette.querySelector('[data-subtype-toggle="Crop"]').click();
  });
  const dropdown = palette.querySelector('[data-testid="subtype-dropdown-Crop"]');
  assert.ok(dropdown, 'Crop subcategory dropdown opens');
  assert.ok(dropdown.textContent.includes('FieldCrop'));
  assert.ok(dropdown.textContent.includes('Fruit'));
  assert.ok(dropdown.textContent.includes('Vegetable'));

  // Attributes tab does NOT appear until a tagged span is in focus
  assert.equal(palette.querySelector('[data-testid="tab-entity-attributes"]'), null);

  // Click an existing tagged entity in the passage ("wheat" tagged as Crop) to focus it
  const taggedSpan = [...mounted.host.querySelectorAll('[data-start][data-end]')].find(
    (el) => el.textContent.trim().toLowerCase() === 'wheat'
  );
  assert.ok(taggedSpan, 'Tagged wheat span exists in passage');
  await globalThis.__act(async () => {
    taggedSpan.click();
  });

  // Now the Attributes tab MUST appear strictly inside the Entity labels panel
  const attrTab = palette.querySelector('[data-testid="tab-entity-attributes"]');
  assert.ok(attrTab, 'Attributes tab appears inside Entity labels sidebar when a tagged span is focused');

  // Switch to Attributes tab and verify Crop's dropdown attributes appear
  await globalThis.__act(async () => {
    attrTab.click();
  });

  const attrPanel = palette.querySelector('[data-testid="entity-attributes-panel"]');
  assert.ok(attrPanel, 'Attributes panel renders inside Entity labels sidebar');
  assert.ok(attrPanel.textContent.toLowerCase().includes('optional'), 'Clarifies attributes are optional');
  const attrGrid = attrPanel.querySelector('[data-testid="entity-attributes-grid"]');
  assert.ok(attrGrid, 'Attributes grid renders inside Attributes panel');
  assert.ok(attrGrid.className.includes('grid-cols-2'), 'Each attribute field takes 50% width in a 2-column grid');

  // Every Crop attribute is a fixed enum <select> with no custom free-text option
  const attrInputs = [...attrPanel.querySelectorAll('[data-attr-input]')];
  assert.equal(attrInputs.length, getAllowedAttributes('Crop').length, 'All Crop attributes render');
  attrInputs.forEach((el) => {
    assert.equal(el.tagName, 'SELECT', `Crop attribute ${el.getAttribute('data-attr-input')} must be a <select>`);
    const optionValues = [...el.querySelectorAll('option')].map((o) => o.value);
    assert.ok(!optionValues.includes('__custom__'), 'No custom free-text option allowed');
  });

  // Hovering an attribute name displays its respective description tooltip from Attributes table.docx
  const polarityLabel = attrPanel.querySelector('[data-attr-label="polarity"]');
  assert.ok(polarityLabel, 'Polarity attribute label renders with data-attr-label');
  assert.equal(palette.querySelector('[data-testid="attribute-tooltip"]'), null, 'Tooltip hidden before hover');

  await globalThis.__act(async () => {
    polarityLabel.dispatchEvent(new dom.window.MouseEvent('mouseover', { bubbles: true }));
  });
  const tooltip = palette.querySelector('[data-testid="attribute-tooltip"]');
  assert.ok(tooltip, 'Attribute hover tooltip renders when hovering attribute name');
  assert.equal(tooltip.getAttribute('data-tooltip-attr'), 'polarity');
  assert.equal(
    tooltip.textContent,
    getAttributeDescription('polarity'),
    'Hover tooltip renders description only'
  );

  // Moving mouse away hides the tooltip
  await globalThis.__act(async () => {
    polarityLabel.dispatchEvent(new dom.window.MouseEvent('mouseout', { bubbles: true }));
  });
  assert.equal(palette.querySelector('[data-testid="attribute-tooltip"]'), null, 'Tooltip hides on mouse leave');

  // Keyboard focus on another attribute label also displays its description tooltip
  const subtypeLabel = attrPanel.querySelector('[data-attr-label="crop_subtype"]');
  assert.ok(subtypeLabel, 'crop_subtype attribute label renders for Crop');
  await globalThis.__act(async () => {
    subtypeLabel.dispatchEvent(new dom.window.FocusEvent('focusin', { bubbles: true }));
  });
  const focusTooltip = palette.querySelector('[data-testid="attribute-tooltip"]');
  assert.ok(focusTooltip, 'Attribute tooltip displays on keyboard focus');
  assert.equal(focusTooltip.getAttribute('data-tooltip-attr'), 'crop_subtype');
  assert.equal(
    focusTooltip.querySelector('[data-testid="attribute-tooltip-description"]').textContent,
    getAttributeDescription('crop_subtype')
  );
  await globalThis.__act(async () => {
    subtypeLabel.dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }));
  });
  assert.equal(palette.querySelector('[data-testid="attribute-tooltip"]'), null, 'Tooltip hides on blur');

  const polaritySelect = attrPanel.querySelector('[data-attr-input="polarity"]');
  assert.ok(polaritySelect, 'Polarity dropdown renders for Crop');
  assert.equal(polaritySelect.value, '', 'Starts unset (optional)');

  // Select "positive" from the polarity dropdown
  const nativeSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLSelectElement.prototype,
    'value'
  ).set;
  await globalThis.__act(async () => {
    nativeSetter.call(polaritySelect, 'positive');
    polaritySelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });

  assert.equal(
    attrPanel.querySelector('[data-attr-input="polarity"]').value,
    'positive',
    'Selected attribute value persists on the focused entity'
  );
  assert.ok(attrTab.textContent.includes('1'), 'Attributes tab badge shows 1 selected attribute');

  // Clear attributes and confirm optional unset state works cleanly
  const clearBtn = [...attrPanel.querySelectorAll('button')].find((b) =>
    b.textContent.includes('Clear attributes')
  );
  assert.ok(clearBtn, 'Clear attributes button appears when attributes are set');
  await globalThis.__act(async () => {
    clearBtn.click();
  });
  assert.equal(
    attrPanel.querySelector('[data-attr-input="polarity"]').value,
    '',
    'Clear attributes resets dropdown back to unset'
  );
});

test('backend exports preserve type, subtype, and optional attributes cleanly', () => {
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
        text: 'Sow wheat crop of PBW 752 variety.',
        nerStatus: 'done',
        sourceRecord: { text: 'Sow wheat crop of PBW 752 variety.' },
        entities: [
          {
            text: 'wheat',
            label: 'Crop',
            subtype: 'Food Crop',
            attributes: { polarity: 'positive', sowing_window: 'timely_sown' },
            start: 4,
            end: 9,
            confidence: 1,
            status: 'approved',
            source: 'human',
            isManual: true,
          },
          {
            text: 'PBW 752',
            label: 'Cultivar (CUL)',
            start: 18,
            end: 25,
            confidence: 1,
            status: 'approved',
            source: 'human',
            isManual: true,
          },
        ],
      },
    ],
  };

  const annEntities = buildAnnotatedRecords([annDoc], {}).records[0].entities;
  assert.equal(annEntities[0].type, 'Crop');
  assert.equal(annEntities[0].subtype, 'Food Crop');
  assert.deepEqual(annEntities[0].attributes, {
    polarity: 'positive',
    sowing_window: 'timely_sown',
  });
  assert.equal(annEntities[1].type, 'Cultivar (CUL)');
  assert.equal(annEntities[1].subtype, undefined);
  assert.equal(annEntities[1].attributes, undefined, 'Unset attributes are omitted');

  const valDoc = {
    _id: 'attr-val',
    kind: 'validate',
    segments: [
      {
        index: 0,
        text: 'Sow wheat crop of PBW 752 variety.',
        nerStatus: 'provided',
        sourceRecord: { text: 'Sow wheat crop of PBW 752 variety.', entities: [] },
        entities: [
          {
            text: 'wheat',
            label: 'Crop',
            subtype: 'Food Crop',
            attributes: { polarity: 'positive', water_regime: 'irrigated' },
            start: 4,
            end: 9,
            confidence: 1,
            status: 'approved',
            source: 'human',
            validationStatus: 'added',
            isManual: true,
          },
        ],
      },
    ],
  };

  const valExport = buildValidatedRecords([valDoc]).records[0].entities[0];
  assert.equal(valExport.type, 'Crop');
  assert.equal(valExport.subtype, 'Food Crop');
  assert.deepEqual(valExport.attributes, {
    polarity: 'positive',
    water_regime: 'irrigated',
  });
});

test('Option 1 + Option 2: user can change entity type inline in Attributes panel or via Entity labels tab in Annotate mode with attribute pruning', async (t) => {
  const dom = setupDom();
  require(getHarnessBundle());
  const mounted = await globalThis.__mount('tagged');
  t.after(() => mounted.unmount?.());

  const palette = [...mounted.host.querySelectorAll('aside')].find((a) =>
    a.textContent.includes('Entity labels')
  );
  assert.ok(palette, 'Entity labels sidebar must be present');

  // Click existing tagged span "wheat" (Crop) to focus it
  const taggedSpan = [...mounted.host.querySelectorAll('[data-start][data-end]')].find(
    (el) => el.textContent.trim().toLowerCase() === 'wheat'
  );
  assert.ok(taggedSpan, 'Tagged wheat span exists in passage');
  await globalThis.__act(async () => {
    taggedSpan.click();
  });

  // Switch to Attributes tab and set one shared attribute (polarity) and one Crop-only attribute (crop_group)
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="tab-entity-attributes"]').click();
  });

  const nativeSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLSelectElement.prototype,
    'value'
  ).set;

  const polaritySelect = palette.querySelector('[data-attr-input="polarity"]');
  const cropGroupSelect = palette.querySelector('[data-attr-input="crop_group"]');
  assert.ok(polaritySelect && cropGroupSelect, 'Crop attributes render');

  await globalThis.__act(async () => {
    nativeSetter.call(polaritySelect, 'positive');
    polaritySelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });
  await globalThis.__act(async () => {
    nativeSetter.call(cropGroupSelect, 'pulse');
    cropGroupSelect.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  });

  // Option 1: Change entity type inline from Attributes panel (Crop -> Pesticide)
  const changeTypeBtn = palette.querySelector('[data-testid="attributes-change-type-btn"]');
  assert.ok(changeTypeBtn, 'Inline change-type button renders in Attributes panel');
  await globalThis.__act(async () => {
    changeTypeBtn.click();
  });

  const picker = dom.window.document.body.querySelector('[data-testid="span-label-picker"]');
  assert.ok(picker, 'LabelPicker popover opens from Attributes panel');
  const pesticideOption = picker.querySelector('[data-picker-entity="Pesticide"]');
  assert.ok(pesticideOption, 'Pesticide option exists in inline LabelPicker');
  await globalThis.__act(async () => {
    pesticideOption.click();
  });

  // Verify Attributes panel updated immediately to Pesticide, keeping polarity and dropping crop_group
  assert.ok(
    palette.querySelector('[data-testid="attributes-change-type-btn"]').textContent.includes('Pesticide'),
    'Inline entity button updates to Pesticide'
  );
  assert.equal(
    palette.querySelector('[data-attr-input="polarity"]').value,
    'positive',
    'Compatible polarity attribute is preserved across entity type change'
  );
  assert.equal(
    palette.querySelector('[data-attr-input="crop_group"]'),
    null,
    'Incompatible Crop-only attribute is removed after changing to Pesticide'
  );
  assert.ok(
    palette.querySelector('[data-attr-input="formulation_type"]'),
    'New Pesticide-specific attributes render immediately'
  );

  // Option 2: Switch to Entity labels tab in Annotate mode and click Disease to relabel in place
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="tab-entity-labels"]').click();
  });

  const banner = palette.querySelector('[data-testid="relabel-context-banner"]');
  assert.ok(banner && banner.textContent.includes('Relabeling') && banner.textContent.includes('wheat'),
    'Relabel context banner shows the focused span'
  );
  assert.equal(
    palette.querySelector('[data-entity-card="Pesticide"]').getAttribute('data-entity-current'),
    'true',
    'Current entity card is highlighted'
  );

  await globalThis.__act(async () => {
    palette.querySelector('[data-entity-card="Disease"]').click();
  });

  // Automatically returns to Attributes panel with Disease attributes
  const attrPanelAfter = palette.querySelector('[data-testid="entity-attributes-panel"]');
  assert.ok(attrPanelAfter, 'Clicking a label in Entity labels tab relabels and opens Attributes');
  assert.ok(
    attrPanelAfter.querySelector('[data-testid="attributes-change-type-btn"]').textContent.includes('Disease'),
    'Entity relabeled to Disease in Annotate mode without re-selecting text'
  );
  assert.ok(
    attrPanelAfter.querySelector('[data-attr-input="severity"]'),
    'Disease attributes appear immediately after relabeling'
  );

  // Done button in relabel banner clears focus
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="tab-entity-labels"]').click();
  });
  await globalThis.__act(async () => {
    palette.querySelector('[data-testid="clear-relabel-target-btn"]').click();
  });
  assert.equal(
    palette.querySelector('[data-testid="relabel-context-banner"]'),
    null,
    'Clicking Done clears the relabel context banner'
  );
});

test('advisory metadata row renders inside PassageSheet and exports metadata_entities without shifting body offsets', async (t) => {
  const { buildAnnotatedRecords, buildValidatedRecords } = require(path.join(
    __dirname,
    '..',
    'backend',
    'src',
    'services',
    'datasetBuilder'
  ));

  const dom = setupDom();
  require(getHarnessBundle());
  const mounted = await globalThis.__mount('tagged');
  t.after(() => mounted.unmount?.());

  // Verify Meta row renders inside the PassageSheet card when section metadata exists
  const metaRow = mounted.host.querySelector('[data-testid="passage-metadata-row"]');
  assert.ok(metaRow, 'Metadata row renders inside PassageSheet');
  assert.ok(metaRow.textContent.includes('Meta'), 'Meta gutter label renders');

  // Verify annotated and validated exports keep metadata_entities separate from body entities
  const doc = {
    _id: 'meta-doc',
    kind: 'annotate',
    segments: [
      {
        index: 0,
        section: 'WHEAT (Sowing)',
        passageTag: 'PUN-0001',
        crops: ['WHEAT'],
        stages: ['Sowing'],
        text: 'Farmers are advised to sow wheat.',
        nerStatus: 'done',
        sourceRecord: {
          passage_tag: 'PUN-0001',
          section: 'WHEAT (Sowing)',
          text: 'Farmers are advised to sow wheat.',
        },
        entities: [
          {
            text: 'WHEAT',
            label: 'Crop',
            field: 'metadata',
            start: 0,
            end: 5,
            confidence: 1,
            status: 'approved',
            source: 'human',
            isManual: true,
          },
          {
            text: 'Sowing',
            label: 'Period (PER)',
            field: 'metadata',
            start: 7,
            end: 13,
            confidence: 1,
            status: 'approved',
            source: 'human',
            isManual: true,
          },
          {
            text: 'wheat',
            label: 'Crop',
            start: 27,
            end: 32,
            confidence: 1,
            status: 'approved',
            source: 'human',
            isManual: true,
          },
        ],
      },
    ],
  };

  const annRecord = buildAnnotatedRecords([doc], {}).records[0];
  assert.equal(annRecord.entities.length, 1, 'Body entities keep only passage.text spans');
  assert.equal(annRecord.entities[0].text, 'wheat');
  assert.equal(annRecord.entities[0].start, 27);
  assert.equal(annRecord.metadata_entities.length, 2, 'Metadata entities export separately');
  assert.equal(annRecord.metadata_entities[0].text, 'WHEAT');
  assert.equal(annRecord.metadata_entities[0].type, 'Crop');
  assert.equal(annRecord.metadata_entities[1].text, 'Sowing');

  const valDoc = {
    ...doc,
    kind: 'validate',
    segments: [
      {
        ...doc.segments[0],
        sourceRecord: {
          ...doc.segments[0].sourceRecord,
          entities: [],
        },
        entities: doc.segments[0].entities.map((e) => ({ ...e, validationStatus: 'added' })),
      },
    ],
  };
  const valRecord = buildValidatedRecords([valDoc]).records[0];
  assert.equal(valRecord.entities.length, 1);
  assert.equal(valRecord.metadata_entities.length, 2);
  assert.equal(valRecord.metadata_entities[0].text, 'WHEAT');
});

test('numeric/ratio attributes (value, min, max) render validated inputs and display description + format on hover', async (t) => {
  const dom = setupDom();
  require(getHarnessBundle());
  const mounted = await globalThis.__mount('tagged');
  t.after(() => mounted.unmount?.());

  const palette = [...mounted.host.querySelectorAll('aside')].find((a) =>
    a.textContent.includes('Entity labels')
  );
  assert.ok(palette);

  // Focus "wheat" and relabel to Quantity so numeric attributes (value, min, max) render
  const taggedSpan = [...mounted.host.querySelectorAll('[data-start][data-end]')].find(
    (el) => el.textContent.trim().toLowerCase() === 'wheat'
  );
  await globalThis.__act(async () => {
    taggedSpan.click();
  });
  await globalThis.__act(async () => {
    palette.querySelector('[data-entity-card="Quantity"]').click();
  });

  const attrPanel = palette.querySelector('[data-testid="entity-attributes-panel"]');
  assert.ok(attrPanel, 'Attributes panel opens for Quantity');

  const valueInput = attrPanel.querySelector('[data-attr-input="value"]');
  const minInput = attrPanel.querySelector('[data-attr-input="min"]');
  const maxInput = attrPanel.querySelector('[data-attr-input="max"]');
  const unitSelect = attrPanel.querySelector('[data-attr-input="unit"]');
  assert.equal(valueInput.tagName, 'INPUT', 'value renders as numeric/ratio <input>');
  assert.equal(minInput.tagName, 'INPUT', 'min renders as numeric <input>');
  assert.equal(maxInput.tagName, 'INPUT', 'max renders as numeric <input>');
  assert.equal(unitSelect.tagName, 'SELECT', 'unit remains fixed <select>');

  // Hovering "Value" label shows its description only
  const valueLabel = attrPanel.querySelector('[data-attr-label="value"]');
  await globalThis.__act(async () => {
    valueLabel.dispatchEvent(new dom.window.MouseEvent('mouseover', { bubbles: true }));
  });
  const tooltip = palette.querySelector('[data-testid="attribute-tooltip"]');
  assert.ok(tooltip, 'Tooltip renders for numeric attribute label');
  assert.equal(
    tooltip.textContent,
    getAttributeDescription('value'),
    'Tooltip renders description only for numeric attribute'
  );

  // Typing numeric and ratio values commits cleanly
  const inputSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLInputElement.prototype,
    'value'
  ).set;

  await globalThis.__act(async () => {
    inputSetter.call(valueInput, '55');
    valueInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  assert.equal(attrPanel.querySelector('[data-attr-input="value"]').value, '55');

  await globalThis.__act(async () => {
    inputSetter.call(valueInput, '13:0:45');
    valueInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  assert.equal(attrPanel.querySelector('[data-attr-input="value"]').value, '13:0:45');

  // Invalid text shows inline validation alert on blur
  await globalThis.__act(async () => {
    inputSetter.call(minInput, 'not-a-number');
    minInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  await globalThis.__act(async () => {
    minInput.dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }));
  });
  assert.ok(attrPanel.querySelector('[role="alert"]'), 'Invalid numeric input displays accessible validation hint');
});
