const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const mongoose = require(path.join(__dirname, '..', 'backend', 'node_modules', 'mongoose'));
const { JSDOM } = require('jsdom');

const FRONTEND = path.join(__dirname, '..', 'frontend');
const SRC = path.join(__dirname, '..', 'backend', 'src');
const Document = require(path.join(SRC, 'models/Document'));
const documentController = require(path.join(SRC, 'controllers/documentController'));
const { parseDocument } = require(path.join(SRC, 'services/jsonParser'));

let bundlePath;
function buildHarness() {
  if (bundlePath) return bundlePath;
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ner-ui-recover-')), 'harness.cjs');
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

function makeRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('POST /api/documents/restore re-creates a TTL-deleted document with the same _id', async (t) => {
  const docId = new mongoose.Types.ObjectId().toString();
  const store = new Map();
  const origFindById = Document.findById;
  const origCreate = Document.create;

  Document.findById = async (id) => store.get(String(id)) || null;
  Document.create = async (payload) => {
    const rec = {
      ...payload,
      _id: payload._id || new mongoose.Types.ObjectId(),
      async save() {
        store.set(String(this._id), this);
        return this;
      },
    };
    store.set(String(rec._id), rec);
    return rec;
  };

  t.after(() => {
    Document.findById = origFindById;
    Document.create = origCreate;
  });

  const req = {
    body: {
      _id: docId,
      filename: 'crop_advisories.jsonl',
      kind: 'annotate',
      threshold: 0.75,
      segments: [
        {
          index: 0,
          text: 'Apply 55 kg DAP per acre to wheat.',
          section: 'WHEAT (Sowing)',
          nerStatus: 'done',
          entities: [
            {
              _id: 'temp_12345',
              text: 'WHEAT',
              label: 'Crop',
              field: 'metadata',
              start: 0,
              end: 5,
              status: 'approved',
              source: 'human',
            },
          ],
          originalEntities: [],
        },
      ],
    },
  };

  // 1. Document was deleted -> restore recreates with exact same _id
  const res1 = makeRes();
  await documentController.restore(req, res1, (err) => {
    throw err;
  });
  assert.equal(res1.statusCode, 201);
  assert.equal(res1.body.ok, true);
  assert.equal(res1.body.restored, true);
  assert.equal(String(res1.body._id), docId);
  assert.equal(store.has(docId), true);
  assert.equal(store.get(docId).segments[0].entities[0]._id, undefined, 'temp_ id stripped');

  // 2. Document already exists with an armed expireAt -> restore clears expireAt and returns 200
  store.get(docId).expireAt = new Date(Date.now() + 60000);
  const res2 = makeRes();
  await documentController.restore(req, res2, (err) => {
    throw err;
  });
  assert.equal(res2.statusCode, 200);
  assert.equal(res2.body.restored, false);
  assert.equal(store.get(docId).expireAt, null);
});

test('parseDocument preserves metadata_entities for resume on re-upload', () => {
  const segs = parseDocument([
    {
      passage_tag: 'PUN-0001',
      crops: ['WHEAT'],
      stages: ['Sowing'],
      subjects: ['WHEAT (Sowing)'],
      text: 'Apply 55 kg DAP per acre to wheat.',
      entities: [],
      metadata_entities: [
        { start: 0, end: 5, label: 'Crop', text: 'WHEAT', source: 'human', status: 'approved' },
      ],
    },
  ]);
  assert.equal(segs.length, 1);
  assert.equal(segs[0].importedMetadataEntities.length, 1);
  assert.equal(segs[0].importedMetadataEntities[0].text, 'WHEAT');
});

test('Approve & Save All auto-recovers from post-export 404 and allows Next without Unsaved Changes modal', async () => {
  const TEXT1 = 'Apply 55 kg DAP per acre to wheat.';
  const TEXT2 = 'Spray imidacloprid on cotton to control pests.';

  const doc = {
    _id: new mongoose.Types.ObjectId().toString(),
    filename: 'crop_specific_advisory.jsonl',
    kind: 'annotate',
    threshold: 0.75,
    stats: {},
    segments: [
      {
        index: 0,
        text: TEXT1,
        passageTag: 'PUN-0001',
        crops: ['WHEAT'],
        stages: ['Sowing'],
        section: 'WHEAT (Sowing)',
        nerStatus: 'skipped',
        entities: [],
        originalEntities: [],
        sourceRecord: { text: TEXT1 },
      },
      {
        index: 1,
        text: TEXT2,
        passageTag: 'PUN-0002',
        crops: ['COTTON'],
        stages: ['Vegetative'],
        section: 'COTTON (Vegetative)',
        nerStatus: 'skipped',
        entities: [],
        originalEntities: [],
        sourceRecord: { text: TEXT2 },
      },
    ],
  };

  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>');
  dom.window.alert = () => {};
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

  // Simulate post-export TTL deletion: doc is missing until POST /api/documents/restore runs
  let docExistsInDb = false;
  let restoreCalls = 0;
  let putCalls = 0;

  global.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (opts.method === 'POST' && u.endsWith('/api/documents/restore')) {
      restoreCalls += 1;
      docExistsInDb = true;
      return {
        ok: true,
        status: 201,
        json: async () => ({ ok: true, _id: doc._id, restored: true }),
      };
    }
    if (opts.method === 'PUT' && u.includes('/entities')) {
      putCalls += 1;
      if (!docExistsInDb) {
        return {
          ok: false,
          status: 404,
          json: async () => ({ error: 'Not found' }),
        };
      }
      const body = JSON.parse(opts.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          stats: { totalEntities: body.entities.length },
          savedCount: body.entities.length,
          refused: 0,
          savedEntities: body.entities.map((e, i) => ({ ...e, _id: e._id || `mongo_${i}` })),
        }),
      };
    }
    return { ok: true, status: 200, json: async () => ({ ok: true }), text: async () => '' };
  };

  require(buildHarness());
  const act = globalThis.__act;
  const mounted = await globalThis.__mount({ doc, withHeader: true });
  const host = mounted.host;

  // Tag "WHEAT" in metadata row
  const metaRow = host.querySelector('[data-testid="passage-metadata-row"]');
  const walker = dom.window.document.createTreeWalker(metaRow, dom.window.NodeFilter.SHOW_TEXT);
  let node;
  let hit = null;
  while ((node = walker.nextNode())) {
    if (node.parentElement.closest('[data-caption]')) continue;
    const at = node.nodeValue.indexOf('WHEAT');
    if (at !== -1 && node.parentElement.hasAttribute('data-start')) {
      hit = { node, at };
      break;
    }
  }
  assert.ok(hit, 'WHEAT text found in metadata row');

  const range = dom.window.document.createRange();
  range.setStart(hit.node, hit.at);
  range.setEnd(hit.node, hit.at + 5);
  const sel = dom.window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  await act(async () => {
    dom.window.document.dispatchEvent(new dom.window.MouseEvent('mouseup', { bubbles: true }));
  });

  const cropBtn = host.querySelector('[data-entity-card="Crop"]');
  assert.ok(cropBtn, 'Crop card exists');
  await act(async () => {
    cropBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });

  // Click Approve & Save All -> hits 404, auto-restores, retries PUT, and clears dirty state
  const saveBtn = [...host.querySelectorAll('button')].find((b) =>
    b.textContent.includes('Approve & Save All')
  );
  assert.ok(saveBtn, 'Approve & Save All button exists');
  await act(async () => {
    saveBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });

  assert.equal(restoreCalls, 1, 'document was automatically restored on 404');
  assert.equal(putCalls, 2, 'initial 404 PUT was retried once after restore');
  assert.ok(
    !host.textContent.includes('Unsaved changes. Please save or discard'),
    'dirty warning is cleared after recovery save'
  );
  assert.ok(
    host.textContent.includes('All annotations approved & saved to database'),
    'saved confirmation is shown after real server confirmation'
  );

  // Click Next -> advances immediately to page 2 without Unsaved Changes popup
  const nextBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Next');
  assert.ok(nextBtn, 'Next button exists');
  await act(async () => {
    nextBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });

  assert.ok(!host.textContent.includes('Unsaved Changes'), 'Unsaved Changes modal does NOT appear');
  assert.ok(host.textContent.includes('2 / 2'), 'shifted cleanly to passage 2');

  mounted.unmount();
  dom.window.close();
});

