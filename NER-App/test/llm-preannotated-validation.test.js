const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const SRC = path.join(__dirname, '..', 'backend', 'src');
const Document = require(path.join(SRC, 'models/Document'));
const documentController = require(path.join(SRC, 'controllers/documentController'));
const entityController = require(path.join(SRC, 'controllers/entityController'));
const { buildValidatedRecords } = require(path.join(SRC, 'services/datasetBuilder'));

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

const SAMPLE_LLM_RECORDS = [
  {
    passage_id: '2c1ea3a0d6bf',
    passage_tag: 'PUN-0004',
    text: 'Oats: First cutting of early sown oats may be taken during rabi season. Avoid frost. Spray 100 litres of water per acre.',
    entities: [
      { text: 'Oats', entity: 'Crop', level_1: 'FieldCrop' },
      { text: 'First cutting', entity: 'Management Action' },
      { text: 'early sown', entity: 'Time' },
      { text: 'oats', entity: 'Crop', level_1: 'FieldCrop' },
      { text: 'rabi season', entity: 'Season' },
      { text: 'frost', entity: 'Weather Risk', level_1: 'Natural_Disaster' },
      { text: '100 litres', entity: 'Measurement', level_1: 'Quantity' },
      { text: 'water', entity: 'Other organisms' },
      { text: 'per acre', entity: 'Field_Area' },
    ],
    relationships: [
      {
        head_entity: 'Oats',
        head_entity_type: 'Crop',
        relationship: 'has_management_action',
        tail_entity_type: 'Management Action',
        tail_entity: 'First cutting',
      },
    ],
    relation_extraction_note: 'Only explicit relations included.',
  },
];

