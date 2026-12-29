/**
 * Local-First Annotation & Validation Engine (Browser IndexedDB).
 *
 * Replaces remote Render + MongoDB Atlas round-trips with instant local
 * parsing (~20 ms), IndexedDB persistence (~2 ms), and local JSONL export (~50 ms).
 */

import {
  idbPutDocument,
  idbGetDocument,
  idbGetLatestDocument,
  idbDeleteDocument,
} from './indexedDbStore.js';
import { parseRawFileContent, computeStats } from './localParser.js';
import {
  buildValidatedRecordsLocal,
  buildAnnotatedRecordsLocal,
  buildLabelStudioTasksLocal,
} from './localExporter.js';
import { syncRelationshipsClient } from '../utils/relationshipSync.js';
import { summariseAnnotatedJsonl } from '../utils/annotatedFile.js';

const memDocs = new Map();
let localIdCounter = 1;
const nextId = (prefix) => `${prefix}_${Date.now().toString(36)}_${(localIdCounter++).toString(36)}`;

async function loadDoc(docId) {
  const key = String(docId);
  if (memDocs.has(key)) return memDocs.get(key);
  const fromDb = await idbGetDocument(key);
  if (fromDb) {
    memDocs.set(key, fromDb);
    return fromDb;
  }
  return null;
}

async function persistDoc(doc) {
  doc.updatedAt = new Date().toISOString();
  memDocs.set(String(doc._id), doc);
  await idbPutDocument(doc);
  return doc;
}

export async function localUploadDocument(file) {
  const text = await file.text();
  const doc = parseRawFileContent(text, file.name || 'document.jsonl');
  await persistDoc(doc);
  return doc;
}

export async function localGetLatestDocument() {
  const latest = await idbGetLatestDocument();
  if (latest?._id) memDocs.set(String(latest._id), latest);
  return latest;
}

export async function localGetDocument(docId) {
  return loadDoc(docId);
}

export async function localDeleteDocument(docId) {
  memDocs.delete(String(docId));
  await idbDeleteDocument(docId);
  return { ok: true };
}

export async function localRestoreDocument(doc) {
  if (!doc?._id) return { ok: false };
  await persistDoc(doc);
  return { ok: true, _id: doc._id, restored: true };
}

export async function localSaveSegmentEntities(docId, segIndex, entities) {
  const doc = await loadDoc(docId);
  if (!doc) throw new Error('Document not found in local storage');
  const idx = Number(segIndex);
  const seg = (doc.segments || []).find((s) => s && Number(s.index) === idx);
  if (!seg) throw new Error('Segment not found');

  const isValidation = doc.kind === 'validate';
  const cleaned = (Array.isArray(entities) ? entities : [])
    .filter((e) => e && typeof e === 'object')
    .map((e) => {
      const copy = { ...e };
      if (!copy._id || String(copy._id).startsWith('temp_')) {
        copy._id = nextId('ent');
      }
      if (isValidation && (copy.status === 'deleted' || copy.validationStatus === 'rejected')) {
        copy.status = 'deleted';
        copy.validationStatus = 'rejected';
      }
      return copy;
    })
    .sort((a, b) => a.start - b.start || b.end - a.end || String(a.label || '').localeCompare(String(b.label || '')));

  seg.entities = cleaned;
  seg.nerStatus = 'done';
  if (seg.nothingToValidate && cleaned.length > 0) seg.nothingToValidate = false;

  if (Array.isArray(seg.relationships) && seg.relationships.length > 0) {
    seg.relationships = syncRelationshipsClient(seg.relationships, seg.entities);
  }

  doc.stats = computeStats(doc.segments);
  await persistDoc(doc);

  return {
    ok: true,
    stats: doc.stats,
    savedCount: seg.entities.length,
    refused: 0,
    savedEntities: seg.entities,
    savedRelationships: seg.relationships || [],
  };
}

