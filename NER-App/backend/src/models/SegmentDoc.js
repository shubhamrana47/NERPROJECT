const mongoose = require('mongoose');
const entitySchema = require('./Entity');
const relationshipSchema = require('./Relationship');
const { rejectedAnnotationSchema } = entitySchema;

/**
 * Separate MongoDB collection for document segments (`segments`).
 *
 * Storing each passage as its own document removes MongoDB's 16 MB single-document
 * ceiling, enables fast initial upload + background chunked ingestion, and makes
 * per-passage saves O(1) instead of loading and re-saving the entire file.
 */
const segmentDocSchema = new mongoose.Schema(
  {
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
    },
    index: { type: Number, required: true },
    page: Number,
    paragraph: Number,
    path: String,
    section: String,
    heading: String,

    sourceRecord: mongoose.Schema.Types.Mixed,

    passageId: String,
    passageTag: String,
    crops: [String],
    stages: [String],
    subjects: [String],

    nerStatus: {
      type: String,
      enum: ['pending', 'done', 'skipped', 'provided', 'error'],
      default: 'pending',
    },

    nothingToValidate: Boolean,

    text: String,
    entities: [entitySchema],
    originalEntities: [entitySchema],
    rejectedAnnotations: [rejectedAnnotationSchema],
    relationships: [relationshipSchema],
    originalRelationships: [relationshipSchema],

    // Mirrors Document.expireAt so MongoDB Atlas TTL cleanup removes segments
    // automatically when their parent document expires after export.
    expireAt: { type: Date, default: null, index: { expireAfterSeconds: 0 } },
  },
  { minimize: false }
);

segmentDocSchema.index({ documentId: 1, index: 1 }, { unique: true });

const SegmentDoc = mongoose.model('SegmentDoc', segmentDocSchema, 'segments');

module.exports = SegmentDoc;
module.exports.SegmentDoc = SegmentDoc;
module.exports.segmentDocSchema = segmentDocSchema;
