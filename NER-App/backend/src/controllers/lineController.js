/**
 * Line Entity Controller
 * Handles line-level / sentence-level annotation saves and resets
 */

const mongoose = require('mongoose');
const Document = require('../models/Document');
const { computeStats } = require('../services/nerService');
const { cancelExportCleanup } = require('../services/exportCleanup');
const {
  isCollectionBacked,
  getSegment,
  saveSingleSegment,
  recomputeDocumentStats,
} = require('../services/segmentStore');

function clearExportSchedule(doc) {
  if (!doc) return;
  if (doc.expireAt || doc.exportedAt) {
    doc.expireAt = null;
    doc.exportedAt = null;
  }
  cancelExportCleanup(doc._id);
}

/**
 * Echoing the saved document back costs megabytes on a large file (a 5,000
 * segment advisory serialises to ~12MB), and the client already knows what it
 * just sent. With ?lean=1 we reply with the counts and the refreshed stats
 * only. Callers that do not pass it still get the full document, so old and
 * new clients both work.
 */
function isLeanRequest(req) {
  const lean = req.query.lean;
  return lean === '1' || lean === 'true';
}

// PUT /api/documents/:id/segments/:segmentIndex/line-entities
// Save / replace entities for a SINGLE sentence line within a segment
exports.saveLineEntities = async (req, res, next) => {
  try {
    const { id, segmentIndex } = req.params;
    const { sentenceStart, sentenceEnd, entities } = req.body;

    if (sentenceStart == null || sentenceEnd == null) {
      return res.status(400).json({ error: 'sentenceStart and sentenceEnd are required' });
    }
    if (!Array.isArray(entities)) {
      return res.status(400).json({ error: 'entities array is required' });
    }

    const doc = await Document.findById(id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    const seg = await getSegment(doc, segmentIndex);
    if (!seg) return res.status(404).json({ error: 'Segment not found' });

    const sStart = Number(sentenceStart);
    const sEnd = Number(sentenceEnd);

    // Keep entities belonging to other sentences in this segment
    const otherEntities = (seg.entities || []).filter(
      (e) => e.start < sStart || e.start >= sEnd
    );

    // Normalize and sanitize incoming line entities
    const normalizedLineEntities = entities.map((e) => {
      const ent = {
        text: String(e.text || '').trim(),
        label: String(e.label || '').trim(),
        subtype: e.subtype ? String(e.subtype).trim() : undefined,
        attributes:
          e.attributes && typeof e.attributes === 'object' && !Array.isArray(e.attributes)
            ? e.attributes
            : undefined,
        start: Number(e.start),
        end: Number(e.end),
        confidence: e.confidence !== undefined ? Number(e.confidence) : 1.0,
        status: e.status || 'approved',
        source: e.source || 'human',
        validationStatus: e.validationStatus,
        originalLabel: e.originalLabel,
        runnerUp: e.runnerUp !== undefined ? e.runnerUp : (e.runner_up !== undefined ? e.runner_up : undefined),
        originalRunnerUp: e.originalRunnerUp !== undefined ? e.originalRunnerUp : (e.original_runner_up !== undefined ? e.original_runner_up : undefined),
        isManual: Boolean(e.isManual || e.validationStatus === 'relabelled' || (e.source === 'human' && e.status === 'edited')),
      };
      if (e._id && mongoose.Types.ObjectId.isValid(e._id) && !String(e._id).startsWith('temp_')) {
        ent._id = e._id;
      }
      return ent;
    });

    // Merge other sentences' entities with this line's entities
    seg.entities = [...otherEntities, ...normalizedLineEntities].sort(
      (a, b) => a.start - b.start || a.end - b.end
    );
    seg.nerStatus = 'done';

    // Recompute document statistics
    clearExportSchedule(doc);
    await saveSingleSegment(doc, seg);
    if (isCollectionBacked(doc)) {
      doc.stats = await recomputeDocumentStats(doc);
      await Document.updateOne({ _id: doc._id }, { $set: { stats: doc.stats } });
    } else {
      doc.stats = computeStats(
        doc.segments.map((s) => ({ entities: s.entities.filter((e) => e.status !== 'deleted') }))
      );
      await doc.save();
    }

    res.json({
      ok: true,
      ...(isLeanRequest(req)
        ? {
            stats: doc.stats,
            // Just this line's stored spans, so the client can swap the
            // placeholder ids it generated for the real ones.
            savedEntities: seg.entities.filter((e) => e.start >= sStart && e.start < sEnd),
          }
        : { doc }),
      savedCount: normalizedLineEntities.length,
      lineSummary: {
        segIndex: Number(segmentIndex),
        sentenceStart: sStart,
        sentenceEnd: sEnd,
        entitiesCount: normalizedLineEntities.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/documents/:id/segments/:segmentIndex/reset-line
// Reset a single line's entities back to original model output
exports.resetLine = async (req, res, next) => {
  try {
    const { id, segmentIndex } = req.params;
    const { sentenceStart, sentenceEnd } = req.body;

    if (sentenceStart == null || sentenceEnd == null) {
      return res.status(400).json({ error: 'sentenceStart and sentenceEnd are required' });
    }

    const doc = await Document.findById(id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    const seg = await getSegment(doc, segmentIndex);
    if (!seg) return res.status(404).json({ error: 'Segment not found' });

    const sStart = Number(sentenceStart);
    const sEnd = Number(sentenceEnd);

    // Keep other sentences' entities
    const otherEntities = (seg.entities || []).filter(
      (e) => e.start < sStart || e.start >= sEnd
    );

    // Extract original entities for this line from originalEntities
    const origSource =
      Array.isArray(seg.originalEntities) && seg.originalEntities.length > 0
        ? seg.originalEntities
        : (seg.entities || []).filter((e) => e.source !== 'human');

    const origLineEntities = origSource
      .filter((e) => e.start >= sStart && e.start < sEnd)
      .map((e) => ({
        text: e.text,
        label: e.label,
        start: e.start,
        end: e.end,
        confidence: e.confidence !== undefined ? Number(e.confidence) : 1.0,
        status: Number(e.confidence ?? 1.0) >= (doc.threshold || 0.75) ? 'accepted' : 'review',
        source: 'model',
      }));

    seg.entities = [...otherEntities, ...origLineEntities].sort(
      (a, b) => a.start - b.start || a.end - b.end
    );

    clearExportSchedule(doc);
    await saveSingleSegment(doc, seg);
    if (isCollectionBacked(doc)) {
      doc.stats = await recomputeDocumentStats(doc);
      await Document.updateOne({ _id: doc._id }, { $set: { stats: doc.stats } });
    } else {
      doc.stats = computeStats(
        doc.segments.map((s) => ({ entities: s.entities.filter((e) => e.status !== 'deleted') }))
      );
      await doc.save();
    }

    res.json({
      ok: true,
      ...(isLeanRequest(req) ? { stats: doc.stats } : { doc }),
      resetCount: origLineEntities.length,
      lineSummary: {
        segIndex: Number(segmentIndex),
        sentenceStart: sStart,
        sentenceEnd: sEnd,
        entitiesCount: origLineEntities.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/documents/:id/segments/:segmentIndex/nothing-to-validate
// Records that a person read a passage holding no entities and had nothing to
// mark. Without this an unopened passage is indistinguishable from a checked one.
exports.acknowledgeEmptyPassage = async (req, res, next) => {
  try {
    const { id, segmentIndex } = req.params;
    const acknowledged = req.body?.acknowledged !== false;

    const doc = await Document.findById(id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const seg = await getSegment(doc, segmentIndex);
    if (!seg) return res.status(404).json({ error: 'Segment not found' });

    if ((seg.entities || []).length > 0) {
      return res.status(409).json({
        error: 'This passage has entities to validate, so it cannot be marked as empty.',
      });
    }

    seg.nothingToValidate = acknowledged;
    clearExportSchedule(doc);
    await saveSingleSegment(doc, seg);

    res.json({ ok: true, segIndex: seg.index, nothingToValidate: seg.nothingToValidate });
  } catch (err) {
    next(err);
  }
};
