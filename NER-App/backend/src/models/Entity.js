const mongoose = require('mongoose');

const rejectedAnnotationSchema = new mongoose.Schema(
  {
    text: String,
    label: String,
    type: { type: String },
    start: Number,
    end: Number,
    sources: [String],
    source: String,
    confidence: Number,
  },
  { _id: false }
);

const entitySchema = new mongoose.Schema({
  text: String,
  label: String,
  field: { type: String, enum: ['text', 'metadata'], default: undefined },
  subtype: { type: String, default: undefined },
  attributes: { type: mongoose.Schema.Types.Mixed, default: undefined },
  start: Number,
  end: Number,
  confidence: Number,
  // accepted: auto (>= threshold) | review: low confidence, awaiting LLM/human
  // approved / edited / deleted: human decisions
  status: {
    type: String,
    enum: ['accepted', 'review', 'approved', 'edited', 'deleted'],
    default: 'review',
  },
  source: { type: String, enum: ['model', 'llm', 'human', 'manual'], default: 'model' },
  sources: [String],

  /*
   * Validation workflow only, and deliberately a separate axis from `status`
   * above so the annotation workflow is untouched.
   *
   * unreviewed -> nobody has judged it yet (exports omit the validation block)
   * confirmed  -> a person says the pipeline got it right
   * rejected   -> a person says it is wrong. Kept, never deleted: "the pipeline
   *               tagged this and a human disagreed" is the point of the file.
   * relabelled -> kept, with a different type; originalLabel holds what the
   *               pipeline said.
   * added      -> the pipeline missed it and a person marked it. Never part of
   *               the pipeline baseline, so it is removable rather than
   *               rejectable: rejecting your own span records nothing useful.
   */
  validationStatus: {
    type: String,
    enum: ['unreviewed', 'confirmed', 'rejected', 'relabelled', 'added'],
  },
  originalLabel: String,
  originalText: String,
  originalStart: Number,
  originalEnd: Number,
  originalSources: [String],
  runnerUp: String,
  originalRunnerUp: String,
  isManual: { type: Boolean, default: false },
  rejectedAnnotation: { type: rejectedAnnotationSchema, default: undefined },
});

module.exports = entitySchema;
module.exports.rejectedAnnotationSchema = rejectedAnnotationSchema;
