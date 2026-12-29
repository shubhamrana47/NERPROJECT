/**
 * Segment Storage Service
 *
 * Abstracts `collection` storage (SegmentDoc collection) vs `embedded` storage
 * (legacy documents and unit tests that mock Document without MongoDB).
 *
 * Also manages in-process background ingestion promises so exports and jump
 * requests can safely await or inspect ongoing chunked ingestion.
 */

const mongoose = require('mongoose');
const Document = require('../models/Document');
const SegmentDoc = require('../models/SegmentDoc');

const activeIngestions = new Map();
const pendingBuilders = new Map();

function registerPendingBuilder(docId, builder) {
  if (!docId || !builder) return;
  pendingBuilders.set(String(docId), builder);
}

function clearPendingBuilder(docId) {
  if (!docId) return;
  pendingBuilders.delete(String(docId));
}

/**
 * Priority on-demand ingestion for distant passage jumps:
 * If a user jumps directly to e.g. passage 300 while background ingestion is
 * still working on passages 16..299, immediately build & insert the requested
 * window so the jump returns in ~100ms instead of waiting for earlier chunks.
 */
async function ensureRangeIngested(docId, from, limit) {
  if (!docId) return false;
  const builder = pendingBuilders.get(String(docId));
  if (!builder || typeof builder.ingestRange !== 'function') return false;
  return builder.ingestRange(from, limit);
}

/**
 * Returns true when we should store new uploads in the separate `segments`
 * collection (always true when MongoDB is connected or SegmentDoc is mocked).
 */
function shouldUseCollectionStorage() {
  if (SegmentDoc.__forceCollection === true) return true;
  if (SegmentDoc.__forceEmbedded === true) return false;
  return mongoose.connection && mongoose.connection.readyState === 1;
}

function isCollectionBacked(doc) {
  return Boolean(doc && doc.storageMode === 'collection');
}

function registerIngestion(docId, promise) {
  if (!docId || !promise) return;
  const key = String(docId);
  activeIngestions.set(key, promise);
  promise.finally(() => {
    if (activeIngestions.get(key) === promise) {
      activeIngestions.delete(key);
    }
  });
}

