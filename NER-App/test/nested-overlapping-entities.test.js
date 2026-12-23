const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { JSDOM } = require('jsdom');

const FRONTEND = path.join(__dirname, '..', 'frontend');
const SRC = path.join(__dirname, '..', 'backend', 'src');
const {
  annotateOverlapMetadata,
  buildAnnotatedRecords,
  buildValidatedRecords,
  buildRows,
} = require(path.join(SRC, 'services/datasetBuilder'));
const { normalizeAndDeduplicateEntities } = require(path.join(SRC, 'utils/exportUtils'));
const Document = require(path.join(SRC, 'models/Document'));
const entityController = require(path.join(SRC, 'controllers/entityController'));
const exportController = require(path.join(SRC, 'controllers/exportController'));
const { fakeDoc, invoke } = require('./helpers');

let bundlePath;
function buildHarness() {
  if (bundlePath) return bundlePath;
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ner-ui-nested-')), 'harness.cjs');
  const esbuild = require(path.join(FRONTEND, 'node_modules', 'esbuild'));
  esbuild.buildSync({
    entryPoints: [path.join(__dirname, 'ui-harness.jsx')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: out,
    loader: { '.jsx': 'jsx' },
    define: { 'import.meta.env': '{}' },
    nodePaths: [path.join(FRONTEND, 'node_modules')],
    logLevel: 'error',
  });
  bundlePath = out;
  return out;
}

test('Export Option 2: annotateOverlapMetadata links nested and partially overlapping spans cleanly while leaving isolated spans untouched', () => {
  const spans = [
    { start: 3, end: 27, text: 'potassium deficient soil', label: 'Soil types (SOIL)' },
    { start: 3, end: 12, text: 'potassium', label: 'SoilNutrientElements' },
    { start: 35, end: 40, text: '20 kg', label: 'Measurement' },
  ];

  const { entities, nestedCount, overlappingCount } = annotateOverlapMetadata(spans);
  assert.equal(entities.length, 3);
  assert.equal(nestedCount, 1);
  assert.equal(overlappingCount, 2);

  // Outer span
  assert.equal(entities[0].id, 'e1');
  assert.equal(entities[0].text, 'potassium deficient soil');
  assert.equal('nested_in' in entities[0], false);
  assert.equal('overlaps_with' in entities[0], false);

  // Inner nested span
  assert.equal(entities[1].id, 'e2');
  assert.equal(entities[1].text, 'potassium');
  assert.equal(entities[1].nested_in, 'e1');
  assert.equal('overlaps_with' in entities[1], false);

  // Isolated span untouched (no id, no nested_in, no overlaps_with)
  assert.equal(entities[2].text, '20 kg');
  assert.equal('id' in entities[2], false);
  assert.equal('nested_in' in entities[2], false);
  assert.equal('overlaps_with' in entities[2], false);
});

test('Export Option 2: partial cross-overlaps and exact same-span multi-labels emit overlaps_with links', () => {
  const partial = [
    { start: 0, end: 10, text: 'alpha beta', label: 'Crop' },
    { start: 6, end: 16, text: 'beta gamma', label: 'Disease' },
  ];
  const resPartial = annotateOverlapMetadata(partial);
  assert.equal(resPartial.nestedCount, 0);
  assert.equal(resPartial.overlappingCount, 2);
  assert.equal(resPartial.entities[0].id, 'e1');
  assert.deepEqual(resPartial.entities[0].overlaps_with, ['e2']);
  assert.equal(resPartial.entities[1].id, 'e2');
  assert.deepEqual(resPartial.entities[1].overlaps_with, ['e1']);

  const sameSpan = [
    { start: 0, end: 14, text: 'Bordeaux paint', label: 'Management Action' },
    { start: 0, end: 14, text: 'Bordeaux paint', label: 'Pesticide' },
  ];
  const resSame = annotateOverlapMetadata(sameSpan);
  assert.equal(resSame.nestedCount, 0);
  assert.equal(resSame.overlappingCount, 2);
  assert.deepEqual(resSame.entities[0].overlaps_with, ['e2']);
  assert.deepEqual(resSame.entities[1].overlaps_with, ['e1']);
});

test('End-to-end UI Option 1 + Interaction A + Backend Save + Export Option 2 on "potassium deficient soil" / "potassium"', async (t) => {
  const TEXT = 'In potassium deficient soil, apply 20 kg muriate of potash per acre.';
  const soilStart = TEXT.indexOf('potassium deficient soil');
  const soilEnd = soilStart + 'potassium deficient soil'.length;
  const potStart = TEXT.indexOf('potassium');
  const potEnd = potStart + 'potassium'.length;
  const qtyStart = TEXT.indexOf('20 kg');
  const qtyEnd = qtyStart + '20 kg'.length;

  const doc = fakeDoc({
    _id: 'nested_soil_doc',
    filename: 'pun_soil.jsonl',
    kind: 'annotate',
    threshold: 0.75,
    stats: {},
    segments: [
      {
        index: 0,
        text: TEXT,
        passageTag: 'PUN-0020',
        section: 'PUN-0020',
        nerStatus: 'done',
        entities: [
          {
            _id: '65f100000000000000000001',
            text: '20 kg',
            label: 'Measurement',
            start: qtyStart,
            end: qtyEnd,
            confidence: 0.95,
            status: 'accepted',
            source: 'model',
          },
        ],
        originalEntities: [
          {
            _id: '65f100000000000000000001',
            text: '20 kg',
            label: 'Measurement',
            start: qtyStart,
            end: qtyEnd,
            confidence: 0.95,
            source: 'model',
          },
        ],
        sourceRecord: {
          passage_tag: 'PUN-0020',
          text: TEXT,
        },
      },
    ],
  });

  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>');
  Object.assign(global, {
    window: dom.window,
    document: dom.window.document,
    Node: dom.window.Node,
    HTMLElement: dom.window.HTMLElement,
    MouseEvent: dom.window.MouseEvent,
    Event: dom.window.Event,
    getComputedStyle: dom.window.getComputedStyle,
    alert: () => {},
    IS_REACT_ACT_ENVIRONMENT: true,
  });

  Document.findById = async () => doc;
  Document.find = async () => [doc];
  global.fetch = async (url, opts = {}) => {
    if (opts.method === 'PUT') {
      const body = JSON.parse(opts.body);
      const res = await invoke(entityController.saveSegmentEntities, {
        params: { id: 'nested_soil_doc', segmentIndex: '0' },
        query: { lean: '1' },
        body,
      });
      return { ok: true, status: 200, json: async () => res.body };
    }
    return { ok: true, status: 200, json: async () => ({}) };
  };

  require(buildHarness());
  const act = globalThis.__act;
  const mounted = await globalThis.__mount({ doc });
  t.after(() => {
    mounted.unmount();
    dom.window.close();
  });

  const host = mounted.host;

  const selectPhrase = async (phrase) => {
    const sentDiv = [...host.querySelectorAll('div')].find(
      (d) => d.className?.includes('font-serif') && d.textContent.includes('potassium')
    );
    assert.ok(sentDiv, 'sentence container found');
    const walker = dom.window.document.createTreeWalker(sentDiv, dom.window.NodeFilter.SHOW_TEXT);
    let node;
    let hit = null;
    while ((node = walker.nextNode())) {
      if (node.parentElement.closest('[data-caption]')) continue;
      const at = node.nodeValue.indexOf(phrase);
      if (at !== -1) {
        hit = { node, at };
        break;
      }
    }
    assert.ok(hit, `phrase "${phrase}" found in sentence text nodes`);
    const range = dom.window.document.createRange();
    range.setStart(hit.node, hit.at);
    range.setEnd(hit.node, hit.at + phrase.length);
    const sel = dom.window.document.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    await act(async () => {
      dom.window.document.dispatchEvent(new dom.window.MouseEvent('mouseup', { bubbles: true }));
    });
  };

  const clickEntityCard = async (entityType) => {
    const btn = host.querySelector(`[data-entity-card="${entityType}"]`);
    assert.ok(btn, `entity card "${entityType}" found`);
    await act(async () => {
      btn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
    });
  };

  // 1. Tag outer span "potassium deficient soil" as Soil types (SOIL)
  await selectPhrase('potassium deficient soil');
  await clickEntityCard('Soil types (SOIL)');

  // 2. Drag inside the active span to select "potassium" and tag as SoilNutrientElements (Interaction A)
  await selectPhrase('potassium');
  await clickEntityCard('SoilNutrientElements');

  // 3. Verify UI Option 1: overlap cluster renders text ONCE + 2 tiered track captions
  const cluster = host.querySelector('[data-testid="overlap-cluster"]');
  assert.ok(cluster, 'overlap-cluster rendered for nested spans');

  const sliceTextCombined = [...cluster.querySelectorAll('[data-start]')].map((el) => el.textContent).join('');
  assert.equal(sliceTextCombined, 'potassium deficient soil', 'sentence text is never duplicated');

  const trackCaptions = [...cluster.querySelectorAll('[data-testid="overlap-track-caption"]')];
  assert.equal(trackCaptions.length, 2, '2 tiered tracks rendered below the text');
  // Track 0 (closest to text) = inner span "potassium"; Track 1 (below) = outer span "potassium deficient soil"
  assert.equal(trackCaptions[0].getAttribute('data-entity-label'), 'SoilNutrientElements');
  assert.equal(trackCaptions[1].getAttribute('data-entity-label'), 'Soil types (SOIL)');

  // 4. Verify Left Span List nested tree indentation
  const spanHeader = [...host.querySelectorAll('h2')].find((h) => h.textContent.includes('Spans here'));
  const spanListRows = [...spanHeader.closest('.flex-col').querySelectorAll('ul > li')];
  assert.equal(spanListRows.length, 3, 'all 3 spans listed (outer soil, nested potassium, 20 kg)');
  assert.equal(spanListRows[0].getAttribute('data-nested-depth'), '0');
  assert.match(spanListRows[0].textContent, /potassium deficient soil/);
  assert.equal(spanListRows[1].getAttribute('data-nested-depth'), '1');
  assert.match(spanListRows[1].textContent, /potassium/);
  assert.match(spanListRows[1].textContent, /nested/);

  // 5. Save passage and verify backend persistence
  const saveBtn = [...host.querySelectorAll('button')].find((b) =>
    b.textContent.includes('Approve & Save All')
  );
  await act(async () => {
    saveBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });

  const saved = doc.segments[0].entities;
  assert.equal(saved.length, 3, 'backend saved all 3 spans without dropping nested entity');
  assert.equal(saved[0].text, 'potassium deficient soil');
  assert.equal(saved[0].label, 'Soil types (SOIL)');
  assert.equal(saved[1].text, 'potassium');
  assert.equal(saved[1].label, 'SoilNutrientElements');

  // 6. Verify Export Option 2 on annotated_*.jsonl (default dataset export)
  const res = await invoke(exportController.datasetExport, {
    params: { id: 'nested_soil_doc' },
    query: { format: 'annotated', download: 'false' },
  });
  assert.equal(res.statusCode, 200);
  const exportedRecord = JSON.parse(res.body.trim());
  assert.equal(exportedRecord.entities.length, 3);
  assert.equal(exportedRecord.entities[0].id, 'e1');
  assert.equal(exportedRecord.entities[0].text, 'potassium deficient soil');
  assert.equal(exportedRecord.entities[0].label, 'Soil types (SOIL)');
  assert.equal('nested_in' in exportedRecord.entities[0], false);

  assert.equal(exportedRecord.entities[1].id, 'e2');
  assert.equal(exportedRecord.entities[1].text, 'potassium');
  assert.equal(exportedRecord.entities[1].label, 'SoilNutrientElements');
  assert.equal(exportedRecord.entities[1].nested_in, 'e1');

  assert.equal(exportedRecord.entities[2].text, '20 kg');
  assert.equal('id' in exportedRecord.entities[2], false);
  assert.equal('nested_in' in exportedRecord.entities[2], false);

  assert.equal(exportedRecord.annotation.nested_spans, 1);
  assert.equal(exportedRecord.annotation.overlapping_spans, 2);

  // 7. Verify normalizeAndDeduplicateEntities (training-data export) preserves nested spans with nested_in
  const trainingNorm = normalizeAndDeduplicateEntities(saved, TEXT);
  assert.equal(trainingNorm.length, 3);
  assert.equal(trainingNorm[0].id, 'e1');
  assert.equal(trainingNorm[1].id, 'e2');
  assert.equal(trainingNorm[1].nested_in, 'e1');

  // 8. Verify removing ONLY the inner "potassium" span via its track × button leaves outer "potassium deficient soil" intact
  const freshTrackCaptions = [...host.querySelectorAll('[data-testid="overlap-track-caption"]')];
  assert.equal(freshTrackCaptions.length, 2, '2 tiered tracks still rendered after save');
  const innerRemoveBtn = freshTrackCaptions[0].querySelector('button[aria-label*="Remove"]');
  assert.ok(innerRemoveBtn, 'inner track has its own remove button');
  await act(async () => {
    innerRemoveBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  assert.equal(Boolean(host.querySelector('[data-testid="overlap-cluster"]')), false, 'overlap cluster collapses back to single clean span');
  const remainingRows = [...spanHeader.closest('.flex-col').querySelectorAll('ul > li')];
  assert.equal(remainingRows.length, 2, 'outer soil span and 20 kg remain intact');
  assert.ok(remainingRows.some((r) => r.textContent.includes('potassium deficient soil')));
});

test('Validation workflow + Export Option 2 preserves nested addition alongside active pipeline span', async () => {
  const TEXT = 'In potassium deficient soil, apply 20 kg urea.';
  const soilStart = TEXT.indexOf('potassium deficient soil');
  const soilEnd = soilStart + 'potassium deficient soil'.length;
  const potStart = TEXT.indexOf('potassium');
  const potEnd = potStart + 'potassium'.length;

  const valDoc = fakeDoc({
    _id: 'v_nested',
    filename: 'val_nested.jsonl',
    kind: 'validate',
    segments: [
      {
        index: 0,
        text: TEXT,
        nerStatus: 'provided',
        entities: [
          {
            _id: '65f200000000000000000001',
            text: 'potassium deficient soil',
            label: 'Soil types (SOIL)',
            start: soilStart,
            end: soilEnd,
            confidence: 0.96,
            status: 'approved',
            source: 'human',
            sources: ['llm'],
            validationStatus: 'confirmed',
            originalLabel: 'Soil types (SOIL)',
          },
          {
            text: 'potassium',
            label: 'SoilNutrientElements',
            start: potStart,
            end: potEnd,
            confidence: 1.0,
            status: 'approved',
            source: 'human',
            sources: ['manual'],
            isManual: true,
            validationStatus: 'added',
          },
        ],
        originalEntities: [
          {
            _id: '65f200000000000000000001',
            text: 'potassium deficient soil',
            label: 'Soil types (SOIL)',
            start: soilStart,
            end: soilEnd,
            confidence: 0.96,
            sources: ['llm'],
          },
        ],
        sourceRecord: {
          text: TEXT,
          entities: [
            {
              text: 'potassium deficient soil',
              type: 'Soil types (SOIL)',
              start: soilStart,
              end: soilEnd,
              score: 0.96,
              sources: ['llm'],
            },
          ],
        },
      },
    ],
  });

  Document.findById = async () => valDoc;
  await invoke(entityController.saveSegmentEntities, {
    params: { id: 'v_nested', segmentIndex: '0' },
    query: { lean: '1' },
    body: { entities: valDoc.segments[0].entities },
  });

  assert.equal(valDoc.segments[0].entities.length, 2, 'both active pipeline and nested manual span saved');

  const { records } = buildValidatedRecords([valDoc]);
  const rec = records[0];
  assert.equal(rec.entities.length, 2);
  const outer = rec.entities.find((e) => e.text === 'potassium deficient soil');
  const inner = rec.entities.find((e) => e.text === 'potassium');
  assert.equal(outer.id, 'e1');
  assert.equal(outer.validation.status, 'confirmed');
  assert.equal(inner.id, 'e2');
  assert.equal(inner.nested_in, 'e1');
  assert.equal(inner.validation.status, 'added');
  assert.equal(rec.validation_summary.nested_spans, 1);
  assert.equal(rec.validation_summary.overlapping_spans, 2);
});