test('when save truly fails (500), success is not falsely flashed and error is shown inline & in modal', async () => {
  const TEXT1 = 'Apply 55 kg DAP per acre to wheat.';
  const TEXT2 = 'Spray imidacloprid on cotton.';

  const doc = {
    _id: new mongoose.Types.ObjectId().toString(),
    filename: 'fail_test.jsonl',
    kind: 'annotate',
    threshold: 0.75,
    stats: {},
    segments: [
      {
        index: 0,
        text: TEXT1,
        passageTag: 'PUN-0001',
        crops: ['WHEAT'],
        stages: ['Sowing'],
        section: 'WHEAT (Sowing)',
        nerStatus: 'skipped',
        entities: [],
        originalEntities: [],
        sourceRecord: { text: TEXT1 },
      },
      {
        index: 1,
        text: TEXT2,
        passageTag: 'PUN-0002',
        section: 'COTTON',
        nerStatus: 'skipped',
        entities: [],
        originalEntities: [],
        sourceRecord: { text: TEXT2 },
      },
    ],
  };

  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>');
  dom.window.alert = () => {};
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

  global.fetch = async (url, opts = {}) => {
    if (opts.method === 'PUT') {
      return {
        ok: false,
        status: 500,
        json: async () => ({ error: 'Database write failed' }),
      };
    }
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  };

  require(buildHarness());
  const act = globalThis.__act;
  const mounted = await globalThis.__mount({ doc });
  const host = mounted.host;

  // Tag "WHEAT" in metadata row
  const metaRow = host.querySelector('[data-testid="passage-metadata-row"]');
  const walker = dom.window.document.createTreeWalker(metaRow, dom.window.NodeFilter.SHOW_TEXT);
  let node;
  let hit = null;
  while ((node = walker.nextNode())) {
    if (node.parentElement.closest('[data-caption]')) continue;
    const at = node.nodeValue.indexOf('WHEAT');
    if (at !== -1 && node.parentElement.hasAttribute('data-start')) {
      hit = { node, at };
      break;
    }
  }
  const range = dom.window.document.createRange();
  range.setStart(hit.node, hit.at);
  range.setEnd(hit.node, hit.at + 5);
  const sel = dom.window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  await act(async () => {
    dom.window.document.dispatchEvent(new dom.window.MouseEvent('mouseup', { bubbles: true }));
  });
  await act(async () => {
    host.querySelector('[data-entity-card="Crop"]').dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true })
    );
  });

  const saveBtn = [...host.querySelectorAll('button')].find((b) =>
    b.textContent.includes('Approve & Save All')
  );
  await act(async () => {
    saveBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });

  assert.ok(
    !host.textContent.includes('All annotations approved & saved to database'),
    'must NOT falsely flash saved success when server failed'
  );
  const footerAlerts = [...host.querySelectorAll('[role="alert"]')].map((el) => el.textContent);
  assert.ok(
    footerAlerts.some((t) => t.includes('Database write failed')),
    'inline alert shows exact save error near footer'
  );

  // Clicking Next opens UnsavedChangesModal, which ALSO displays the error alert
  const nextBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Next');
  await act(async () => {
    nextBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
  });

  const dialog = host.querySelector('[role="dialog"]');
  assert.ok(dialog, 'Unsaved Changes modal appeared because save failed');
  assert.ok(
    dialog.textContent.includes('Database write failed'),
    'Unsaved Changes modal displays the save failure reason'
  );

  mounted.unmount();
  dom.window.close();
});