export async function localSaveSegmentRelationships(docId, segIndex, relationships) {
  const doc = await loadDoc(docId);
  if (!doc) throw new Error('Document not found in local storage');
  const idx = Number(segIndex);
  const seg = (doc.segments || []).find((s) => s && Number(s.index) === idx);
  if (!seg) throw new Error('Segment not found');

  const REL_STATUSES = ['unreviewed', 'confirmed', 'rejected', 'edited', 'added'];
  const sanitized = [];
  for (const r of Array.isArray(relationships) ? relationships : []) {
    if (!r || typeof r !== 'object') continue;
    const head_entity = String(r.head_entity || '').trim();
    const tail_entity = String(r.tail_entity || '').trim();
    const relationship = String(r.relationship || '').trim();
    if (!head_entity || !tail_entity || !relationship) continue;

    let status = REL_STATUSES.includes(r.validationStatus) ? r.validationStatus : 'unreviewed';
    const origRel = r.originalRelationship ? String(r.originalRelationship).trim() : undefined;
    const origHead = r.originalHeadEntity ? String(r.originalHeadEntity).trim() : undefined;
    const origHeadType = r.originalHeadEntityType ? String(r.originalHeadEntityType).trim() : undefined;
    const origTail = r.originalTailEntity ? String(r.originalTailEntity).trim() : undefined;
    const origTailType = r.originalTailEntityType ? String(r.originalTailEntityType).trim() : undefined;

    const wasModified =
      status !== 'added' &&
      status !== 'rejected' &&
      Boolean(
        (origRel && origRel !== relationship) ||
        (origHead && origHead !== head_entity) ||
        (origTail && origTail !== tail_entity)
      );
    if (wasModified && status === 'confirmed') status = 'edited';

    sanitized.push({
      _id: r._id && !String(r._id).startsWith('temp_') ? r._id : nextId('rel'),
      head_entity,
      head_entity_type: String(r.head_entity_type || '').trim(),
      head_start: Number.isFinite(Number(r.head_start)) ? Number(r.head_start) : undefined,
      head_end: Number.isFinite(Number(r.head_end)) ? Number(r.head_end) : undefined,
      relationship,
      tail_entity,
      tail_entity_type: String(r.tail_entity_type || '').trim(),
      tail_start: Number.isFinite(Number(r.tail_start)) ? Number(r.tail_start) : undefined,
      tail_end: Number.isFinite(Number(r.tail_end)) ? Number(r.tail_end) : undefined,
      evidence: r.evidence ? String(r.evidence).trim() : undefined,
      reasoning: r.reasoning ? String(r.reasoning).trim() : undefined,
      expression_type: r.expression_type ? String(r.expression_type).trim() : undefined,
      extractable: r.extractable ? String(r.extractable).trim() : undefined,
      validationStatus: status,
      originalRelationship: origRel,
      originalHeadEntity: origHead,
      originalHeadEntityType: origHeadType,
      originalTailEntity: origTail,
      originalTailEntityType: origTailType,
      source:
        status === 'edited' || status === 'added' || r.source === 'human' || r.source === 'manual'
          ? 'human'
          : 'llm',
      isManual: Boolean(r.isManual || wasModified || status === 'edited' || status === 'added'),
    });
  }

  seg.relationships = syncRelationshipsClient(sanitized, seg.entities || []);
  await persistDoc(doc);

  return {
    ok: true,
    savedCount: seg.relationships.length,
    savedRelationships: seg.relationships,
  };
}

export async function localResetSegment(docId, segIndex) {
  const doc = await loadDoc(docId);
  if (!doc) throw new Error('Document not found in local storage');
  const seg = (doc.segments || []).find((s) => s && Number(s.index) === Number(segIndex));
  if (!seg) throw new Error('Segment not found');

  seg.entities = JSON.parse(JSON.stringify(seg.originalEntities || []));
  seg.rejectedAnnotations = [];
  if (Array.isArray(seg.originalRelationships)) {
    seg.relationships = syncRelationshipsClient(
      JSON.parse(JSON.stringify(seg.originalRelationships)),
      seg.entities
    );
  }
  doc.stats = computeStats(doc.segments);
  await persistDoc(doc);
  return {
    ok: true,
    stats: doc.stats,
    savedEntities: seg.entities,
    savedRelationships: seg.relationships || [],
  };
}

