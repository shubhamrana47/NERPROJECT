/**
 * Client-side JSON / JSONL parser & entity/relationship normalizer.
 *
 * Exact browser equivalent of backend/src/services/jsonParser.js +
 * documentController.js so uploaded files open in ~20 ms locally with
 * 100% parity across validation, annotation, and resume workflows.
 */

import { syncRelationshipsClient } from '../utils/relationshipSync.js';

export const CANONICAL_TYPES = [
  'Agri_Waste',
  'Agricultural infrastructure (AGFA)',
  'Agricultural machinery (AGEQ)',
  'Crop',
  'CropGrowthStage',
  'Cultivar (CUL)',
  'Disease',
  'Fertilizer',
  'Field_Area',
  'InsectPest',
  'Location (LOC)',
  'Management Action',
  'Measurement',
  'Money',
  'Organization (ORG)',
  'Other organisms (OTHER)',
  'Part',
  'Person',
  'Pesticide',
  'Products (PRO)',
  'SeedOrPlantingMaterial',
  'Soil types (SOIL)',
  'SoilNutrientElements',
  'Symptom',
  'Time (TIME)',
  'Water bodies (WATBO)',
  'Weather',
  'Weather Risk',
  'Weed',
];

const CANONICAL_MAP = {
  ...Object.fromEntries(
    CANONICAL_TYPES.map((t) => [t.toLowerCase().replace(/[\s_/\-()]+/g, ''), t])
  ),
  agriculturalinfrastructure: 'Agricultural infrastructure (AGFA)',
  agriculturalmachinery: 'Agricultural machinery (AGEQ)',
  agriculturaltechnologiesagte: 'Management Action',
  agriculturaltechnologies: 'Management Action',
  managementactionagte: 'Management Action',
  agriprocess: 'Management Action',
  cropgrowthstage: 'CropGrowthStage',
  cropgrowthstageperiodper: 'CropGrowthStage',
  period: 'CropGrowthStage',
  periodper: 'CropGrowthStage',
  growthstage: 'CropGrowthStage',
  variety: 'Cultivar (CUL)',
  cultivar: 'Cultivar (CUL)',
  location: 'Location (LOC)',
  organization: 'Organization (ORG)',
  otherorganisms: 'Other organisms (OTHER)',
  partpart: 'Part',
  plantpart: 'Part',
  products: 'Products (PRO)',
  soil: 'Soil types (SOIL)',
  soiltypes: 'Soil types (SOIL)',
  soiltype: 'Soil types (SOIL)',
  soitype: 'Soil types (SOIL)',
  time: 'Time (TIME)',
  waterbodies: 'Water bodies (WATBO)',
  naturaldisaster: 'Weather Risk',
  weatherwarning: 'Weather Risk',
  weatherrisk: 'Weather Risk',
  meterologicalphenomenon: 'Weather',
  meteorologicalphenomenon: 'Weather',
  quantity: 'Measurement',
  otherquantity: 'Measurement',
};

export function normalizeLabel(rawLabel) {
  if (!rawLabel) return 'Other';
  const clean = String(rawLabel).replace(/^[BI]-/i, '').trim();
  const key = clean.toLowerCase().replace(/[\s_/\-()]+/g, '');
  return CANONICAL_MAP[key] || clean;
}

export function resolveCanonicalLabelAndSubtype(rawEntity, rawLevel1, rawLevel2, rawSubtype) {
  const ent = String(rawEntity ?? '').trim();
  const l1 = String(rawLevel1 ?? '').trim();
  const l2 = String(rawLevel2 ?? '').trim();
  const sub = String(rawSubtype ?? '').trim();

  const entKey = ent.toLowerCase().replace(/[\s_/\-()]+/g, '');
  const l1Key = l1.toLowerCase().replace(/[\s_/\-()]+/g, '');

  if (entKey === 'weatherrisk') {
    const resolvedSub = sub || (l1 && l2 ? `${l1} > ${l2}` : l1 || undefined);
    return { label: 'Weather Risk', subtype: resolvedSub };
  }
  if (entKey === 'naturaldisaster') {
    return { label: 'Weather Risk', subtype: sub || 'Natural_Disaster' };
  }
  if (entKey === 'weatherwarning') {
    return { label: 'Weather Risk', subtype: sub || 'WeatherWarning' };
  }
  if (entKey === 'season') {
    return { label: 'Time (TIME)', subtype: sub || 'Season' };
  }

  const label = CANONICAL_TYPES.includes(ent) ? ent : normalizeLabel(ent);
  let subtype = sub || undefined;
  if (!subtype) {
    if (l1 && l2) subtype = `${l1} > ${l2}`;
    else if (l1) subtype = l1;
  }
  return { label, subtype };
}

