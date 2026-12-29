const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const SRC = path.join(__dirname, '..', 'backend', 'src');
const Document = require(path.join(SRC, 'models/Document'));
const SegmentDoc = require(path.join(SRC, 'models/SegmentDoc'));
const documentController = require(path.join(SRC, 'controllers/documentController'));
const entityController = require(path.join(SRC, 'controllers/entityController'));
const { waitForIngestion } = require(path.join(SRC, 'services/segmentStore'));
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

test('SegmentDoc collection storage: fast initial 20-passage upload, background ingestion, paginated fetch, O(1) save, entity-to-relation sync, and export', async (t) => {
  const docStore = new Map();
  const segStore = new Map(); // key: `${docId}:${index}`

  const origDocCreate = Document.create;
  const origDocFindById = Document.findById;
  const origDocUpdateOne = Document.updateOne;
  const origSegInsertMany = SegmentDoc.insertMany;
  const origSegFindOne = SegmentDoc.findOne;
  const origSegFind = SegmentDoc.find;
  const origSegAggregate = SegmentDoc.aggregate;
  const origSegUpdateMany = SegmentDoc.updateMany;
  const origSegDeleteMany = SegmentDoc.deleteMany;

  SegmentDoc.__forceCollection = true;

  Document.create = async (payload) => {
    const rec = {
      ...payload,
      _id: 'doc_col_1',
      toObject() {
        return { ...this };
      },
      async save() {
        docStore.set(String(this._id), this);
        return this;
      },
    };
    docStore.set(String(rec._id), rec);
    return rec;
  };

  Document.findById = async (id) => docStore.get(String(id)) || null;

  Document.updateOne = async (filter, update) => {
    const rec = docStore.get(String(filter._id));
    if (rec && update.$set) {
      Object.assign(rec, update.$set);
    }
    return { modifiedCount: rec ? 1 : 0 };
  };

  SegmentDoc.insertMany = async (docs) => {
    const inserted = docs.map((d) => {
      const rec = {
        ...d,
        _id: `seg_${d.documentId}_${d.index}`,
        toObject() {
          return { ...this };
        },
        async save() {
          segStore.set(`${this.documentId}:${this.index}`, this);
          return this;
        },
      };
      segStore.set(`${d.documentId}:${d.index}`, rec);
      return rec;
    });
    return inserted;
  };

  SegmentDoc.findOne = async (filter) => {
    return segStore.get(`${filter.documentId}:${filter.index}`) || null;
  };

  SegmentDoc.find = (filter) => {
    let items = [...segStore.values()].filter((s) => String(s.documentId) === String(filter.documentId));
    if (filter.index && typeof filter.index === 'object') {
      if (filter.index.$gte !== undefined) items = items.filter((s) => s.index >= filter.index.$gte);
      if (filter.index.$lt !== undefined) items = items.filter((s) => s.index < filter.index.$lt);
      if (Array.isArray(filter.index.$in)) {
        const set = new Set(filter.index.$in);
        items = items.filter((s) => set.has(s.index));
      }
    }
    return {
      sort() {
        items.sort((a, b) => a.index - b.index);
        return this;
      },
      lean() {
        return Promise.resolve(items.map((s) => ({ ...s })));
      },
      then(resolve, reject) {
        return Promise.resolve(items).then(resolve, reject);
      },
    };
  };

  SegmentDoc.aggregate = async () => [{ totalEntities: 45, autoAccepted: 45, needsReview: 0, confSum: 45 }];
  SegmentDoc.updateMany = async () => ({ modifiedCount: 0 });
  SegmentDoc.deleteMany = async () => ({ deletedCount: 0 });

  t.after(() => {
    SegmentDoc.__forceCollection = false;
    Document.create = origDocCreate;
    Document.findById = origDocFindById;
    Document.updateOne = origDocUpdateOne;
    SegmentDoc.insertMany = origSegInsertMany;
    SegmentDoc.findOne = origSegFindOne;
    SegmentDoc.find = origSegFind;
    SegmentDoc.aggregate = origSegAggregate;
    SegmentDoc.updateMany = origSegUpdateMany;
    SegmentDoc.deleteMany = origSegDeleteMany;
  });

  // Build 45 passages with entities & relationships
  const records = Array.from({ length: 45 }, (_, i) => ({
    passage_id: `p_${i}`,
    passage_tag: `PUN-${String(i + 1).padStart(4, '0')}`,
    text: 'Oats: First cutting of early sown oats may be taken during rabi season.',
    entities: [
      { text: 'Oats', entity: 'Crop', level_1: 'FieldCrop' },
      { text: 'First cutting', entity: 'Management Action' },
      { text: 'rabi season', entity: 'Season' },
    ],
    relationships: [
      {
        head_entity: 'Oats',
        head_entity_type: 'Crop',
        relationship: 'has_management_action',
        tail_entity_type: 'Management Action',
        tail_entity: 'First cutting',
      },
      {
        head_entity: 'First cutting',
        head_entity_type: 'Management Action',
        relationship: 'occurs_in_season',
        tail_entity_type: 'Time (TIME)',
        tail_entity: 'rabi season',
      },
    ],
  }));

  // 1. Upload: returns first 20 immediately while ingesting remaining 25 in background
  const uploadRes = makeRes();
  await documentController.upload(
    {
      file: {
        originalname: 'batch_45.jsonl',
        buffer: Buffer.from(records.map((r) => JSON.stringify(r)).join('\n'), 'utf8'),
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
  assert.equal(uploadRes.body.storageMode, 'collection');
  assert.equal(uploadRes.body.totalSegments, 45);
  assert.equal(uploadRes.body.segments.length, 15, 'Only first 15 passages returned immediately');
  assert.equal(uploadRes.body.ingestionStatus, 'ingesting');
  assert.equal(uploadRes.body.segments[0].relationships.length, 2);

  // 1b. Priority jump-ahead: jumping directly to passage 40 BEFORE background finishes
  // immediately builds & returns passages 40..44 without waiting for passages 15..39.
  const jumpRes = makeRes();
  await documentController.getSegments(
    { params: { id: uploadRes.body._id }, query: { from: '40', limit: '5' } },
    jumpRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(jumpRes.body.segments.length, 5, 'Priority jump immediately returns distant passages');
  assert.equal(jumpRes.body.segments[0].index, 40);
  assert.equal(jumpRes.body.segments[4].index, 44);

  // 2. Wait for background ingestion to finish (deduplicating already priority-inserted passages)
  await waitForIngestion(uploadRes.body._id);
  const updatedDoc = await Document.findById(uploadRes.body._id);
  assert.equal(updatedDoc.ingestionStatus, 'complete');
  assert.equal(updatedDoc.ingestedCount, 45);
  assert.equal(segStore.size, 45);

  // 3. Paginated fetch: GET /api/documents/:id/segments?from=20&limit=20
  const pageRes = makeRes();
  await documentController.getSegments(
    { params: { id: uploadRes.body._id }, query: { from: '20', limit: '20' } },
    pageRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(pageRes.body.segments.length, 20);
  assert.equal(pageRes.body.segments[0].index, 20);
  assert.equal(pageRes.body.segments[19].index, 39);

  // 4. Step 1 entity edit -> reject "Oats" and relabel "First cutting" to "Measurement"
  const seg0 = uploadRes.body.segments[0];
  const modifiedEntities = seg0.entities.map((e) => {
    if (e.text === 'Oats') {
      return { ...e, validationStatus: 'rejected', status: 'deleted' };
    }
    if (e.text === 'First cutting') {
      return { ...e, label: 'Measurement', validationStatus: 'relabelled', status: 'edited', isManual: true };
    }
    return { ...e, validationStatus: 'confirmed', status: 'approved' };
  });

  const saveEntRes = makeRes();
  await entityController.saveSegmentEntities(
    {
      params: { id: uploadRes.body._id, segmentIndex: '0' },
      query: { lean: '1' },
      body: { entities: modifiedEntities },
    },
    saveEntRes,
    (err) => {
      throw err;
    }
  );

  assert.equal(saveEntRes.body.ok, true);
  assert.equal(saveEntRes.body.savedRelationships.length, 2);

  const rel0 = saveEntRes.body.savedRelationships[0];
  const rel1 = saveEntRes.body.savedRelationships[1];
  assert.equal(rel0.entitySyncStatus, 'entity_rejected', 'Relationship using rejected "Oats" is flagged');
  assert.equal(rel1.entitySyncStatus, 'entity_relabelled', 'Relationship using relabelled "First cutting" is synced');
  assert.equal(rel1.head_entity_type, 'Measurement', 'Head entity type updated automatically from Step 1');

  // 5. Step 2 relationship verification save (reject rel0, swap+relabel rel1 & click confirm -> stays edited, add 1 manual relationship)
  const verifiedRels = [
    { ...rel0, validationStatus: 'rejected' },
    {
      ...rel1,
      head_entity: rel1.tail_entity,
      head_entity_type: rel1.tail_entity_type,
      tail_entity: rel1.head_entity,
      tail_entity_type: rel1.head_entity_type,
      relationship: 'season_for_action',
      originalRelationship: rel1.relationship,
      originalHeadEntity: rel1.head_entity,
      originalHeadEntityType: rel1.head_entity_type,
      originalTailEntity: rel1.tail_entity,
      originalTailEntityType: rel1.tail_entity_type,
      // Even if client sends 'confirmed', backend must preserve 'edited' + original_llm_prediction
      validationStatus: 'confirmed',
    },
    {
      head_entity: 'First cutting',
      head_entity_type: 'Measurement',
      relationship: 'scheduled_in',
      tail_entity: 'rabi season',
      tail_entity_type: 'Time (TIME)',
      validationStatus: 'added',
      source: 'human',
      isManual: true,
    },
  ];

  const saveRelRes = makeRes();
  await entityController.saveSegmentRelationships(
    {
      params: { id: uploadRes.body._id, segmentIndex: '0' },
      body: { relationships: verifiedRels },
    },
    saveRelRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(saveRelRes.body.ok, true);
  assert.equal(saveRelRes.body.savedCount, 3);
  assert.equal(saveRelRes.body.savedRelationships[1].validationStatus, 'edited');

  // 6. Export preserves Option 1 schema: original_llm_prediction + changes + summary
  const storedSeg0 = await SegmentDoc.findOne({ documentId: uploadRes.body._id, index: 0 });
  const exported = buildValidatedRecords([{ ...updatedDoc, segments: [storedSeg0] }]);
  const rec0 = exported.records[0];
  assert.equal(rec0.relationships.length, 3);
  assert.equal(rec0.relationships[0].validation.status, 'rejected');
  assert.equal(rec0.relationships[0].validation.original_llm_prediction.relationship, 'has_management_action');
  assert.equal(rec0.relationships[1].validation.status, 'edited');
  assert.deepEqual(rec0.relationships[1].validation.changes, ['swapped_direction', 'relabelled_relationship']);
  assert.deepEqual(rec0.relationships[1].validation.original_llm_prediction, {
    head_entity: 'First cutting',
    head_entity_type: 'Measurement',
    relationship: 'occurs_in_season',
    tail_entity_type: 'Time (TIME)',
    tail_entity: 'rabi season',
    source: 'llm',
  });
  assert.equal(rec0.relationships[1].source, 'human');
  assert.equal(rec0.relationships[2].validation.status, 'added');
  assert.equal(rec0.relationships[2].source, 'human');
  assert.deepEqual(rec0.relationship_validation_summary, {
    relationships: 3,
    confirmed: 0,
    rejected: 1,
    edited: 1,
    added: 1,
    unreviewed: 0,
    complete: true,
  });
});
