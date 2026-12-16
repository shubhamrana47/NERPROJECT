/**
 * Verifies the simplified file upload flow in App.jsx:
 * 1. Uploading a file uses skipNer=true (manual annotation only, no model inference).
 * 2. While uploading, only the compact "Processing..." overlay is shown.
 * 3. Once loaded, the "Should the model read this file?" dialog never appears
 *    and the annotation workspace opens immediately without calling /predict.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { JSDOM } = require('jsdom');

const FRONTEND = path.join(__dirname, '..', 'frontend');

let bundlePath;
function buildAppHarness() {
  if (bundlePath) return bundlePath;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ner-ui-upload-'));
  const entry = path.join(dir, 'entry.jsx');
  const out = path.join(dir, 'bundle.cjs');

  fs.writeFileSync(
    entry,
    `
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import App from ${JSON.stringify(path.join(FRONTEND, 'src', 'App.jsx'))};

globalThis.__act = act;
globalThis.__mountApp = async () => {
  const host = globalThis.document.getElementById('root');
  const root = createRoot(host);
  await act(async () => {
    root.render(<App />);
  });
  return {
    host,
    unmount: () => act(() => root.unmount()),
  };
};
`,
    'utf8'
  );

  const esbuild = require(path.join(FRONTEND, 'node_modules', 'esbuild'));
  esbuild.buildSync({
    entryPoints: [entry],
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

test('uploading a file shows only Processing... and opens the annotation workspace directly without model prompt', async () => {
  const TEXT = 'For wheat sown after 15th December, apply 55 kg DAP per acre at sowing.';

  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>');
  Object.assign(global, {
    window: dom.window,
    document: dom.window.document,
    Node: dom.window.Node,
    HTMLElement: dom.window.HTMLElement,
    HTMLInputElement: dom.window.HTMLInputElement,
    Event: dom.window.Event,
    MouseEvent: dom.window.MouseEvent,
    File: dom.window.File,
    FormData: dom.window.FormData,
    getComputedStyle: dom.window.getComputedStyle,
    IS_REACT_ACT_ENVIRONMENT: true,
  });

  const requests = [];
  let resolveUpload;

  global.fetch = async (url, opts = {}) => {
    const u = String(url);
    requests.push({ url: u, method: opts.method || 'GET' });
    if (u.includes('/api/documents') && opts.method === 'POST') {
      await new Promise((resolve) => {
        resolveUpload = resolve;
      });
      return {
        ok: true,
        status: 201,
        json: async () => ({
          _id: 'doc_upload_1',
          filename: 'crop_specific_advisory.jsonl',
          kind: 'annotate',
          threshold: 0.75,
          stats: { totalEntities: 0, autoAccepted: 0, needsReview: 0, avgConfidence: 0 },
          segments: [
            {
              index: 0,
              text: TEXT,
              passageTag: 'PUN-0001',
              crops: ['WHEAT'],
              stages: ['Sowing'],
              section: 'WHEAT (Sowing)',
              nerStatus: 'skipped',
              entities: [],
              originalEntities: [],
              sourceRecord: { text: TEXT },
            },
          ],
        }),
      };
    }
    throw new Error(`Unexpected fetch call: ${opts.method || 'GET'} ${u}`);
  };

  require(buildAppHarness());
  const { host, unmount } = await globalThis.__mountApp();

  try {
    const input = host.querySelector('input[type="file"]');
    assert.ok(input, 'file input should exist');

    const file = new dom.window.File([JSON.stringify({ text: TEXT })], 'crop_specific_advisory.jsonl', {
      type: 'application/json',
    });
    Object.defineProperty(input, 'files', {
      value: [file],
      configurable: true,
    });

    // Trigger file upload without resolving the fetch yet
    await globalThis.__act(async () => {
      input.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    });

    const statusEl = host.querySelector('[role="status"]');
    assert.ok(statusEl, 'Processing status overlay should be visible while uploading');
    assert.equal(statusEl.textContent.trim(), 'Processing...');
    assert.ok(!host.textContent.includes('Reading the document'), 'old heading must not appear');
    assert.ok(!host.textContent.includes('Splitting it into passages'), 'old subtitle must not appear');
    assert.ok(!host.textContent.includes('Should the model read this file?'), 'model modal must not appear');

    // Complete upload
    await globalThis.__act(async () => {
      resolveUpload();
      await new Promise((r) => setTimeout(r, 20));
    });

    assert.equal(host.querySelector('[role="status"]'), null, 'Processing overlay should close after upload');
    assert.ok(!host.textContent.includes('Should the model read this file?'), 'model modal must never appear');
    assert.ok(!host.textContent.includes('Yes, suggest entities as I go'), 'model prompt option must not appear');
    assert.ok(!host.textContent.includes('No, I will mark everything myself'), 'manual prompt option must not appear');
    assert.ok(host.textContent.includes('Passage 1'), 'annotation workspace should open immediately');
    assert.ok(host.textContent.includes('55 kg DAP'), 'uploaded passage text should be visible');

    assert.equal(requests.length, 1, 'only the upload request should have been made');
    assert.ok(
      requests[0].url.includes('/api/documents?skipNer=true'),
      `expected upload with skipNer=true, got ${requests[0].url}`
    );
  } finally {
    unmount();
  }
});