const EXCLUDED_SECTION_KEYWORDS = [
  'table of contents',
  'contents',
  'forecast summary',
  'weather warning',
  'weather warnings',
  'gramin krishi mausam',
  'agromet advisory bulletin',
  'parameter',
  'disclaimer',
];

const KNOWN_ADVISORY_TITLES = [
  'crop specific advisory',
  'crop advisory',
  'horticulture specific advisory',
  'horticulture advisory',
  'live stock specific advisory',
  'livestock specific advisory',
  'animal husbandry',
  'general advisory',
  'sms advisory',
  'impact based advisories',
  'impact based advisory',
  'associated agromet advisories',
];

const DUMMY_VALUES = new Set(['no impact', 'no warning', 'none', 'nil', 'n/a', '-']);
const VALIDATION_STATUSES = ['unreviewed', 'confirmed', 'rejected', 'relabelled', 'added'];
const REL_VALIDATION_STATUSES = ['unreviewed', 'confirmed', 'rejected', 'edited', 'added'];

function isDummyText(str) {
  if (!str) return true;
  return DUMMY_VALUES.has(String(str).trim().toLowerCase());
}

function toStringList(value) {
  if (value == null) return [];
  const list = Array.isArray(value) ? value : String(value).split(/[;,]/);
  return list.map((v) => String(v ?? '').trim()).filter((v) => v && !isDummyText(v));
}