async function waitForIngestion(docId, timeoutMs = 30000) {
  if (!docId) return;
  const key = String(docId);
  const promise = activeIngestions.get(key);
  if (!promise) return;
  await Promise.race([
    promise.catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

async function getSegment(doc, segmentIndex) {
  const idx = Number(segmentIndex);
  if (isCollectionBacked(doc)) {
    return SegmentDoc.findOne({ documentId: doc._id, index: idx });
  }
  return (doc.segments || []).find((s) => Number(s.index) === idx) || null;
}

async function getSegmentsByIndexes(doc, indexes) {
  const unique = [...new Set((indexes || []).map(Number).filter(Number.isInteger))];
  if (unique.length === 0) return [];
  if (isCollectionBacked(doc)) {
    return SegmentDoc.find({ documentId: doc._id, index: { $in: unique } }).sort({ index: 1 });
  }
  const set = new Set(unique);
  return (doc.segments || []).filter((s) => set.has(Number(s.index)));
}

async function getSegmentsRange(doc, from = 0, limit = 20) {
  const start = Math.max(0, Number(from) || 0);
  const count = Math.max(1, Math.min(Number(limit) || 20, 200));
  if (isCollectionBacked(doc)) {
    return SegmentDoc.find({
      documentId: doc._id,
      index: { $gte: start, $lt: start + count },
    })
      .sort({ index: 1 })
      .lean();
  }
  const all = Array.isArray(doc.segments) ? doc.segments : [];
  return all.slice(start, start + count);
}

async function getAllSegments(doc) {
  if (isCollectionBacked(doc)) {
    await waitForIngestion(doc._id);
    return SegmentDoc.find({ documentId: doc._id }).sort({ index: 1 }).lean();
  }
  return Array.isArray(doc.segments) ? doc.segments : [];
}

/**
 * Persists a single modified segment in O(1) for collection-backed documents,
 * or saves the parent document for legacy embedded documents.
 */
async function saveSingleSegment(doc, seg, { clearExpire = true } = {}) {
  if (isCollectionBacked(doc)) {
    if (clearExpire && seg.expireAt) {
      seg.expireAt = null;
    }
    await seg.save();
    if (clearExpire && (doc.expireAt || doc.exportedAt)) {
      await Document.updateOne(
        { _id: doc._id },
        { $set: { exportedAt: null, expireAt: null } }
      );
      await SegmentDoc.updateMany(
        { documentId: doc._id, expireAt: { $ne: null } },
        { $set: { expireAt: null } }
      );
    }
    return seg;
  }
  await doc.save();
  return seg;
}

/**
 * Recomputes lightweight document stats from the segments collection (or embedded array).
 */
async function recomputeDocumentStats(doc) {
  if (!isCollectionBacked(doc)) {
    const segs = (doc.segments || []).map((s) => ({
      entities: (s.entities || []).filter((e) => e.status !== 'deleted'),
    }));
    const ents = segs.flatMap((s) => s.entities);
    const n = ents.length;
    return {
      totalEntities: n,
      autoAccepted: ents.filter((e) => e.status === 'accepted').length,
      needsReview: ents.filter((e) => e.status === 'review').length,
      avgConfidence: n ? +(ents.reduce((a, e) => a + (Number(e.confidence) || 0), 0) / n).toFixed(4) : 0,
    };
  }

  // Lightweight projection: only fetch status + confidence of non-deleted entities
  const agg = await SegmentDoc.aggregate([
    { $match: { documentId: doc._id } },
    { $unwind: { path: '$entities', preserveNullAndEmptyArrays: false } },
    { $match: { 'entities.status': { $ne: 'deleted' } } },
    {
      $group: {
        _id: null,
        totalEntities: { $sum: 1 },
        autoAccepted: {
          $sum: { $cond: [{ $eq: ['$entities.status', 'accepted'] }, 1, 0] },
        },
        needsReview: {
          $sum: { $cond: [{ $eq: ['$entities.status', 'review'] }, 1, 0] },
        },
        confSum: { $sum: { $ifNull: ['$entities.confidence', 0] } },
      },
    },
  ]);

  if (!agg || agg.length === 0) {
    return { totalEntities: 0, autoAccepted: 0, needsReview: 0, avgConfidence: 0 };
  }
  const row = agg[0];
  const n = row.totalEntities || 0;
  return {
    totalEntities: n,
    autoAccepted: row.autoAccepted || 0,
    needsReview: row.needsReview || 0,
    avgConfidence: n ? +(row.confSum / n).toFixed(4) : 0,
  };
}

async function deleteDocumentSegments(docId) {
  if (!docId) return;
  try {
    await SegmentDoc.deleteMany({ documentId: docId });
  } catch (err) {
    // Ignore when running unit tests without a DB connection
    if (mongoose.connection && mongoose.connection.readyState === 1) {
      throw err;
    }
  }
}

/**
 * Hydrates a document with its segments (used by export / datasetBuilder).
 * Returns a plain-object shape with `.segments` populated.
 */
async function hydrateDocumentForExport(doc) {
  if (!isCollectionBacked(doc)) return doc;
  const segments = await getAllSegments(doc);
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  plain.segments = segments;
  return plain;
}

module.exports = {
  shouldUseCollectionStorage,
  isCollectionBacked,
  registerIngestion,
  waitForIngestion,
  registerPendingBuilder,
  clearPendingBuilder,
  ensureRangeIngested,
  getSegment,
  getSegmentsByIndexes,
  getSegmentsRange,
  getAllSegments,
  saveSingleSegment,
  recomputeDocumentStats,
  deleteDocumentSegments,
  hydrateDocumentForExport,
};
