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
  isValidAttributeValue,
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

test('all 30 entities from FINAL_ENTITY_TABLE.docx are listed strictly alphabetically with verbatim descriptions', () => {
  assert.equal(ENTITY_TYPES.length, 30, 'Exactly 30 parent entities from FINAL_ENTITY_TABLE.docx');
  assert.ok(
    !ENTITY_TYPES.includes('Meteorological phenomena (METPH)'),
    'Meteorological phenomena (METPH) must not be present in ENTITY_TYPES'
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
    ENTITY_DESCRIPTIONS['Time (TIME)'],
    'Calendar months, dates, dekads, seasons, durations, and relative time expressions.'
  );
  assert.equal(ENTITY_DESCRIPTIONS.Weed, 'Names of weeds');
});

test('only the 7 hierarchical parents from FINAL_ENTITY_TABLE.docx have subcategories', () => {
  const expectedParents = [
    'Crop',
    'Disease',
    'Fertilizer',
    'InsectPest',
    'Natural Environment',
    'Pesticide',
    'Symptom',
  ];
  assert.deepEqual(Object.keys(ENTITY_SUBTYPES).sort(), expectedParents.sort());
  assert.equal(Object.keys(INDEPENDENT_ENTITIES).length, 23, '23 flat entities');
  assert.equal(SUBSUMED_ENTITY_TYPES.size, 0, 'No hidden subsumed entities');

  assert.equal(getEntitySubtypes('Crop').length, 3);
  assert.equal(getEntitySubtypes('Disease').length, 5);
  assert.equal(getEntitySubtypes('Fertilizer').length, 6);
  assert.equal(getEntitySubtypes('InsectPest').length, 3);
  assert.equal(getEntitySubtypes('Natural Environment').length, 12);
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

  assert.deepEqual(getEntitySubtypes('Quantity'), []);
  assert.deepEqual(getEntitySubtypes('Location (LOC)'), []);
});

test('attribute schema reflects cleaned 36-attribute schema (Sections 4.1 & 4.2 applied)', () => {
  assert.equal(Object.keys(ATTRIBUTE_DEFINITIONS).length, 36, '36 attribute definitions');
  assert.equal(Object.keys(ENTITY_ALLOWED_ATTRIBUTES).length, 30, '30 entities configured with attributes');

  assert.deepEqual(getAllowedAttributes('Crop'), [
    'polarity',
    'crop_group',
    'water_regime',
    'sowing_window',
    'planting_cycle',
    'propagule_type',
    'physical_damage_loss',
    'purity_status',
  ]);
  assert.deepEqual(getAllowedAttributes('Weather'), ['polarity', 'certainty', 'probability']);
  assert.ok(!getAllowedAttributes('Weed').includes('purity_status'));
  assert.ok(!getAllowedAttributes('Hydrological phenomena (HYDPH)').includes('moisture_state'));
  assert.equal(cleanAttributes({ polarity: 'positive', empty: '', nil: null }).polarity, 'positive');
  assert.equal(cleanAttributes({ a: '', b: null }), undefined);

  // Removed attributes from Section 4.1 must not exist
  for (const removed of [
    'crop_subtype',
    'temporal_scope',
    'spatial_scope',
    'soil_texture',
    'soil_fertility_status',
    'nutrient_tier',
    'causal_agent',
    'etl_threshold',
    'application_method',
    'agronomic_suitability',
  ]) {
    assert.equal(ATTRIBUTE_DEFINITIONS[removed], undefined, `Removed attribute "${removed}" must not exist`);
  }

  // Every attribute must be a fixed enum with predefined options (no free-text or custom input)
  for (const [attrKey, def] of Object.entries(ATTRIBUTE_DEFINITIONS)) {
    assert.equal(def.kind, 'enum', `Attribute "${attrKey}" must use fixed kind="enum"`);
    assert.ok(
      Array.isArray(def.values) && def.values.length > 0,
      `Attribute "${attrKey}" must define non-empty fixed dropdown values`
    );
  }

  // Spot-check Section 4.2 option removals & retentions
  assert.equal(isValidAttributeValue('crop_group', 'pulse'), true);
  assert.equal(isValidAttributeValue('crop_group', 'cereal'), false);
  assert.equal(isValidAttributeValue('severity', 'severe'), true);
  assert.equal(isValidAttributeValue('severity', 'above_etl'), false);
  assert.equal(isValidAttributeValue('severity', 'heavy'), false);
  assert.equal(isValidAttributeValue('formulation_type', 'GR'), true);
  assert.equal(isValidAttributeValue('formulation_type', 'granules'), false);
  assert.equal(isValidAttributeValue('resistance_trait', 'drought_tolerant'), true);
  assert.equal(isValidAttributeValue('resistance_trait', '__custom__'), false);
  assert.equal(isValidAttributeValue('moisture_state', 'waterlogged'), false);
  assert.equal(isValidAttributeValue('purity_status', 'weed_free'), false);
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

test('UI renders all 30 entities strictly A-Z with subcategory dropdowns only on the 7 parents and contextual Attributes tab inside Entity labels panel', async (t) => {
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
  assert.equal(cardButtons.length, 30, 'All 30 entity cards render');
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
    ['Crop', 'Disease', 'Fertilizer', 'InsectPest', 'Natural Environment', 'Pesticide', 'Symptom'],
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

  // Every rendered attribute control must be a fixed <select> with no free-text <input> or custom option
  const attrInputs = [...attrPanel.querySelectorAll('[data-attr-input]')];
  assert.equal(attrInputs.length, getAllowedAttributes('Crop').length, 'All Crop attributes render');
  attrInputs.forEach((el) => {
    assert.equal(el.tagName, 'SELECT', `Attribute ${el.getAttribute('data-attr-input')} must be a <select>`);
    const optionValues = [...el.querySelectorAll('option')].map((o) => o.value);
    assert.ok(!optionValues.includes('__custom__'), 'No custom free-text option allowed');
  });
  assert.equal(attrPanel.querySelectorAll('input').length, 0, 'No free-text or number <input> elements in Attributes panel');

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