export async function localAcknowledgeEmptyPassage(docId, segIndex, acknowledged = true) {
  const doc = await loadDoc(docId);
  if (!doc) throw new Error('Document not found in local storage');
  const seg = (doc.segments || []).find((s) => s && Number(s.index) === Number(segIndex));
  if (!seg) throw new Error('Segment not found');
  seg.nothingToValidate = acknowledged;
  await persistDoc(doc);
  return { ok: true, segIndex: seg.index, nothingToValidate: seg.nothingToValidate };
}

export async function localReviewEntity(docId, segIndex, entId, body) {
  const doc = await loadDoc(docId);
  if (!doc) throw new Error('Document not found in local storage');
  const seg = (doc.segments || []).find((s) => s && Number(s.index) === Number(segIndex));
  const ent = seg && (seg.entities || []).find((e) => String(e._id) === String(entId));
  if (!ent) throw new Error('Entity not found');

  if (body.action === 'accept') ent.status = 'approved';
  else if (body.action === 'delete') ent.status = 'deleted';
  else if (body.action === 'edit') {
    if (body.label !== undefined) ent.label = body.label;
    if (body.subtype !== undefined) ent.subtype = body.subtype || undefined;
    if (body.attributes !== undefined) ent.attributes = body.attributes;
    ent.status = 'edited';
    ent.isManual = true;
    if (doc.kind === 'validate') ent.validationStatus = 'relabelled';
  }
  ent.source = 'human';
  doc.stats = computeStats(doc.segments);
  await persistDoc(doc);
  return doc;
}

export async function localAddEntity(docId, segIndex, body) {
  const doc = await loadDoc(docId);
  if (!doc) throw new Error('Document not found in local storage');
  const seg = (doc.segments || []).find((s) => s && Number(s.index) === Number(segIndex));
  if (!seg) throw new Error('Segment not found');
  seg.entities.push({
    _id: nextId('ent'),
    text: String(body.text || '').trim(),
    label: String(body.label || '').trim(),
    subtype: body.subtype ? String(body.subtype).trim() : undefined,
    attributes: body.attributes,
    start: Number(body.start),
    end: Number(body.end),
    confidence: 1.0,
    status: 'approved',
    source: 'human',
    sources: ['manual'],
    isManual: true,
    ...(doc.kind === 'validate' ? { validationStatus: 'added' } : {}),
  });
  doc.stats = computeStats(doc.segments);
  await persistDoc(doc);
  return doc;
}

function triggerBrowserDownload(blob, filename) {
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export function buildExportJsonlString(doc) {
  const records =
    doc.kind === 'validate'
      ? buildValidatedRecordsLocal(doc).records
      : buildAnnotatedRecordsLocal(doc).records;
  return records.map((r) => JSON.stringify(r)).join('\n');
}

export async function localDownloadAnnotatedFile(docId, filename) {
  const doc = await loadDoc(docId);
  if (!doc) throw new Error('Document not found in local storage');
  const text = buildExportJsonlString(doc);
  const blob = new Blob([text], { type: 'application/x-jsonlines; charset=utf-8' });
  triggerBrowserDownload(blob, filename);
  const summary = summariseAnnotatedJsonl(text);
  return { ...summary, filename, bytes: blob.size };
}

export async function localDownloadLabelStudioFile(docId, filename) {
  const doc = await loadDoc(docId);
  if (!doc) throw new Error('Document not found in local storage');
  const tasks = buildLabelStudioTasksLocal(doc);
  const text = JSON.stringify(tasks, null, 2);
  const blob = new Blob([text], { type: 'application/json; charset=utf-8' });
  triggerBrowserDownload(blob, filename);
  return { filename };
}