function firstString(...values) {
  for (const v of values) {
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

function describeSubject(crops, stages) {
  if (!crops.length && !stages.length) return '';
  const crop = crops.join(' / ');
  const stage = stages.join(' / ');
  if (crop && stage) return `${crop} (${stage})`;
  return crop || stage;
}

const looksProvided = (e) =>
  e &&
  typeof e === 'object' &&
  ((typeof e.type === 'string' && e.type.trim() !== '') ||
    (typeof e.entity === 'string' && e.entity.trim() !== ''));
const looksAnnotated = (e) =>
  e && typeof e === 'object' && typeof e.label === 'string' && e.label.trim() !== '';

function classifyEntities(value) {
  if (!Array.isArray(value) || value.length === 0) return {};
  if (value.some(looksAnnotated)) return { importedEntities: value };
  if (value.some(looksProvided)) return { providedEntities: value };
  return {};
}

function parseSectionContent(section) {
  const parts = [];
  const tables = Array.isArray(section.tables) ? section.tables : [];
  const textBlocks = Array.isArray(section.text_blocks) ? section.text_blocks : [];
  const listItems = Array.isArray(section.list_items) ? section.list_items : [];

  tables.forEach((t) => {
    const rows = Array.isArray(t.rows) ? t.rows : [];
    rows.forEach((r) => {
      if (r && typeof r === 'object' && !Array.isArray(r)) {
        let itemLabel = '';
        let advisoryText = '';
        Object.entries(r).forEach(([k, v]) => {
          const val = String(v ?? '').trim();
          if (!val) return;
          if (k.toLowerCase().includes('advisory')) advisoryText = val;
          else itemLabel = val;
        });
        if (advisoryText && !isDummyText(advisoryText)) {
          if (itemLabel && !advisoryText.toLowerCase().startsWith(itemLabel.toLowerCase())) {
            parts.push(`${itemLabel}: ${advisoryText}`);
          } else {
            parts.push(advisoryText);
          }
        }
      } else if (Array.isArray(r)) {
        const rowStr = r.map((c) => String(c ?? '').trim()).filter(Boolean).join(' ');
        if (rowStr && !isDummyText(rowStr)) parts.push(rowStr);
      }
    });
  });

  textBlocks.forEach((tb) => {
    const text = String(typeof tb === 'string' ? tb : tb?.text ?? '').trim();
    if (!text || isDummyText(text)) return;
    const tLower = text.toLowerCase();
    if (
      tLower.startsWith('mausam mobileapp link') ||
      tLower.startsWith('meghdoot mobileapp link') ||
      tLower.startsWith('damini mobileapp link')
    ) {
      return;
    }
    parts.push(text);
  });

  listItems.forEach((li) => {
    const text = String(typeof li === 'string' ? li : li?.text ?? '').trim();
    if (text && !isDummyText(text)) parts.push(text);
  });

  return parts;
}

export function parseDocumentJson(json) {
  const segments = [];
  const add = (text, meta, minWords = 3) => {
    text = String(text || '').trim();
    if (text && text.split(/\s+/).length >= minWords) {
      segments.push({ index: segments.length, text, ...meta });
    }
  };

  const root = Array.isArray(json) ? json : [json];
  let processedSections = false;

  root.forEach((docItem) => {
    if (docItem && Array.isArray(docItem.sections)) {
      docItem.sections.forEach((s) => {
        const heading = (s.heading || '').trim();
        const hdLower = heading.toLowerCase();
        let tableAdvisoryHeader = null;
        if (Array.isArray(s.tables)) {
          s.tables.forEach((t) => {
            (t.headers || []).forEach((h) => {
              if (String(h).toLowerCase().includes('advisory')) tableAdvisoryHeader = h;
            });
          });
        }
        if (EXCLUDED_SECTION_KEYWORDS.some((kw) => hdLower.includes(kw))) return;
        let isAdvisory = false;
        let cleanTitle = heading;
        if (KNOWN_ADVISORY_TITLES.some((t) => hdLower.includes(t))) isAdvisory = true;
        else if (hdLower.includes('advisory') || hdLower.includes('advisories')) isAdvisory = true;
        else if ((heading === '__preamble__' || !heading || hdLower.includes('preamble')) && tableAdvisoryHeader) {
          isAdvisory = true;
          cleanTitle = tableAdvisoryHeader;
        }
        if (!isAdvisory) return;
        const parts = parseSectionContent(s);
        if (parts.length > 0) {
          const combinedSectionText = parts.join('\n\n').trim();
          const pageNo = Array.isArray(s.page_range) ? s.page_range[0] : (s.page ?? 1);
          const normalizedTitle = cleanTitle
            .replace(/[:\s]+$/, '')
            .replace(/^__preamble__$/i, 'Crop Specific Advisory');
          add(combinedSectionText, { section: normalizedTitle, heading: heading || normalizedTitle, page: pageNo });
          processedSections = true;
        }
      });
    }
  });
  if (processedSections && segments.length > 0) return segments;

  let usedPages = false;
  root.forEach((item) => {
    if (item && Array.isArray(item.pages)) {
      item.pages.forEach((pg, i) => {
        const pageNo = pg.page ?? pg.page_number ?? pg.pageNumber ?? i + 1;
        const paras = pg.paragraphs || pg.paras;
        if (Array.isArray(paras)) {
          const validParas = paras
            .map((p) => (typeof p === 'string' ? p : p?.text || p?.content || ''))
            .map((t) => t.trim())
            .filter((t) => t && !/^table of contents/i.test(t) && !isDummyText(t));
          if (validParas.length > 0) {
            add(validParas.join('\n\n'), { page: pageNo, section: `Page ${pageNo} Advisory` });
          }
        } else {
          const t = pg.text || pg.content;
          if (typeof t === 'string' && t.trim() && !/^table of contents/i.test(t.trim())) {
            add(t.trim(), { page: pageNo, section: `Page ${pageNo} Advisory` });
          }
        }
      });
      usedPages = true;
    }
  });
  if (usedPages && segments.length > 0) return segments;

  root.forEach((item) => {
    if (item && Array.isArray(item.test_cases)) {
      item.test_cases.forEach((tc, i) => {
        if (tc && typeof tc.text === 'string') {
          add(tc.text, { section: tc.id || `Test Case ${i + 1}` });
        }
      });
    }
  });
  if (segments.length > 0) return segments;

  let usedRecords = false;
  root.forEach((item, i) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return;
    const candidate =
      item.text || item.sentence || item.line_text || item.content || item.advisory || item.passage;
    if (typeof candidate !== 'string' || !candidate.trim()) return;

    const crops = toStringList(item.crops ?? item.crop);
    const stages = toStringList(item.stages ?? item.stage);
    const subjects = toStringList(item.subjects ?? item.subject);
    const passageTag = firstString(item.passage_tag, item.passageTag, item.tag);
    const passageId = firstString(item.passage_id, item.passageId, item.id, item.uid);

    const label =
      firstString(item.section, item.heading) ||
      (subjects.length ? subjects.join('; ') : '') ||
      describeSubject(crops, stages) ||
      passageTag ||
      `Passage ${i + 1}`;

    add(
      candidate.trim(),
      {
        sourceRecord: item,
        ...classifyEntities(item.entities),
        ...(Array.isArray(item.metadata_entities) && item.metadata_entities.length > 0
          ? { importedMetadataEntities: item.metadata_entities }
          : {}),
        passageId,
        passageTag,
        crops,
        stages,
        subjects,
        section: label,
        heading: passageTag || label,
        page: typeof item.page === 'number' ? item.page : undefined,
      },
      1
    );
    usedRecords = true;
  });
  if (usedRecords && segments.length > 0) return segments;

  const walk = (node, path) => {
    if (typeof node === 'string') {
      const trimmed = node.trim();
      if (!/^table of contents/i.test(trimmed) && !isDummyText(trimmed) && trimmed.split(/\s+/).length >= 3) {
        add(trimmed, { path });
      }
    } else if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${path}[${i}]`));
    } else if (node && typeof node === 'object') {
      Object.entries(node).forEach(([k, v]) => walk(v, path ? `${path}.${k}` : k));
    }
  };
  walk(json, '');
  return segments;
}

const isWordChar = (ch) => Boolean(ch && /[A-Za-z0-9]/.test(ch));

function hasCleanBoundaries(text, start, end) {
  const first = text[start];
  const last = text[end - 1];
  const before = start > 0 ? text[start - 1] : '';
  const after = end < text.length ? text[end] : '';
  return (!isWordChar(first) || !isWordChar(before)) && (!isWordChar(last) || !isWordChar(after));
}

function findNextMatch(text, lower, needle, needleLower, fromPos, usedKeys, { exactCase, requireBoundary, allowUsed }) {
  const hay = exactCase ? text : lower;
  const sub = exactCase ? needle : needleLower;
  let pos = Math.max(0, fromPos);
  while (pos <= hay.length - sub.length) {
    const idx = hay.indexOf(sub, pos);
    if (idx === -1) return -1;
    const end = idx + needle.length;
    const key = `${idx}:${end}`;
    if ((!requireBoundary || hasCleanBoundaries(text, idx, end)) && (allowUsed || !usedKeys.has(key))) {
      return idx;
    }
    pos = idx + 1;
  }
  return -1;
}

function resolveProvidedOffsets(provided, text) {
  const lower = text.toLowerCase();
  const usedKeys = new Set();
  let cursor = 0;

  return provided.map((raw) => {
    if (!raw || typeof raw !== 'object') return raw;
    const entityText = String(raw.text ?? '').trim();
    if (!entityText) return raw;

    const hasExplicitOffsets =
      raw.start !== undefined &&
      raw.end !== undefined &&
      Number.isFinite(Number(raw.start)) &&
      Number.isFinite(Number(raw.end));

    if (hasExplicitOffsets) {
      const s = Number(raw.start);
      const e = Number(raw.end);
      if (e > s && e <= text.length && text.slice(s, e) === entityText) {
        usedKeys.add(`${s}:${e}`);
        if (s >= cursor) cursor = e;
      }
      return raw;
    }

    const needleLower = entityText.toLowerCase();
    const attempts = [
      [cursor, true, true, false],
      [cursor, false, true, false],
      [0, true, true, false],
      [0, false, true, false],
      [cursor, true, false, false],
      [cursor, false, false, false],
      [0, true, false, false],
      [0, false, false, false],
      [0, false, true, true],
      [0, false, false, true],
    ];

    let idx = -1;
    for (const [fromPos, exactCase, requireBoundary, allowUsed] of attempts) {
      idx = findNextMatch(text, lower, entityText, needleLower, fromPos, usedKeys, {
        exactCase,
        requireBoundary,
        allowUsed,
      });
      if (idx !== -1) break;
    }
    if (idx === -1) return raw;

    const end = idx + entityText.length;
    usedKeys.add(`${idx}:${end}`);
    if (idx >= cursor) cursor = end;
    return { ...raw, start: idx, end, text: text.slice(idx, end) };
  });
}

const isAddedByHand = (e) => {
  if (!e || typeof e !== 'object') return false;
  if (e.validationStatus === 'added' || e.validation?.status === 'added') return true;
  if (
    e.rejectedAnnotation ||
    e.rejected_annotation ||
    (Array.isArray(e.originalSources) &&
      e.originalSources.some((s) => s !== 'human' && s !== 'manual'))
  ) {
    return false;
  }
  const srcs = Array.isArray(e.sources) ? e.sources : e.source ? [e.source] : [];
  if (srcs.length > 0 && srcs.every((s) => s === 'human' || s === 'manual')) return true;
  return false;
};

let idSeq = 1;
const makeLocalId = (prefix = 'loc') => `${prefix}_${Date.now().toString(36)}_${(idSeq++).toString(36)}`;

function buildProvidedEntities(provided, text, ingest) {
  const out = [];
  const resolvedSourceEntities = [];
  const withOffsets = resolveProvidedOffsets(provided, text);

  for (const raw of withOffsets) {
    if (!raw || typeof raw !== 'object') continue;
    const entityText = String(raw.text ?? '').trim();
    const rawType = String(raw.type ?? raw.entity ?? '').trim();
    const start = Number(raw.start);
    const end = Number(raw.end);

    const usable =
      entityText &&
      rawType &&
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      end > start &&
      end <= text.length &&
      text.slice(start, end) === entityText;

    if (!usable) {
      ingest.skippedOffsets += 1;
      continue;
    }

    const { label, subtype: resolvedSubtype } = resolveCanonicalLabelAndSubtype(
      rawType,
      raw.level_1,
      raw.level_2,
      raw.subtype
    );
    const block = raw.validation && typeof raw.validation === 'object' ? raw.validation : null;
    const restored = block && VALIDATION_STATUSES.includes(block.status) ? block.status : 'unreviewed';
    if (block && restored !== 'unreviewed') ingest.restoredDecisions += 1;

    const statusFor = {
      unreviewed: 'accepted',
      confirmed: 'approved',
      rejected: 'deleted',
      relabelled: 'edited',
      added: 'approved',
    };

    const rawRunnerUp =
      raw.runner_up_label ||
      raw.runner_up_type ||
      raw.runner_up_entity ||
      raw.runnerUp ||
      (typeof raw.runner_up === 'string' ? raw.runner_up : raw.runner_up?.label || raw.runner_up?.type || raw.runner_up?.token) ||
      raw.runner_up_token?.token ||
      (typeof raw.runner_up_token === 'string' ? raw.runner_up_token : null);

    let parsedRunnerUp = undefined;
    if (rawRunnerUp && typeof rawRunnerUp === 'string' && rawRunnerUp.trim()) {
      const clean = rawRunnerUp.trim();
      parsedRunnerUp = CANONICAL_TYPES.includes(clean) ? clean : normalizeLabel(clean);
    }

    const origLabel =
      restored === 'added'
        ? undefined
        : String(block?.original_type || raw.rejected_annotation?.type || raw.rejected_annotation?.label || label);
    const isManuallyChanged = restored === 'relabelled' || Boolean(raw.isManual) || Boolean(raw.rejected_annotation);
    const finalRunnerUp = isManuallyChanged && origLabel ? origLabel : parsedRunnerUp;

    const rawSources = Array.isArray(raw.sources)
      ? raw.sources.map((s) => String(s))
      : raw.source
      ? [String(raw.source)]
      : raw.entity && !raw.type
      ? ['llm']
      : undefined;

    const rejBlock = raw.rejected_annotation || raw.rejectedAnnotation || block?.rejected_annotation;
    const origSources = Array.isArray(rejBlock?.sources) ? rejBlock.sources.map((s) => String(s)) : rawSources;

    resolvedSourceEntities.push({
      ...raw,
      text: entityText,
      type: raw.type || label,
      ...(resolvedSubtype && !raw.subtype ? { subtype: resolvedSubtype } : {}),
      start,
      end,
      ...(rawSources && !raw.sources ? { sources: rawSources } : {}),
    });

    out.push({
      _id: makeLocalId('ent'),
      text: entityText,
      label: restored === 'relabelled' && block.type ? String(block.type).trim() || label : label,
      subtype: resolvedSubtype,
      attributes:
        raw.attributes && typeof raw.attributes === 'object' && !Array.isArray(raw.attributes)
          ? raw.attributes
          : undefined,
      start,
      end,
      confidence: Number.isFinite(Number(raw.score)) ? Number(raw.score) : 1,
      status: statusFor[restored],
      source: restored === 'unreviewed' || restored === 'rejected' ? 'llm' : 'human',
      sources: rawSources,
      validationStatus: restored,
      originalLabel: origLabel,
      originalText: rejBlock?.text || entityText,
      originalStart: rejBlock?.start !== undefined ? Number(rejBlock.start) : start,
      originalEnd: rejBlock?.end !== undefined ? Number(rejBlock.end) : end,
      originalSources: origSources,
      runnerUp: finalRunnerUp,
      originalRunnerUp: parsedRunnerUp,
      isManual: isManuallyChanged,
      ...(rejBlock
        ? {
            rejectedAnnotation: {
              text: String(rejBlock.text || entityText),
              label: String(rejBlock.label || rejBlock.type || origLabel || label),
              type: String(rejBlock.type || rejBlock.label || origLabel || label),
              start: rejBlock.start !== undefined ? Number(rejBlock.start) : start,
              end: rejBlock.end !== undefined ? Number(rejBlock.end) : end,
              sources: Array.isArray(rejBlock.sources) ? rejBlock.sources.map(String) : origSources || ['llm'],
              source: String(rejBlock.source || (Array.isArray(rejBlock.sources) && rejBlock.sources[0]) || 'llm'),
              confidence: Number.isFinite(Number(rejBlock.confidence ?? rejBlock.score ?? raw.score))
                ? Number(rejBlock.confidence ?? rejBlock.score ?? raw.score)
                : 1,
            },
          }
        : {}),
    });
    ingest.provided += 1;
  }

  const bySpanKey = new Map();
  for (const item of out) {
    const k = `${item.start}:${item.end}:${String(item.label || '').trim().toLowerCase()}`;
    const existing = bySpanKey.get(k);
    if (!existing) {
      bySpanKey.set(k, item);
    } else {
      const itemHasRej = Boolean(item.rejectedAnnotation);
      const existingHasRej = Boolean(existing.rejectedAnnotation);
      const itemIsPipeline = !isAddedByHand(item);
      const existingIsPipeline = !isAddedByHand(existing);
      if ((itemHasRej && !existingHasRej) || (itemIsPipeline && !existingIsPipeline)) {
        bySpanKey.set(k, item);
      }
    }
  }

  return {
    entities: [...bySpanKey.values()].sort((a, b) => a.start - b.start || b.end - a.end),
    resolvedSourceEntities,
  };
}

function buildProvidedRelationships(rawRelationships, entities = []) {
  if (!Array.isArray(rawRelationships) || rawRelationships.length === 0) return [];
  const out = [];
  for (const raw of rawRelationships) {
    if (!raw || typeof raw !== 'object') continue;
    const headText = String(raw.head_entity ?? raw.head ?? '').trim();
    const tailText = String(raw.tail_entity ?? raw.tail ?? '').trim();
    const relName = String(raw.relationship ?? raw.relation ?? raw.type ?? '').trim();
    if (!headText || !tailText || !relName) continue;

    const headTypeRaw = String(raw.head_entity_type ?? raw.head_type ?? '').trim();
    const tailTypeRaw = String(raw.tail_entity_type ?? raw.tail_type ?? '').trim();
    const headType = headTypeRaw ? (CANONICAL_TYPES.includes(headTypeRaw) ? headTypeRaw : normalizeLabel(headTypeRaw)) : '';
    const tailType = tailTypeRaw ? (CANONICAL_TYPES.includes(tailTypeRaw) ? tailTypeRaw : normalizeLabel(tailTypeRaw)) : '';

    const block = raw.validation && typeof raw.validation === 'object' ? raw.validation : null;
    const origPred =
      block?.original_llm_prediction && typeof block.original_llm_prediction === 'object'
        ? block.original_llm_prediction
        : null;
    const restored = block && REL_VALIDATION_STATUSES.includes(block.status) ? block.status : 'unreviewed';
    const isAdded =
      restored === 'added' ||
      (!origPred && restored === 'unreviewed' && (raw.source === 'human' || raw.source === 'manual'));

    const origRel = String(origPred?.relationship || block?.original_relationship || raw.originalRelationship || relName);
    const origHead = String(origPred?.head_entity || block?.original_head_entity || raw.originalHeadEntity || headText);
    const origHeadType = String(origPred?.head_entity_type || block?.original_head_entity_type || raw.originalHeadEntityType || headType);
    const origTail = String(origPred?.tail_entity || block?.original_tail_entity || raw.originalTailEntity || tailText);
    const origTailType = String(origPred?.tail_entity_type || block?.original_tail_entity_type || raw.originalTailEntityType || tailType);

    out.push({
      _id: makeLocalId('rel'),
      head_entity: headText,
      head_entity_type: headType,
      head_start: Number.isFinite(Number(raw.head_start)) ? Number(raw.head_start) : undefined,
      head_end: Number.isFinite(Number(raw.head_end)) ? Number(raw.head_end) : undefined,
      relationship: relName,
      tail_entity: tailText,
      tail_entity_type: tailType,
      tail_start: Number.isFinite(Number(raw.tail_start)) ? Number(raw.tail_start) : undefined,
      tail_end: Number.isFinite(Number(raw.tail_end)) ? Number(raw.tail_end) : undefined,
      evidence: raw.evidence ? String(raw.evidence).trim() : undefined,
      reasoning: raw.reasoning ? String(raw.reasoning).trim() : undefined,
      expression_type: raw.expression_type ? String(raw.expression_type).trim() : undefined,
      extractable: raw.extractable ? String(raw.extractable).trim() : undefined,
      validationStatus: restored,
      originalRelationship: isAdded ? undefined : origRel,
      originalHeadEntity: isAdded ? undefined : origHead,
      originalHeadEntityType: isAdded ? undefined : origHeadType,
      originalTailEntity: isAdded ? undefined : origTail,
      originalTailEntityType: isAdded ? undefined : origTailType,
      source: isAdded ? 'human' : raw.source === 'human' ? 'human' : 'llm',
      isManual: Boolean(raw.isManual || restored === 'edited' || restored === 'added'),
      entitySyncStatus: 'ok',
    });
  }
  return syncRelationshipsClient(out, entities);
}

export function computeStats(segments) {
  const ents = (segments || []).flatMap((s) =>
    (s?.entities || []).filter((e) => e && e.status !== 'deleted')
  );
  const n = ents.length;
  return {
    totalEntities: n,
    autoAccepted: ents.filter((e) => e.status === 'accepted').length,
    needsReview: ents.filter((e) => e.status === 'review').length,
    avgConfidence: n ? +(ents.reduce((a, e) => a + (Number(e.confidence) || 0), 0) / n).toFixed(4) : 0,
  };
}

export function parseRawFileContent(rawContent, filename = 'document.jsonl') {
  const trimmed = String(rawContent || '').trim();
  if (!trimmed) throw new Error('Uploaded file is empty');

  let json;
  const isJsonlExt = String(filename).toLowerCase().endsWith('.jsonl');
  if (isJsonlExt) {
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('//') && !l.startsWith('#'));
    const records = [];
    for (let i = 0; i < lines.length; i++) {
      try {
        records.push(JSON.parse(lines[i]));
      } catch (err) {
        throw new Error(`Invalid JSONL format at line ${i + 1}: ${err.message}`);
      }
    }
    if (records.length === 0) throw new Error('No valid JSON records found in JSONL file');
    json = records;
  } else {
    try {
      json = JSON.parse(trimmed);
    } catch (_) {
      const lines = trimmed
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.startsWith('//') && !l.startsWith('#'));
      const records = [];
      let ok = true;
      for (const line of lines) {
        try {
          records.push(JSON.parse(line));
        } catch (__) {
          ok = false;
          break;
        }
      }
      if (ok && records.length > 0) json = records;
      else throw new Error('Invalid file format: unable to parse as JSON or JSONL.');
    }
  }

  const parsed = parseDocumentJson(json);
  if (!parsed.length) throw new Error('No text found in JSON or JSONL file');

  const isValidation = parsed.some(
    (seg) => Array.isArray(seg.providedEntities) && seg.providedEntities.length > 0
  );
  const ingest = { provided: 0, skippedOffsets: 0, restoredDecisions: 0 };

  const segments = parsed.map((seg) => {
    if (isValidation) {
      const { providedEntities = [], importedEntities, importedMetadataEntities, ...rest } = seg;
      const { entities, resolvedSourceEntities } = buildProvidedEntities(providedEntities, rest.text, ingest);

      const hadMissingOffsets = providedEntities.some(
        (e) => e && (e.start === undefined || e.end === undefined || (!e.type && e.entity))
      );
      if (hadMissingOffsets && rest.sourceRecord && typeof rest.sourceRecord === 'object') {
        rest.sourceRecord = { ...rest.sourceRecord, entities: resolvedSourceEntities };
      }

      const acknowledged = rest.sourceRecord?.validation_summary?.nothing_to_validate === true;
      if (acknowledged) ingest.restoredDecisions += 1;

      const relationships = buildProvidedRelationships(rest.sourceRecord?.relationships, entities);

      return {
        ...rest,
        entities,
        originalEntities: entities
          .filter((e) => !isAddedByHand(e))
          .map((e) => ({
            ...e,
            text: e.originalText || e.text,
            label: e.originalLabel || e.label,
            start: e.originalStart !== undefined ? e.originalStart : e.start,
            end: e.originalEnd !== undefined ? e.originalEnd : e.end,
            sources: e.originalSources || e.sources,
          })),
        relationships,
        originalRelationships: relationships
          .filter((r) => r.validationStatus !== 'added' && r.source !== 'human' && r.source !== 'manual')
          .map((r) => ({ ...r })),
        rejectedAnnotations: [],
        nerStatus: 'provided',
        ...(acknowledged ? { nothingToValidate: true } : {}),
      };
    }

    const { importedEntities, importedMetadataEntities, providedEntities, ...rest } = seg;
    const metaText = String(rest.section || '').trim();
    const hasImportedText = Array.isArray(importedEntities) && importedEntities.length > 0;
    const hasImportedMeta = Array.isArray(importedMetadataEntities) && importedMetadataEntities.length > 0;

    if (hasImportedText || hasImportedMeta) {
      const restoredText = (hasImportedText ? importedEntities : [])
        .map((e) => ({
          _id: makeLocalId('ent'),
          text: String(e.text ?? '').trim(),
          label: String(e.label ?? e.type ?? '').trim(),
          subtype: e.subtype ? String(e.subtype).trim() : undefined,
          attributes:
            e.attributes && typeof e.attributes === 'object' && !Array.isArray(e.attributes)
              ? e.attributes
              : undefined,
          start: Number(e.start),
          end: Number(e.end),
          confidence: e.confidence !== undefined ? Number(e.confidence) : 1,
          status: e.status || (e.source === 'human' ? 'approved' : 'accepted'),
          source: e.source === 'human' || e.source === 'manual' ? e.source : 'model',
          sources: Array.isArray(e.sources) ? e.sources : undefined,
          originalLabel: e.originalLabel,
          originalText: e.originalText,
          originalStart: e.originalStart,
          originalEnd: e.originalEnd,
          originalSources: e.originalSources,
          rejectedAnnotation: e.rejectedAnnotation || e.rejected_annotation,
          runnerUp: e.runnerUp || e.runner_up,
          originalRunnerUp: e.originalRunnerUp || e.original_runner_up || e.runnerUp || e.runner_up,
          isManual: Boolean(e.isManual || e.source === 'human' || e.source === 'manual' || e.status === 'edited'),
        }))
        .filter(
          (e) =>
            e.text &&
            e.label &&
            Number.isFinite(e.start) &&
            Number.isFinite(e.end) &&
            e.end > e.start &&
            e.end <= rest.text.length &&
            rest.text.slice(e.start, e.end) === e.text
        )
        .sort((a, b) => a.start - b.start || a.end - b.end);

      const restoredMeta = (hasImportedMeta ? importedMetadataEntities : [])
        .map((e) => ({
          _id: makeLocalId('ent'),
          text: String(e.text ?? '').trim(),
          label: String(e.label ?? e.type ?? '').trim(),
          field: 'metadata',
          subtype: e.subtype ? String(e.subtype).trim() : undefined,
          attributes:
            e.attributes && typeof e.attributes === 'object' && !Array.isArray(e.attributes)
              ? e.attributes
              : undefined,
          start: Number(e.start),
          end: Number(e.end),
          confidence: e.confidence !== undefined ? Number(e.confidence) : 1,
          status: e.status || 'approved',
          source: 'human',
          sources: ['manual'],
          isManual: true,
        }))
        .filter(
          (e) =>
            e.text &&
            e.label &&
            metaText &&
            Number.isFinite(e.start) &&
            Number.isFinite(e.end) &&
            e.end > e.start &&
            e.end <= metaText.length &&
            metaText.slice(e.start, e.end).toLowerCase() === e.text.toLowerCase()
        )
        .sort((a, b) => a.start - b.start || a.end - b.end);

      const restored = [...restoredMeta, ...restoredText];
      const relationships = buildProvidedRelationships(rest.sourceRecord?.relationships, restoredText);
      return {
        ...rest,
        entities: restored,
        originalEntities: restoredText.filter((e) => e.source === 'model'),
        relationships,
        originalRelationships: relationships.map((r) => ({ ...r })),
        rejectedAnnotations: [],
        nerStatus: 'done',
      };
    }

    const relationships = buildProvidedRelationships(rest.sourceRecord?.relationships, []);
    return {
      ...rest,
      entities: [],
      originalEntities: [],
      relationships,
      originalRelationships: relationships.map((r) => ({ ...r })),
      rejectedAnnotations: [],
      nerStatus: 'skipped',
    };
  });

  return {
    _id: makeLocalId('doc'),
    filename,
    threshold: 0.75,
    kind: isValidation ? 'validate' : 'annotate',
    storageMode: 'local',
    totalSegments: segments.length,
    ingestedCount: segments.length,
    ingestionStatus: 'complete',
    segments,
    stats: computeStats(segments),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...(isValidation ? { ingest } : {}),
  };
}
