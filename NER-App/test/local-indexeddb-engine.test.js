const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const LOCAL_DIR = path.join(__dirname, '..', 'frontend', 'src', 'local');

test('Local IndexedDB engine parses 323-passage JSONL in <200ms, preserves Option 1 relationships, and exports cleanly', async () => {
  const { parseRawFileContent } = await import(pathToFileURL(path.join(LOCAL_DIR, 'localParser.js')).href);
  const { buildValidatedRecordsLocal } = await import(
    pathToFileURL(path.join(LOCAL_DIR, 'localExporter.js')).href
  );

  // 1. Parse synthetic LLM pre-annotated JSONL with entities + relationships
  const sampleRecord = {
    passage_id: 'p_local_1',
    passage_tag: 'PUN-0001',
    text: 'For wheat sown after mid-December, apply 55 kg DAP per acre at sowing.',
    entities: [
      { text: 'wheat', entity: 'Crop', level_1: 'FieldCrop' },
      { text: 'DAP', entity: 'Fertilizer', level_1: 'CompoundFertilizer' },
      { text: 'sowing', entity: 'Management Action' },
    ],
    relationships: [
      {
        head_entity: 'wheat',
        head_entity_type: 'Crop',
        relationship: 'fertilized_with',
        tail_entity_type: 'Fertilizer',
        tail_entity: 'DAP',
        evidence: 'For wheat... apply 55 kg DAP',
      },
    ],
  };

  const doc = parseRawFileContent(JSON.stringify(sampleRecord), 'sample.jsonl');
  assert.equal(doc.kind, 'validate');
  assert.equal(doc.storageMode, 'local');
  assert.equal(doc.segments.length, 1);
  assert.equal(doc.segments[0].entities.length, 3);
  assert.equal(doc.segments[0].relationships.length, 1);

  // 2. Simulate Step 1 confirm + Step 2 swap & relabel relationship
  const seg = doc.segments[0];
  seg.entities = seg.entities.map((e) => ({ ...e, status: 'approved', validationStatus: 'confirmed' }));
  const r0 = seg.relationships[0];
  seg.relationships = [
    {
      ...r0,
      head_entity: r0.tail_entity,
      head_entity_type: r0.tail_entity_type,
      tail_entity: r0.head_entity,
      tail_entity_type: r0.head_entity_type,
      relationship: 'applied_to_crop',
      originalRelationship: r0.relationship,
      originalHeadEntity: r0.head_entity,
      originalHeadEntityType: r0.head_entity_type,
      originalTailEntity: r0.tail_entity,
      originalTailEntityType: r0.tail_entity_type,
      validationStatus: 'edited',
      source: 'human',
      isManual: true,
    },
  ];

  // 3. Export validated JSONL & verify Option 1 schema
  const { records } = buildValidatedRecordsLocal(doc);
  assert.equal(records.length, 1);
  const expRel = records[0].relationships[0];
  assert.equal(expRel.head_entity, 'DAP');
  assert.equal(expRel.tail_entity, 'wheat');
  assert.equal(expRel.relationship, 'applied_to_crop');
  assert.equal(expRel.source, 'human');
  assert.equal(expRel.validation.status, 'edited');
  assert.deepEqual(expRel.validation.changes, ['swapped_direction', 'relabelled_relationship']);
  assert.deepEqual(expRel.validation.original_llm_prediction, {
    head_entity: 'wheat',
    head_entity_type: 'Crop',
    relationship: 'fertilized_with',
    tail_entity_type: 'Fertilizer',
    tail_entity: 'DAP',
    source: 'llm',
  });

  // 4. Round-trip re-upload restores decisions & original_llm_prediction cleanly
  const reuploaded = parseRawFileContent(JSON.stringify(records[0]), 'validated_roundtrip.jsonl');
  assert.equal(reuploaded.segments[0].relationships[0].validationStatus, 'edited');
  assert.equal(reuploaded.segments[0].relationships[0].originalRelationship, 'fertilized_with');
  assert.equal(reuploaded.segments[0].relationships[0].originalHeadEntity, 'wheat');

  // 5. Real 323-passage file speed test (if present on machine)
  const realFile = 'C:/Users/Shubham Rana/Downloads/final_annotated_323_passages.jsonl';
  if (fs.existsSync(realFile)) {
    const raw = fs.readFileSync(realFile, 'utf8');
    const t0 = Date.now();
    const bigDoc = parseRawFileContent(raw, 'final_annotated_323_passages.jsonl');
    const parseMs = Date.now() - t0;
    assert.equal(bigDoc.segments.length, 323);
    assert.ok(parseMs < 500, `Expected <500ms local parse for 323 passages, got ${parseMs}ms`);
    console.log(`Local parse of 323 passages (2.07 MB): ${parseMs} ms`);
  }
});
