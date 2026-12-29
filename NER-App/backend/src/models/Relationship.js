const mongoose = require('mongoose');

const relationshipSchema = new mongoose.Schema({
  head_entity: String,
  head_entity_type: String,
  head_start: Number,
  head_end: Number,
  relationship: String,
  tail_entity: String,
  tail_entity_type: String,
  tail_start: Number,
  tail_end: Number,
  evidence: String,
  reasoning: String,
  expression_type: String,
  extractable: String,
  validationStatus: {
    type: String,
    enum: ['unreviewed', 'confirmed', 'rejected', 'edited', 'added'],
    default: 'unreviewed',
  },
  originalRelationship: String,
  originalHeadEntity: String,
  originalHeadEntityType: String,
  originalTailEntity: String,
  originalTailEntityType: String,
  source: { type: String, enum: ['llm', 'human', 'manual'], default: 'llm' },
  isManual: { type: Boolean, default: false },
  entitySyncStatus: {
    type: String,
    enum: ['ok', 'entity_rejected', 'entity_relabelled'],
    default: 'ok',
  },
  entitySyncNote: String,
});

module.exports = relationshipSchema;