test('LLM pre-annotated JSONL ({ entity, level_1 } without offsets) uploads into validate mode, allows overwriting, and exports cleanly', async (t) => {
  const store = new Map();
  const origCreate = Document.create;
  const origFindById = Document.findById;

  Document.create = async (payload) => {
    const rec = {
      ...payload,
      _id: 'llm_doc_1',
      toObject() {
        return { ...this };
      },
      async save() {
        store.set(this._id, this);
        return this;
      },
    };
    store.set(rec._id, rec);
    return rec;
  };
  Document.findById = async (id) => store.get(String(id)) || null;

  t.after(() => {
    Document.create = origCreate;
    Document.findById = origFindById;
  });

  // 1. Upload LLM pre-annotated JSONL
  const rawJsonl = SAMPLE_LLM_RECORDS.map((r) => JSON.stringify(r)).join('\n');
  const uploadRes = makeRes();
  await documentController.upload(
    {
      file: {
        originalname: 'agri_ner_batch_02_entities_relationships.jsonl',
        buffer: Buffer.from(rawJsonl, 'utf8'),
      },
      query: { skipNer: 'true' },
      body: {},
    },
    uploadRes,
    (err) => {
      throw err;
    }
  );

  assert.equal(uploadRes.statusCode, 201);
  const uploaded = uploadRes.body;
  assert.equal(uploaded.kind, 'validate', 'opens in validation workflow');
  assert.equal(uploaded.ingest.provided, 9, 'all 9 LLM entities loaded');
  assert.equal(uploaded.ingest.skippedOffsets, 0, 'zero skipped offsets');

  const seg = uploaded.segments[0];
  assert.equal(seg.nerStatus, 'provided');

  const byText = new Map(seg.entities.map((e) => [`${e.text}@${e.start}`, e]));
  const oats1 = seg.entities.find((e) => e.text === 'Oats');
  const oats2 = seg.entities.find((e) => e.text === 'oats');
  assert.equal(oats1.start, 0);
  assert.equal(oats1.end, 4);
  assert.equal(oats1.label, 'Crop');
  assert.equal(oats1.subtype, 'FieldCrop');
  assert.ok(oats2.start > oats1.end, 'second occurrence resolved sequentially');

  const season = seg.entities.find((e) => e.text === 'rabi season');
  assert.equal(season.label, 'Time (TIME)');
  assert.equal(season.subtype, 'Season');

  const frost = seg.entities.find((e) => e.text === 'frost');
  assert.equal(frost.label, 'Weather Risk');
  assert.equal(frost.subtype, 'Natural_Disaster');

  const water = seg.entities.find((e) => e.text === 'water');
  assert.equal(water.label, 'Other organisms (OTHER)');

  // 2. Manual annotator overwrites entities:
  //    - relabels "water" -> "Water bodies (WATBO)"
  //    - rejects "early sown"
  //    - confirms all remaining LLM entities
  //    - adds "Spray" as "Management Action"
  const editedEntities = seg.entities.map((e) => {
    if (e.text === 'water') {
      return {
        ...e,
        label: 'Water bodies (WATBO)',
        validationStatus: 'relabelled',
        status: 'edited',
        source: 'human',
        isManual: true,
      };
    }
    if (e.text === 'early sown') {
      return {
        ...e,
        validationStatus: 'rejected',
        status: 'deleted',
        source: 'human',
      };
    }
    return {
      ...e,
      validationStatus: 'confirmed',
      status: 'approved',
      source: 'human',
    };
  });
  const sprayStart = seg.text.indexOf('Spray');
  editedEntities.push({
    text: 'Spray',
    label: 'Management Action',
    start: sprayStart,
    end: sprayStart + 5,
    status: 'approved',
    source: 'human',
    validationStatus: 'added',
    isManual: true,
  });

  const saveRes = makeRes();
  await entityController.saveSegmentEntities(
    {
      params: { id: 'llm_doc_1', segmentIndex: '0' },
      query: { lean: '1' },
      body: { entities: editedEntities },
    },
    saveRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(saveRes.statusCode, 200);
  assert.equal(saveRes.body.ok, true);

  // 3. Export validated file and verify overwrites + preserved relationships
  const { records, totals } = buildValidatedRecords([store.get('llm_doc_1')]);
  assert.equal(records.length, 1);
  const rec = records[0];

  assert.deepEqual(rec.relationships, SAMPLE_LLM_RECORDS[0].relationships, 'relationships preserved verbatim');
  assert.equal(rec.relation_extraction_note, SAMPLE_LLM_RECORDS[0].relation_extraction_note);
  assert.equal(totals.confirmed, 7);
  assert.equal(totals.relabelled, 1);
  assert.equal(totals.rejected, 1);
  assert.equal(totals.added, 1);
  assert.equal(totals.unreviewed, 0);

  const expWater = rec.entities.find((e) => e.text === 'water');
  assert.equal(expWater.type, 'Water bodies (WATBO)');
  assert.equal(expWater.entity, 'Water bodies (WATBO)');
  assert.equal(expWater.validation.status, 'relabelled');
  assert.equal(expWater.validation.original_type, 'Other organisms (OTHER)');

  const expSpray = rec.entities.find((e) => e.text === 'Spray');
  assert.equal(expSpray.type, 'Management Action');
  assert.equal(expSpray.entity, 'Management Action');
  assert.equal(expSpray.validation.status, 'added');
});

test('real agri_ner_batch_02_entities_relationships.jsonl loads all 15 passages and 541 entities with zero skipped offsets', async (t) => {
  const realPath = 'C:\\Users\\Shubham Rana\\Downloads\\agri_ner_batch_02_entities_relationships.jsonl';
  if (!fs.existsSync(realPath)) return;

  const origCreate = Document.create;
  Document.create = async (payload) => ({
    ...payload,
    _id: 'real_batch_02',
    toObject() {
      return { ...this };
    },
  });
  t.after(() => {
    Document.create = origCreate;
  });

  const buf = fs.readFileSync(realPath);
  const res = makeRes();
  await documentController.upload(
    {
      file: { originalname: 'agri_ner_batch_02_entities_relationships.jsonl', buffer: buf },
      query: { skipNer: 'true' },
      body: {},
    },
    res,
    (err) => {
      throw err;
    }
  );

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.kind, 'validate');
  assert.equal(res.body.segments.length, 15);
  assert.equal(res.body.ingest.provided, 541);
  assert.equal(res.body.ingest.skippedOffsets, 0);
});
