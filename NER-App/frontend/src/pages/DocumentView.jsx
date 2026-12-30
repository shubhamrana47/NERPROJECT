import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Loader2 } from 'lucide-react';
import {
  reviewEntity,
  saveSegmentEntities,
  saveSegmentRelationships,
  getDocumentSegments,
  restoreDocument,
  resetSegment,
  predictSegments,
  acknowledgeEmptyPassage,
} from '../api.js';
import SegmentCard, { splitSentencesWithOffsets } from '../components/SegmentCard.jsx';
import PassageAnnotationCard from '../components/PassageAnnotationCard.jsx';
import SpanListPanel from '../components/SpanListPanel.jsx';
import LeftAnnotationSidebar from '../components/LeftAnnotationSidebar.jsx';
import EntityPaletteSidebar from '../components/EntityPaletteSidebar.jsx';
import RelationshipVerificationPanel from '../components/RelationshipVerificationPanel.jsx';
import AnnotationBottomBar from '../components/AnnotationBottomBar.jsx';
import UnsavedChangesModal from '../components/UnsavedChangesModal.jsx';
import { useAnnotation } from '../context/AnnotationContext.jsx';
import { computeStatsLocal, sameSpans, stripTempId } from '../utils/annotationState.js';
import { filterAttributesForEntity } from '../utils/entityAttributes.js';
import { getTopWordsByLabel } from '../utils/textUtils.jsx';
import { syncRelationshipsClient } from '../utils/relationshipSync.js';

/** How far ahead of the annotator the model is kept. */
const PREDICT_AHEAD = 10;
/** How many passages per on-demand jump fetch. */
const SEGMENT_PAGE_SIZE = 20;
/** How many passages per background hydration chunk (compressed JSON). */
const BG_HYDRATE_CHUNK_SIZE = 60;

const isMetaField = (e) => e?.field === 'metadata';
const matchesEntity = (a, b) => {
  if (!a || !b) return false;
  if (a._id && b._id && String(a._id) === String(b._id)) return true;
  if (a._id && b._id && String(a._id) !== String(b._id)) return false;
  return (
    isMetaField(a) === isMetaField(b) &&
    Number(a.start) === Number(b.start) &&
    Number(a.end) === Number(b.end) &&
    String(a.label || '') === String(b.label || '')
  );
};
const getMetadataTextForPassage = (p) => {
  if (!p) return '';
  if (p.section && String(p.section).trim()) return String(p.section).trim();
  const crops = Array.isArray(p.crops) ? p.crops.filter(Boolean) : [];
  const stages = Array.isArray(p.stages) ? p.stages.filter(Boolean) : [];
  if (!crops.length && !stages.length) return '';
  const cropStr = crops.join(' / ');
  const stageStr = stages.join(' / ');
  return cropStr && stageStr ? `${cropStr} (${stageStr})` : cropStr || stageStr;
};

export default function DocumentView({ doc, onChange, onOpenUpload, previewMode = false }) {
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState(previewMode ? 'overview' : 'focus');
  const [passageIndex, setPassageIndex] = useState(0);
  const [pendingSaves, setPendingSaves] = useState(0);
  const [predicting, setPredicting] = useState(false);

  // The spans of the passage on screen, shared by the text and the span list.
  const [working, _setWorking] = useState([]);
  const workingRef = useRef([]);
  const setWorking = useCallback((updater) => {
    _setWorking((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      workingRef.current = next;
      return next;
    });
  }, []);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showUnsavedChangesModal, setShowUnsavedChangesModal] = useState(false);
  const [pendingNavigationIndex, setPendingNavigationIndex] = useState(null);
  const isSavingRef = useRef(false);
  const [message, setMessage] = useState('');
  const [focusedSpan, setFocusedSpan] = useState(null);

  // Two-Step Guided Workflow per passage: Step 1 (Entities) -> Step 2 (Relationships)
  const [workflowStep, setWorkflowStep] = useState('entities');
  const [hoveredRel, setHoveredRel] = useState(null);
  const [workingRelationships, _setWorkingRelationships] = useState([]);
  const workingRelationshipsRef = useRef([]);
  const setWorkingRelationships = useCallback((updater) => {
    _setWorkingRelationships((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      workingRelationshipsRef.current = next;
      return next;
    });
  }, []);
  const [isRelDirty, setIsRelDirty] = useState(false);
  const isRelDirtyRef = useRef(false);
  const [isRelSaving, setIsRelSaving] = useState(false);
  const [relMessage, setRelMessage] = useState('');
  const [relError, setRelError] = useState('');

  // Paginated segment fetching & background ingestion state
  const [loadingPassage, setLoadingPassage] = useState(false);
  const fetchingRangesRef = useRef(new Set());

  const annotation = useAnnotation();

  const docRef = useRef(doc);
  const onChangeRef = useRef(onChange);
  const pendingRef = useRef(0);
  const queueRef = useRef(Promise.resolve());
  const splitCacheRef = useRef({ docId: null, byText: new Map() });
  const requestedRef = useRef(new Set());
  const messageTimerRef = useRef(null);
  const isDirtyRef = useRef(false);
  const editVersionRef = useRef(0);
  const currentPassageIndexRef = useRef(passageIndex);

  const setDirtyState = useCallback((dirty, { bumpVersion = false } = {}) => {
    if (bumpVersion) editVersionRef.current += 1;
    isDirtyRef.current = dirty;
    setIsDirty(dirty);
  }, []);

  useEffect(() => {
    currentPassageIndexRef.current = passageIndex;
  }, [passageIndex]);

  useEffect(() => {
    docRef.current = doc;
  }, [doc]);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  useEffect(() => {
    setViewMode(previewMode ? 'overview' : 'focus');
  }, [previewMode]);
  useEffect(() => () => window.clearTimeout(messageTimerRef.current), []);

  /*
   * A validation document holds entities the hybrid pipeline produced. The job
   * is to judge them: confirm, reject or relabel. Nothing is added, nothing is
   * predicted, and the two workflows share only the layout.
   */
  const isValidation = doc.kind === 'validate';
  const isCollectionBacked = doc.storageMode === 'collection';

  const passages = doc.segments || [];
  const totalPassages = Math.max(doc.totalSegments || 0, passages.length);
  const passage = useMemo(() => {
    const direct = passages[passageIndex];
    if (direct && Number(direct.index) === passageIndex) return direct;
    return passages.find((s) => s && Number(s.index) === passageIndex) || direct || null;
  }, [passages, passageIndex]);
  const ingestionStatus = doc.ingestionStatus || 'complete';
  const ingestedCount = doc.ingestedCount || totalPassages;

  useEffect(() => {
    if (passageIndex >= totalPassages && totalPassages > 0) setPassageIndex(totalPassages - 1);
  }, [passageIndex, totalPassages]);

  const applyDoc = useCallback((nextDoc) => {
    docRef.current = nextDoc;
    onChangeRef.current(nextDoc);
  }, []);

  const flash = useCallback((text) => {
    setMessage(text);
    window.clearTimeout(messageTimerRef.current);
    messageTimerRef.current = window.setTimeout(() => setMessage(''), 2500);
  }, []);

  /* -------------------- paginated segment fetching & polling ---------------- */

  const mergeFetchedSegments = useCallback(
    (fetched, meta = {}) => {
      const base = docRef.current;
      if (!base) return;
      const total = Math.max(meta.totalSegments || 0, base.totalSegments || 0, (base.segments || []).length);
      const nextSegments = new Array(total);
      (base.segments || []).forEach((s, i) => {
        if (!s) return;
        const idx = s.index != null ? Number(s.index) : i;
        nextSegments[idx] = s;
      });
      (fetched || []).forEach((s) => {
        if (!s) return;
        const idx = Number(s.index);
        // Never overwrite the currently edited passage while dirty
        if (idx === currentPassageIndexRef.current && (isDirtyRef.current || isRelDirtyRef.current)) {
          return;
        }
        nextSegments[idx] = s;
      });
      applyDoc({
        ...base,
        segments: nextSegments,
        totalSegments: total,
        ingestionStatus: meta.ingestionStatus || base.ingestionStatus || 'complete',
        ingestedCount: meta.ingestedCount ?? base.ingestedCount ?? total,
        ingestionError: meta.ingestionError ?? base.ingestionError ?? null,
        stats: meta.stats || base.stats,
      });
    },
    [applyDoc]
  );

  const fetchSegmentWindow = useCallback(
    async (fromIdx, limit = SEGMENT_PAGE_SIZE, { showSpinner = false } = {}) => {
      const base = docRef.current;
      if (!base || base.storageMode !== 'collection') return;
      const start = Math.max(0, Number(fromIdx) || 0);
      const key = `${base._id}:${start}:${limit}`;
      if (fetchingRangesRef.current.has(key)) return;
      fetchingRangesRef.current.add(key);
      if (showSpinner) setLoadingPassage(true);
      try {
        const res = await getDocumentSegments(base._id, { from: start, limit });
        mergeFetchedSegments(res.segments || [], res);
      } catch (_) {
        // Non-fatal prefetch error; user can retry by navigating
      } finally {
        fetchingRangesRef.current.delete(key);
        if (showSpinner) setLoadingPassage(false);
      }
    },
    [mergeFetchedSegments]
  );

  // Background hydration: once the initial 15 passages are rendered on screen,
  // quietly fetch all remaining passages in compressed chunks of 60 so jumping
  // directly to passage #300 (or any distant advisory) is instantaneous (0ms).
  useEffect(() => {
    if (!isCollectionBacked || totalPassages === 0) return undefined;
    let cancelled = false;
    const docId = doc._id;

    const runHydration = async () => {
      // Wait briefly so Passage 1 finishes its initial paint uncontested
      await new Promise((r) => setTimeout(r, 150));

      while (!cancelled) {
        const base = docRef.current;
        if (!base || base._id !== docId) break;
        const total = Math.max(base.totalSegments || 0, (base.segments || []).length);
        const segs = base.segments || [];

        let nextMissing = -1;
        for (let i = 0; i < total; i++) {
          if (!segs[i]) {
            nextMissing = i;
            break;
          }
        }

        if (nextMissing === -1) {
          if ((base.ingestionStatus || 'complete') === 'complete') break;
          await new Promise((r) => setTimeout(r, 800));
          if (cancelled) break;
          try {
            const res = await getDocumentSegments(docId, { from: 0, limit: 1 });
            mergeFetchedSegments([], res);
          } catch (_) {
            break;
          }
          continue;
        }

        try {
          const res = await getDocumentSegments(docId, {
            from: nextMissing,
            limit: BG_HYDRATE_CHUNK_SIZE,
          });
          if (cancelled) break;
          const got = res.segments || [];
          mergeFetchedSegments(got, res);

          if (got.length === 0) {
            if ((res.ingestionStatus || 'complete') !== 'ingesting') break;
            await new Promise((r) => setTimeout(r, 500));
          } else {
            await new Promise((r) => setTimeout(r, 40));
          }
        } catch (_) {
          await new Promise((r) => setTimeout(r, 1200));
        }
      }
    };

    runHydration();
    return () => {
      cancelled = true;
    };
  }, [isCollectionBacked, doc._id, totalPassages, mergeFetchedSegments]);

  // Priority jump fetch: if the user jumps to an unloaded passage before
  // background hydration reaches it, fetch that exact window immediately.
  useEffect(() => {
    if (!isCollectionBacked || totalPassages === 0) return;
    const base = docRef.current;
    const segs = base?.segments || [];
    if (!segs[passageIndex]) {
      fetchSegmentWindow(passageIndex, SEGMENT_PAGE_SIZE, { showSpinner: true });
    }
  }, [isCollectionBacked, passageIndex, totalPassages, fetchSegmentWindow]);

  // Sentence offsets depend only on the text, so each passage is split once.
  const sentencesFor = useCallback((text) => {
    const cache = splitCacheRef.current;
    if (cache.docId !== doc._id) {
      cache.docId = doc._id;
      cache.byText = new Map();
    }
    const key = text || '';
    let sentences = cache.byText.get(key);
    if (!sentences) {
      sentences = splitSentencesWithOffsets(key);
      cache.byText.set(key, sentences);
    }
    return sentences;
  }, [doc._id]);

  const sentences = useMemo(
    () => (passage ? sentencesFor(passage.text) : []),
    [passage, sentencesFor]
  );

  /*
   * Documents stored before nerStatus existed take the schema default of
   * 'pending' when loaded, even though their spans are right there. Treat a
   * passage that holds spans as read, so it is never described as waiting.
   */
  const effectiveNerStatus = useMemo(() => {
    if (!passage) return 'pending';
    if (passage.nerStatus === 'pending' && (passage.entities || []).length > 0) return 'done';
    return passage.nerStatus || 'done';
  }, [passage]);

  /* ----------------------------- on-demand model ---------------------------- */

  /**
   * Keeps the model a window ahead of the annotator. Nothing is predicted at
   * upload, so this is what puts spans on the screen; a passage already
   * predicted, skipped or in flight is never asked for twice.
   */
  const requestWindow = useCallback(
    async (from, { force = false } = {}) => {
      const current = docRef.current;
      const segs = current.segments || [];
      const wanted = [];

      for (let i = from; i < Math.min(from + PREDICT_AHEAD, segs.length); i++) {
        const seg = segs[i];
        if (!seg) continue;
        const key = `${current._id}:${seg.index}`;
        // Already has spans? Then it has been read, whatever the status says.
        if ((seg.entities || []).length > 0) continue;
        const retryable = seg.nerStatus === 'pending' || (force && seg.nerStatus === 'error');
        if (!retryable) continue;
        if (!force && requestedRef.current.has(key)) continue;
        requestedRef.current.add(key);
        wanted.push(seg.index);
      }

      if (wanted.length === 0) return;

      setPredicting(true);
      try {
        const res = await predictSegments(current._id, { indexes: wanted });
        const byIndex = new Map((res.predicted || []).map((p) => [p.index, p]));
        if (byIndex.size === 0) return;

        const base = docRef.current;
        const segments = (base.segments || []).map((seg) => {
          const got = byIndex.get(seg.index);
          if (!got) return seg;
          // Never overwrite the passage currently on screen or anything already saved/done
          if (passage && Number(seg.index) === Number(passage.index)) {
            return { ...seg, nerStatus: got.nerStatus || seg.nerStatus || 'done' };
          }
          if (seg.nerStatus === 'done') {
            return seg;
          }
          const hasHumanWork = (seg.entities || []).some(
            (e) => e.source === 'human' || e.status === 'approved' || e.status === 'edited' || e.isManual || e.validationStatus
          );
          if (hasHumanWork || (seg.entities || []).length > 0) {
            return { ...seg, nerStatus: got.nerStatus || 'done' };
          }
          return {
            ...seg,
            nerStatus: got.nerStatus,
            entities: got.entities || [],
            originalEntities: got.originalEntities || [],
          };
        });
        applyDoc({ ...base, segments, stats: computeStatsLocal(segments) });
      } catch (e) {
        // Let the window be asked for again after a failure.
        wanted.forEach((i) => requestedRef.current.delete(`${current._id}:${i}`));
        setError(`The model could not read this passage: ${e.message}`);
      } finally {
        setPredicting(false);
      }
    },
    [applyDoc, passage]
  );

  useEffect(() => {
    if (isValidation || viewMode !== 'focus' || totalPassages === 0) return;
    requestWindow(passageIndex);
  }, [isValidation, passageIndex, viewMode, totalPassages, requestWindow]);

  /* ------------------------------ passage state ----------------------------- */

  // Re-sync when the passage changes, or when the document refreshes while
  // nothing is being edited here.
  useEffect(() => {
    const currentSegments = docRef.current?.segments || passages;
    const currentPassage = currentSegments[passageIndex] || passage;
    const incoming = currentPassage?.entities || [];
    setWorking(incoming);
    workingRef.current = incoming;
    setDirtyState(false, { bumpVersion: true });
    setFocusedSpan(null);
    annotation?.clearSelection?.();
    annotation?.setActiveEditingEntity?.(null);

    // Always start each passage on Step 1 (Entities) and sync its relationships
    setWorkflowStep('entities');
    setHoveredRel(null);
    const incomingRels = currentPassage?.relationships || currentPassage?.sourceRecord?.relationships || [];
    const syncedRels = syncRelationshipsClient(incomingRels, incoming);
    setWorkingRelationships(syncedRels);
    isRelDirtyRef.current = false;
    setIsRelDirty(false);
    setRelMessage('');
    setRelError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passageIndex, doc._id]);

  // Hydrate when a lazily-fetched passage arrives for the currently selected index
  useEffect(() => {
    if (!passage) return;
    if (!isDirtyRef.current && !isSavingRef.current) {
      const incoming = passage.entities || [];
      setWorking(incoming);
      workingRef.current = incoming;
    }
    if (!isRelDirtyRef.current && !isRelSaving) {
      const incomingRels = passage.relationships || passage.sourceRecord?.relationships || [];
      setWorkingRelationships(syncRelationshipsClient(incomingRels, passage.entities || []));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passage?.entities, passage?.relationships, Boolean(passage)]);

  // Live entity-to-relationship sync whenever entities change in Step 1
  const syncedRelationships = useMemo(
    () => syncRelationshipsClient(workingRelationships, working),
    [workingRelationships, working]
  );

  const handleChangeRelationships = useCallback(
    (nextRels) => {
      setWorkingRelationships(nextRels);
      isRelDirtyRef.current = true;
      setIsRelDirty(true);
      setRelMessage('');
      setRelError('');
    },
    [setWorkingRelationships]
  );

  const addEntity = useCallback(
    (newEnt) => {
      const start = Number(newEnt.start);
      const end = Number(newEnt.end);
      const addingMeta = newEnt.field === 'metadata';

      if (addingMeta) {
        const metaTempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        let focusId = metaTempId;
        setWorking((prev) => {
          const existingIdx = prev.findIndex(
            (e) =>
              e.field === 'metadata' &&
              Number(e.start) === start &&
              Number(e.end) === end &&
              String(e.label || '') === String(newEnt.label || '')
          );
          if (existingIdx >= 0) {
            const old = prev[existingIdx];
            focusId = old._id || metaTempId;
            const next = [...prev];
            next[existingIdx] = {
              ...old,
              ...newEnt,
              _id: focusId,
              field: 'metadata',
              status: 'edited',
              source: 'human',
              sources: ['manual'],
              isManual: true,
              ...(isValidation ? { validationStatus: 'added' } : {}),
            };
            return next;
          }
          return [
            ...prev,
            {
              ...newEnt,
              _id: metaTempId,
              field: 'metadata',
              confidence: 1.0,
              source: 'human',
              sources: ['manual'],
              status: 'approved',
              isManual: true,
              ...(isValidation ? { validationStatus: 'added' } : {}),
            },
          ];
        });

        const focusedNext = {
          ...newEnt,
          _id: focusId,
          field: 'metadata',
          start,
          end,
          confidence: 1.0,
          source: 'human',
          sources: ['manual'],
          status: 'approved',
          isManual: true,
          ...(isValidation ? { validationStatus: 'added' } : {}),
        };
        setFocusedSpan(focusedNext);
        annotation?.setActiveEditingEntity?.(focusedNext);
        setDirtyState(true, { bumpVersion: true });
        setMessage('');
        return;
      }

      const baseline = isValidation
        ? (passage?.originalEntities || []).find(
            (o) => Number(o.start) === start && Number(o.end) === end
          ) ||
          (passage?.sourceRecord?.entities || []).find(
            (o) => Number(o.start) === start && Number(o.end) === end
          )
        : (passage?.originalEntities || []).find(
            (o) => Number(o.start) === start && Number(o.end) === end
          );

      const buildRejectedFrom = (orig, raw) => {
        const origText = orig?.originalText || raw?.text || orig?.text;
        const origLabel = orig?.originalLabel || raw?.type || orig?.label || orig?.type;
        const origStart =
          orig?.originalStart !== undefined
            ? Number(orig.originalStart)
            : raw?.start !== undefined
            ? Number(raw.start)
            : Number(orig?.start);
        const origEnd =
          orig?.originalEnd !== undefined
            ? Number(orig.originalEnd)
            : raw?.end !== undefined
            ? Number(raw.end)
            : Number(orig?.end);
        const rawSources =
          (Array.isArray(orig?.originalSources) && orig.originalSources.length > 0 && orig.originalSources) ||
          (Array.isArray(raw?.sources) && raw.sources.length > 0 && raw.sources) ||
          (Array.isArray(orig?.sources) && orig.sources.length > 0 && orig.sources) ||
          (orig?.source && orig.source !== 'human' && orig.source !== 'manual' ? [orig.source] : ['llm']);
        const sources = rawSources.map(String);
        return {
          text: String(origText || ''),
          label: String(origLabel || ''),
          type: String(origLabel || ''),
          start: origStart,
          end: origEnd,
          sources,
          source: sources[0] || 'llm',
          confidence: Number.isFinite(Number(raw?.score ?? orig?.confidence))
            ? Number(raw?.score ?? orig?.confidence)
            : 1.0,
        };
      };

      const newTempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let resolvedFocused = null;

      setWorking((prev) => {
        // 1. Exact same (start, end, label) already present -> update in place
        const exactSameLabelIdx = prev.findIndex(
          (e) =>
            e.field !== 'metadata' &&
            Number(e.start) === start &&
            Number(e.end) === end &&
            String(e.label || '') === String(newEnt.label || '')
        );

        // 2. Exact same (start, end) that was previously deleted/rejected -> re-tag in place
        const exactRejectedIdx =
          exactSameLabelIdx >= 0
            ? exactSameLabelIdx
            : prev.findIndex(
                (e) =>
                  e.field !== 'metadata' &&
                  Number(e.start) === start &&
                  Number(e.end) === end &&
                  (e.status === 'deleted' || e.validationStatus === 'rejected')
              );

        if (exactRejectedIdx >= 0) {
          const old = prev[exactRejectedIdx];
          const origLabel = old.originalLabel || baseline?.label || baseline?.type || old.label;
          const origRunnerUp = old.originalRunnerUp || baseline?.runnerUp || old.runnerUp;
          const isRelabel = isValidation && origLabel && origLabel !== newEnt.label;
          const rawEnt = (passage?.sourceRecord?.entities || []).find(
            (o) =>
              Number(o.start) === Number(old.originalStart !== undefined ? old.originalStart : old.start) &&
              Number(o.end) === Number(old.originalEnd !== undefined ? old.originalEnd : old.end)
          );
          const rejRec = old.rejectedAnnotation || buildRejectedFrom(old, rawEnt);

          const updated = {
            ...old,
            ...newEnt,
            _id: old._id || newTempId,
            status: 'edited',
            source: 'human',
            sources: ['manual'],
            isManual: true,
            originalLabel: origLabel,
            originalText: old.originalText || baseline?.text || old.text,
            originalStart: old.originalStart !== undefined ? old.originalStart : old.start,
            originalEnd: old.originalEnd !== undefined ? old.originalEnd : old.end,
            originalSources: old.originalSources || rejRec?.sources,
            rejectedAnnotation: rejRec,
            originalRunnerUp: origRunnerUp,
            runnerUp: origLabel,
            validationStatus: isValidation
              ? isRelabel
                ? 'relabelled'
                : 'confirmed'
              : undefined,
          };

          resolvedFocused = updated;
          const next = [...prev];
          next[exactRejectedIdx] = updated;
          return next;
        }

        // Exact offset match against baseline ONLY when baseline is not already active in prev
        const baselineAlreadyActive =
          baseline &&
          prev.some(
            (e) =>
              e.field !== 'metadata' &&
              e.status !== 'deleted' &&
              e.validationStatus !== 'rejected' &&
              Number(e.start) === start &&
              Number(e.end) === end
          );

        if (baseline && !baselineAlreadyActive) {
          const bLabel = baseline.label || baseline.type;
          const isRelabel = bLabel !== newEnt.label;
          const rawEnt = (passage?.sourceRecord?.entities || []).find(
            (o) => Number(o.start) === start && Number(o.end) === end
          );
          const rejRec = buildRejectedFrom(baseline, rawEnt);
          const createdFromBase = {
            ...newEnt,
            _id: baseline._id || newTempId,
            confidence: 1.0,
            source: 'human',
            sources: ['manual'],
            status: isRelabel ? 'edited' : 'approved',
            isManual: true,
            originalLabel: bLabel,
            originalText: baseline.text,
            originalStart: start,
            originalEnd: end,
            originalSources: rejRec.sources,
            rejectedAnnotation: isRelabel ? rejRec : undefined,
            originalRunnerUp: baseline.runnerUp,
            runnerUp: bLabel,
            validationStatus: isValidation ? (isRelabel ? 'relabelled' : 'confirmed') : undefined,
          };
          resolvedFocused = createdFromBase;
          return [...prev, createdFromBase];
        }

        // Interaction A: Boundary correction ONLY when an overlapping span was already
        // deleted/rejected first (e.g., remove "per acre", then select "acre").
        // If overlapping spans are still ACTIVE (e.g., "potassium deficient soil" is active
        // and the user drags "potassium"), BOTH spans are kept as nested/overlapping entities.
        const overlappingRejectedIdx = prev.findIndex((e) => {
          if (e.field === 'metadata') return false;
          const isRej = e.status === 'deleted' || e.validationStatus === 'rejected';
          if (!isRej) return false;
          const eStart = Number(e.originalStart !== undefined ? e.originalStart : e.start);
          const eEnd = Number(e.originalEnd !== undefined ? e.originalEnd : e.end);
          return start < eEnd && end > eStart;
        });

        if (overlappingRejectedIdx >= 0) {
          const removedEnt = prev[overlappingRejectedIdx];
          const bStart = Number(removedEnt.originalStart !== undefined ? removedEnt.originalStart : removedEnt.start);
          const bEnd = Number(removedEnt.originalEnd !== undefined ? removedEnt.originalEnd : removedEnt.end);
          const rawEnt = (passage?.sourceRecord?.entities || []).find(
            (o) => Number(o.start) === bStart && Number(o.end) === bEnd
          );
          const rejRec = removedEnt.rejectedAnnotation || buildRejectedFrom(removedEnt, rawEnt);
          const origLabel = removedEnt.originalLabel || removedEnt.label || rejRec.label;

          const overwritten = {
            ...removedEnt,
            ...newEnt,
            _id: removedEnt._id || newTempId,
            start,
            end,
            confidence: 1.0,
            source: 'human',
            sources: ['manual'],
            status: 'edited',
            isManual: true,
            originalText: rejRec.text,
            originalLabel: origLabel,
            originalStart: bStart,
            originalEnd: bEnd,
            originalSources: rejRec.sources,
            rejectedAnnotation: rejRec,
            runnerUp: newEnt.label !== origLabel ? origLabel : (removedEnt.originalRunnerUp || removedEnt.runnerUp),
            validationStatus: isValidation ? 'relabelled' : undefined,
          };

          resolvedFocused = overwritten;
          const next = [...prev];
          next[overlappingRejectedIdx] = overwritten;
          return next;
        }

        // Also check passage.originalEntities in case a removed/deleted baseline was filtered out of prev
        const overlappingOrig = (passage?.originalEntities || []).find((o) => {
          const oStart = Number(o.originalStart !== undefined ? o.originalStart : o.start);
          const oEnd = Number(o.originalEnd !== undefined ? o.originalEnd : o.end);
          const isStillActiveInPrev = prev.some(
            (p) =>
              p.status !== 'deleted' &&
              p.validationStatus !== 'rejected' &&
              Number(p.start) === oStart &&
              Number(p.end) === oEnd
          );
          return !isStillActiveInPrev && start < oEnd && end > oStart;
        });

        if (overlappingOrig) {
          const bStart = Number(overlappingOrig.originalStart !== undefined ? overlappingOrig.originalStart : overlappingOrig.start);
          const bEnd = Number(overlappingOrig.originalEnd !== undefined ? overlappingOrig.originalEnd : overlappingOrig.end);
          const rawEnt = (passage?.sourceRecord?.entities || []).find(
            (o) => Number(o.start) === bStart && Number(o.end) === bEnd
          );
          const rejRec = buildRejectedFrom(overlappingOrig, rawEnt);
          const origLabel = overlappingOrig.originalLabel || overlappingOrig.label || rejRec.label;

          const createdOrigReplacement = {
            ...overlappingOrig,
            ...newEnt,
            _id: overlappingOrig._id || newTempId,
            start,
            end,
            confidence: 1.0,
            source: 'human',
            sources: ['manual'],
            status: 'edited',
            isManual: true,
            originalText: rejRec.text,
            originalLabel: origLabel,
            originalStart: bStart,
            originalEnd: bEnd,
            originalSources: rejRec.sources,
            rejectedAnnotation: rejRec,
            runnerUp: newEnt.label !== origLabel ? origLabel : (overlappingOrig.originalRunnerUp || overlappingOrig.runnerUp),
            validationStatus: isValidation ? 'relabelled' : undefined,
          };
          resolvedFocused = createdOrigReplacement;
          return [...prev, createdOrigReplacement];
        }

        const created = {
          ...newEnt,
          _id: newTempId,
          confidence: 1.0,
          source: 'human',
          sources: ['manual'],
          status: 'approved',
          isManual: true,
          ...(isValidation ? { validationStatus: 'added' } : {}),
        };
        resolvedFocused = created;
        return [...prev, created];
      });

      const focusedNext = resolvedFocused || {
        ...newEnt,
        _id: newTempId,
        start,
        end,
        confidence: 1.0,
        source: 'human',
        sources: ['manual'],
        status: 'approved',
        isManual: true,
        ...(isValidation ? { validationStatus: 'added' } : {}),
      };
      setFocusedSpan(focusedNext);
      annotation?.setActiveEditingEntity?.(focusedNext);

      setDirtyState(true, { bumpVersion: true });
      setMessage('');
    },
    [isValidation, passage?.originalEntities, passage?.sourceRecord?.entities, annotation, setDirtyState]
  );

  const updateEntity = useCallback((target, changes) => {
    const computeNextMeta = (prev) => {
      const nextLabel = changes.label || prev.label;
      const hasLabelChange = Boolean(changes.label && changes.label !== prev.label);
      const hasSubtypeChange =
        'subtype' in changes && (changes.subtype || undefined) !== (prev.subtype || undefined);
      const nextSubtype =
        'subtype' in changes
          ? changes.subtype || undefined
          : hasLabelChange
            ? undefined
            : prev.subtype;
      const shouldPrune = (hasLabelChange || hasSubtypeChange) && !('attributes' in changes);
      const nextAttributes = shouldPrune
        ? filterAttributesForEntity(nextLabel, prev.attributes, nextSubtype).attributes
        : 'attributes' in changes
          ? changes.attributes
          : prev.attributes;
      return { hasLabelChange, hasSubtypeChange, nextSubtype, nextAttributes };
    };

    setWorking((prev) =>
      prev.map((e) => {
        if (!matchesEntity(e, target)) return e;
        const { hasLabelChange, hasSubtypeChange, nextSubtype, nextAttributes } = computeNextMeta(e);
        const prevFirstPlace = e.originalLabel || e.label;
        const initialRunnerUp = e.originalRunnerUp !== undefined ? e.originalRunnerUp : e.runnerUp;
        return {
          ...e,
          status: 'edited',
          source: 'human',
          isManual: true,
          ...changes,
          ...(hasLabelChange || hasSubtypeChange
            ? {
                subtype: nextSubtype,
                attributes: nextAttributes,
              }
            : {}),
          ...(hasLabelChange
            ? {
                originalLabel: prevFirstPlace,
                originalRunnerUp: initialRunnerUp,
                runnerUp: prevFirstPlace,
                ...(isValidation && e.validationStatus !== 'added' ? { validationStatus: 'relabelled' } : {}),
              }
            : {}),
        };
      })
    );
    setFocusedSpan((prev) => {
      if (!prev || !matchesEntity(prev, target)) return prev;
      const { hasLabelChange, hasSubtypeChange, nextSubtype, nextAttributes } = computeNextMeta(prev);
      return {
        ...prev,
        ...changes,
        ...(hasLabelChange || hasSubtypeChange
          ? { subtype: nextSubtype, attributes: nextAttributes }
          : {}),
      };
    });
    if (annotation?.setActiveEditingEntity) {
      annotation.setActiveEditingEntity((prev) => {
        if (!prev || !matchesEntity(prev, target)) return prev;
        const { hasLabelChange, hasSubtypeChange, nextSubtype, nextAttributes } = computeNextMeta(prev);
        return {
          ...prev,
          ...changes,
          ...(hasLabelChange || hasSubtypeChange
            ? { subtype: nextSubtype, attributes: nextAttributes }
            : {}),
        };
      });
    }
    setDirtyState(true, { bumpVersion: true });
    setMessage('');
  }, [isValidation, annotation, setDirtyState]);

  /**
   * Records a decision against a pipeline entity. Nothing is removed: a
   * rejection is a state the span carries, so it stays visible, can be undone,
   * and travels into the exported file as feedback.
   */
  const decideEntity = useCallback((target, decision, nextLabel, nextSubtype = undefined) => {
    setWorking((prev) =>
      prev.map((e) => {
        if (!matchesEntity(e, target)) return e;

        /*
         * A span the annotator added is theirs: changing its label is a
         * correction of their own work, not a verdict on the pipeline, so it
         * stays an addition and gains no original_type.
         */
        if (e.validationStatus === 'added') {
          if (decision === 'confirmed') {
            return { ...e, validationStatus: 'confirmed', status: 'approved', source: 'human', isManual: true };
          }
          if (decision === 'rejected') {
            return { ...e, validationStatus: 'rejected', status: 'accepted', isManual: true };
          }
          if (decision === 'unreviewed') {
            return { ...e, validationStatus: 'added', status: 'approved', source: 'human' };
          }
          if (decision === 'relabelled') {
            const targetLabel = nextLabel || e.label;
            const labelOrSubChanged =
              Boolean(nextLabel && nextLabel !== e.label) ||
              (nextSubtype || undefined) !== (e.subtype || undefined);
            return {
              ...e,
              label: targetLabel,
              subtype: nextSubtype || undefined,
              attributes: labelOrSubChanged
                ? filterAttributesForEntity(targetLabel, e.attributes, nextSubtype).attributes
                : e.attributes,
              isManual: true,
            };
          }
          return e;
        }

        if (decision === 'unreviewed') {
          const restoredStart = e.originalStart !== undefined ? e.originalStart : e.start;
          const restoredEnd = e.originalEnd !== undefined ? e.originalEnd : e.end;
          const restoredText = e.originalText || e.text;
          const restoredLabel = e.originalLabel || e.label;
          return {
            ...e,
            text: restoredText,
            label: restoredLabel,
            subtype: undefined,
            start: restoredStart,
            end: restoredEnd,
            sources: e.originalSources || e.sources,
            rejectedAnnotation: undefined,
            runnerUp: e.originalRunnerUp !== undefined ? e.originalRunnerUp : e.runnerUp,
            isManual: false,
            validationStatus: 'unreviewed',
            status: 'accepted',
            source: 'llm',
          };
        }
        if (decision === 'confirmed') {
          return { ...e, validationStatus: 'confirmed', status: 'approved', source: 'human' };
        }
        if (decision === 'rejected') {
          return { ...e, validationStatus: 'rejected', status: 'accepted', source: 'llm' };
        }
        const baseline = (passage?.originalEntities || []).find(
          (o) => Number(o.start) === Number(e.originalStart !== undefined ? e.originalStart : e.start) &&
                 Number(o.end) === Number(e.originalEnd !== undefined ? e.originalEnd : e.end)
        );
        const prevFirstPlace = e.originalLabel || baseline?.label || e.label;
        const initialRunnerUp = e.originalRunnerUp !== undefined ? e.originalRunnerUp : (e.runnerUp || baseline?.runnerUp);
        const targetLabel = nextLabel || e.label;
        const labelOrSubChanged =
          Boolean(nextLabel && nextLabel !== e.label) ||
          (nextSubtype || undefined) !== (e.subtype || undefined);
        return {
          ...e,
          label: targetLabel,
          subtype: nextSubtype || undefined,
          attributes: labelOrSubChanged
            ? filterAttributesForEntity(targetLabel, e.attributes, nextSubtype).attributes
            : e.attributes,
          originalLabel: prevFirstPlace,
          originalRunnerUp: initialRunnerUp,
          runnerUp: prevFirstPlace,
          isManual: true,
          validationStatus: 'relabelled',
          status: 'edited',
          source: 'human',
          sources: ['manual'],
        };
      })
    );

    const applyDecisionToFocus = (prev) => {
      if (!prev || !matchesEntity(prev, target)) return prev;
      if (decision === 'relabelled') {
        const targetLabel = nextLabel || prev.label;
        const labelOrSubChanged =
          Boolean(nextLabel && nextLabel !== prev.label) ||
          (nextSubtype || undefined) !== (prev.subtype || undefined);
        return {
          ...prev,
          label: targetLabel,
          subtype: nextSubtype || undefined,
          attributes: labelOrSubChanged
            ? filterAttributesForEntity(targetLabel, prev.attributes, nextSubtype).attributes
            : prev.attributes,
          originalLabel: prev.originalLabel || prev.label,
          validationStatus: prev.validationStatus === 'added' ? 'added' : 'relabelled',
          status: 'edited',
          isManual: true,
        };
      }
      return { ...prev, validationStatus: decision };
    };

    setFocusedSpan(applyDecisionToFocus);
    if (annotation?.setActiveEditingEntity) {
      annotation.setActiveEditingEntity(applyDecisionToFocus);
    }

    setDirtyState(true, { bumpVersion: true });
    setMessage('');
  }, [passage?.originalEntities, annotation, setDirtyState]);

  const deleteEntity = useCallback((target) => {
    const tOrigStart = target.originalStart !== undefined ? Number(target.originalStart) : Number(target.start);
    const tOrigEnd = target.originalEnd !== undefined ? Number(target.originalEnd) : Number(target.end);
    const isPipeline =
      isValidation &&
      target.field !== 'metadata' &&
      ((passage?.originalEntities || []).some(
        (o) => Number(o.start) === tOrigStart && Number(o.end) === tOrigEnd
      ) ||
        (passage?.sourceRecord?.entities || []).some(
          (o) => Number(o.start) === tOrigStart && Number(o.end) === tOrigEnd
        ));

    setWorking((prev) => {
      if (isPipeline) {
        return prev.map((e) => {
          if (!matchesEntity(e, target)) return e;
          const rawEnt = (passage?.sourceRecord?.entities || []).find(
            (o) => Number(o.start) === tOrigStart && Number(o.end) === tOrigEnd
          );
          const origSources =
            e.originalSources ||
            (Array.isArray(rawEnt?.sources) ? rawEnt.sources : e.sources && e.sources[0] !== 'manual' ? e.sources : ['llm']);
          const origText = e.originalText || rawEnt?.text || e.text;
          const origLabel = e.originalLabel || rawEnt?.type || e.label;
          return {
            ...e,
            text: origText,
            label: origLabel,
            start: tOrigStart,
            end: tOrigEnd,
            originalText: origText,
            originalLabel: origLabel,
            originalStart: tOrigStart,
            originalEnd: tOrigEnd,
            originalSources: origSources,
            rejectedAnnotation: {
              text: String(origText || ''),
              label: String(origLabel || ''),
              type: String(origLabel || ''),
              start: tOrigStart,
              end: tOrigEnd,
              sources: origSources.map(String),
              source: String(origSources[0] || 'llm'),
              confidence: Number(rawEnt?.score ?? e.confidence ?? 1),
            },
            status: 'deleted',
            validationStatus: 'rejected',
            isManual: true,
          };
        });
      }
      return prev.filter((e) => !matchesEntity(e, target));
    });

    if (focusedSpan && matchesEntity(focusedSpan, target)) {
      setFocusedSpan(null);
    }
    annotation?.setActiveEditingEntity?.(null);
    annotation?.clearSelection?.();

    setDirtyState(true, { bumpVersion: true });
    setMessage('');
  }, [isValidation, passage?.originalEntities, focusedSpan, annotation, setDirtyState]);

  /*
   * The label sidebar applies to whichever passage is open. Adding works in
   * both workflows, and when nothing is dragged/selected, clicking a label or
   * pressing 1-9 relabels the focused entity in place in both Annotate and
   * Validation modes.
   */
  useEffect(() => {
    const relabelTarget = focusedSpan || annotation?.activeEditingEntity;
    annotation?.registerLineAnnotator?.({
      onAddEntity: addEntity,
      onUpdateEntity: updateEntity,
      onDeleteEntity: deleteEntity,
      onRelabel: relabelTarget
        ? (label, subtype) => {
            if (isValidation) {
              decideEntity(relabelTarget, 'relabelled', label, subtype);
            } else {
              updateEntity(relabelTarget, { label, subtype: subtype || undefined });
            }
          }
        : null,
    });
  }, [
    annotation?.registerLineAnnotator,
    annotation?.activeEditingEntity,
    addEntity,
    updateEntity,
    deleteEntity,
    decideEntity,
    focusedSpan,
    isValidation,
  ]);

  /* -------------------------------- persistence ------------------------------ */

  const enqueue = useCallback((task) => {
    pendingRef.current += 1;
    setPendingSaves(pendingRef.current);
    const run = queueRef.current.then(
      () => task(),
      () => task()
    );
    const settle = () => {
      pendingRef.current -= 1;
      setPendingSaves(pendingRef.current);
    };
    queueRef.current = run.then(settle, settle);
    return run;
  }, []);

  const restoreCurrentDoc = useCallback(async () => {
    const base = docRef.current;
    if (!base) return;
    await restoreDocument(base);
  }, []);

  useEffect(() => {
    annotation?.registerRestore?.(restoreCurrentDoc);
  }, [annotation?.registerRestore, restoreCurrentDoc]);

  const isNotFoundError = (err) =>
    err?.status === 404 || /\bnot found\b/i.test(String(err?.message || ''));

  /** Applies the edit locally and persists it to the database, restoring automatically if TTL cleanup removed the doc. */
  const persist = useCallback(
    (segIndex, entities, note, { editVersionAtStart } = {}) => {
      const versionAtStart = editVersionAtStart ?? editVersionRef.current;
      setError('');

      const sorted = [...entities].sort(
        (a, b) => a.start - b.start || b.end - a.end || String(a.label || '').localeCompare(String(b.label || ''))
      );
      const base = docRef.current;
      const segments = (base.segments || []).map((seg) =>
        seg && Number(seg.index) === Number(segIndex)
          ? { ...seg, entities: sorted, nerStatus: 'done' }
          : seg
      );
      applyDoc({ ...base, segments, stats: computeStatsLocal(segments.filter(Boolean)) });

      const docId = base._id;
      const payload = sorted.map(stripTempId);

      return enqueue(async () => {
        let res;
        try {
          res = await saveSegmentEntities(docId, segIndex, payload);
        } catch (e) {
          if (isNotFoundError(e)) {
            // Document was auto-deleted after an earlier export; restore it with the same _id and retry once.
            try {
              await restoreDocument(docRef.current);
              res = await saveSegmentEntities(docId, segIndex, payload);
            } catch (retryErr) {
              window.clearTimeout(messageTimerRef.current);
              setMessage('');
              setError(`That passage could not be saved: ${retryErr.message}. Press Approve & Save All to try again.`);
              setDirtyState(true);
              throw retryErr;
            }
          } else {
            window.clearTimeout(messageTimerRef.current);
            setMessage('');
            setError(`That passage could not be saved: ${e.message}. Press Approve & Save All to try again.`);
            setDirtyState(true);
            throw e;
          }
        }

        const noNewEditsSinceSave = editVersionRef.current === versionAtStart;
        if (noNewEditsSinceSave) {
          setDirtyState(false);
        }

        // Pick up stored ids, but only while this passage is untouched since.
        if (Array.isArray(res?.savedEntities)) {
          const now = docRef.current;
          const stored = [...res.savedEntities].sort(
            (a, b) => a.start - b.start || b.end - a.end || String(a.label || '').localeCompare(String(b.label || ''))
          );
          const segments2 = (now.segments || []).map((s) =>
            s && Number(s.index) === Number(segIndex)
              ? {
                  ...s,
                  entities: stored,
                  ...(Array.isArray(res?.savedRelationships)
                    ? { relationships: res.savedRelationships }
                    : {}),
                  nerStatus: 'done',
                }
              : s
          );
          applyDoc({ ...now, segments: segments2, stats: res.stats || now.stats });
          const activePassage = now.segments?.[currentPassageIndexRef.current];
          const isStillActive =
            activePassage &&
            (Number(activePassage.index) === Number(segIndex) || Number(currentPassageIndexRef.current) === Number(segIndex));
          if (isStillActive && noNewEditsSinceSave) {
            setWorking(stored);
            workingRef.current = stored;
            if (Array.isArray(res?.savedRelationships) && !isRelDirtyRef.current) {
              setWorkingRelationships(res.savedRelationships);
            }
          }
        }
        if (note && noNewEditsSinceSave) flash(note);
        return res;
      });
    },
    [applyDoc, enqueue, flash, setDirtyState, setWorking]
  );

  const goToRef = useRef(() => {});

  const goTo = useCallback(
    async (nextIndex, { force = false } = {}) => {
      if (isSavingRef.current) return;
      const clamped = Math.min(Math.max(0, nextIndex), Math.max(0, totalPassages - 1));
      if (clamped === passageIndex) return;

      if (!force && isDirtyRef.current) {
        setPendingNavigationIndex(clamped);
        setShowUnsavedChangesModal(true);
        return;
      }

      currentPassageIndexRef.current = clamped;
      setPassageIndex(clamped);

      const currentSegments = docRef.current?.segments || passages;
      const nextPassage = currentSegments[clamped];
      const nextEntities = nextPassage?.entities || [];
      setWorking(nextEntities);
      workingRef.current = nextEntities;
      setDirtyState(false, { bumpVersion: true });
      setFocusedSpan(null);
      annotation?.clearSelection?.();
      annotation?.setActiveEditingEntity?.(null);
    },
    [passageIndex, passages, totalPassages, annotation, setDirtyState]
  );

  useEffect(() => {
    goToRef.current = goTo;
  }, [goTo]);

  /*
   * Write whatever is open, then wait for the queue to drain. Called before the
   * export reads the document back from the server, so a span someone has just
   * marked cannot be missing from the file they are handed.
   */
  const handleSaveRelationships = useCallback(
    async ({ advanceNext = false, relationshipsOverride = null } = {}) => {
      if (isRelSaving || !passage) return false;
      const segIdx = passage.index != null ? passage.index : passageIndex;
      const sourceRels = Array.isArray(relationshipsOverride)
        ? relationshipsOverride
        : workingRelationshipsRef.current;
      const payload = syncRelationshipsClient(sourceRels, workingRef.current);
      if (Array.isArray(relationshipsOverride)) {
        setWorkingRelationships(payload);
      }
      setIsRelSaving(true);
      setRelError('');
      try {
        let res;
        try {
          res = await saveSegmentRelationships(docRef.current._id, segIdx, payload);
        } catch (e) {
          if (isNotFoundError(e)) {
            await restoreDocument(docRef.current);
            res = await saveSegmentRelationships(docRef.current._id, segIdx, payload);
          } else {
            throw e;
          }
        }
        const stored = Array.isArray(res?.savedRelationships) ? res.savedRelationships : payload;
        const now = docRef.current;
        const nextSegs = (now.segments || []).map((s) =>
          s && Number(s.index) === Number(segIdx) ? { ...s, relationships: stored } : s
        );
        applyDoc({ ...now, segments: nextSegs });
        setWorkingRelationships(stored);
        isRelDirtyRef.current = false;
        setIsRelDirty(false);
        setRelMessage('Relationships saved to database');
        if (advanceNext && passageIndex < totalPassages - 1) {
          await goToRef.current(passageIndex + 1, { force: true });
        }
        return true;
      } catch (err) {
        setRelError(`Could not save relationships: ${err.message}`);
        return false;
      } finally {
        setIsRelSaving(false);
      }
    },
    [applyDoc, isRelSaving, passage, passageIndex, setWorkingRelationships, totalPassages]
  );

  const flushPending = useCallback(async () => {
    if (isDirtyRef.current) {
      const currentSegments = docRef.current?.segments || passages;
      const currentPassage = currentSegments[passageIndex] || passage;
      const segIdx = currentPassage?.index != null ? currentPassage.index : passageIndex;
      await persist(segIdx, workingRef.current, null);
    }
    if (isRelDirtyRef.current && passage) {
      await handleSaveRelationships({ advanceNext: false });
    }
    await queueRef.current;
  }, [handleSaveRelationships, passage, passageIndex, passages, persist]);

  useEffect(() => {
    annotation?.registerFlush?.(flushPending);
  }, [annotation?.registerFlush, flushPending]);

  const handleDiscard = useCallback(() => {
    if (!passage) return;
    const currentSegments = docRef.current?.segments || passages;
    const currentPassage = currentSegments[passageIndex] || passage;
    const savedEntities = (currentPassage?.entities || []).map((e) => ({ ...e }));
    setWorking(savedEntities);
    workingRef.current = savedEntities;
    setDirtyState(false, { bumpVersion: true });
    setFocusedSpan(null);
    annotation?.clearSelection?.();
    annotation?.setActiveEditingEntity?.(null);
    setError('');
    flash('Changes discarded');
  }, [annotation, flash, passage, passageIndex, passages, setDirtyState, setWorking]);

  const approveAll = useCallback(() => {
    const approved = workingRef.current.map((e) =>
      e.status === 'deleted' ? e : { ...e, status: 'approved', source: e.source || 'human' }
    );
    setWorking(approved);
    setDirtyState(true, { bumpVersion: true });
    return approved;
  }, [setDirtyState, setWorking]);

  /** Validation: every entity still unjudged is confirmed as correct. */
  const confirmRemaining = useCallback(() => {
    const confirmed = workingRef.current.map((e) => {
      if (e.status === 'deleted') return e;
      if (!e.validationStatus || e.validationStatus === 'unreviewed') {
        const isRelabelled = Boolean(
          e.isManual || (e.originalLabel && e.label !== e.originalLabel)
        );
        return {
          ...e,
          validationStatus: isRelabelled ? 'relabelled' : 'confirmed',
          status: isRelabelled ? 'edited' : 'approved',
          source: 'human',
        };
      }
      return e;
    });
    setWorking(confirmed);
    setDirtyState(true, { bumpVersion: true });
    return confirmed;
  }, [setDirtyState, setWorking]);

  /** Validation: a passage holding nothing still has to be acknowledged. */
  const handleNothingToValidate = useCallback(async () => {
    if (!passage) return;
    setError('');
    const segIndex = passage.index != null ? passage.index : passageIndex;
    const base = docRef.current;
    const segments = (base.segments || []).map((seg) =>
      seg && seg.index === segIndex ? { ...seg, nothingToValidate: true } : seg
    );
    applyDoc({ ...base, segments });

    try {
      try {
        await acknowledgeEmptyPassage(base._id, segIndex);
      } catch (e) {
        if (isNotFoundError(e)) {
          await restoreDocument(docRef.current);
          await acknowledgeEmptyPassage(base._id, segIndex);
        } else {
          throw e;
        }
      }
      flash('Marked as nothing to validate');
      if (passageIndex < totalPassages - 1) await goToRef.current(passageIndex + 1);
    } catch (e) {
      setError(`That could not be recorded: ${e.message}`);
      throw e;
    }
  }, [applyDoc, flash, passage, passageIndex, totalPassages]);

  /**
   * Approves all text annotations on the current page and stores/saves them in the database.
   */
  const handleApproveAndSaveAll = useCallback(async () => {
    if (isSavingRef.current || !passage) return false;
    const currentSegments = docRef.current?.segments || passages;
    const currentPassage = currentSegments[passageIndex] || passage;
    if (!currentPassage) return false;
    const segIdx = currentPassage.index != null ? currentPassage.index : passageIndex;
    const versionAtStart = editVersionRef.current;

    let approved = [];
    if (isValidation) {
      const activeNonDeleted = workingRef.current.filter((e) => e.status !== 'deleted' && e.validationStatus !== 'rejected');
      if (activeNonDeleted.length === 0 && workingRef.current.length === 0) {
        setIsSaving(true);
        isSavingRef.current = true;
        try {
          await handleNothingToValidate();
          setDirtyState(false);
          return true;
        } catch (err) {
          setError(`Save failed: ${err.message}`);
          return false;
        } finally {
          setIsSaving(false);
          isSavingRef.current = false;
        }
      }
      approved = workingRef.current.map((e) => {
        if (e.status === 'deleted' || e.validationStatus === 'rejected') {
          return { ...e, status: 'deleted', validationStatus: 'rejected' };
        }
        const isRelabelled = e.validationStatus === 'relabelled' || Boolean(e.originalLabel && e.label !== e.originalLabel);
        const isAdded = e.validationStatus === 'added';
        const isUserModified = Boolean(e.isManual || isRelabelled || isAdded || e.source === 'human' || e.status === 'edited');
        return {
          ...e,
          status: 'approved',
          source: isUserModified ? 'human' : (e.source || 'human'),
          isManual: isUserModified,
          validationStatus: isRelabelled
            ? 'relabelled'
            : isAdded
            ? 'added'
            : (e.validationStatus && e.validationStatus !== 'unreviewed' ? e.validationStatus : 'confirmed'),
        };
      });
    } else {
      approved = workingRef.current.map((e) => {
        if (e.status === 'deleted') return e;
        const isUserModified = Boolean(
          e.isManual ||
          e.source === 'human' ||
          e.status === 'edited' ||
          (e.originalLabel && e.label !== e.originalLabel)
        );
        return {
          ...e,
          status: 'approved',
          source: isUserModified ? 'human' : (e.source || 'human'),
          isManual: isUserModified,
        };
      });
    }

    setWorking(approved);
    workingRef.current = approved;
    setIsSaving(true);
    isSavingRef.current = true;
    setError('');

    try {
      await persist(
        segIdx,
        approved,
        isValidation
          ? 'All annotations validated & saved to database'
          : 'All annotations approved & saved to database',
        { editVersionAtStart: versionAtStart }
      );
      if (editVersionRef.current === versionAtStart) {
        setDirtyState(false);
      }
      // Option B: Two-Step Guided Workflow — automatically move to Step 2 (Relationships)
      // after approving & saving Step 1 (Entities) when this passage has relationships.
      if (workingRelationshipsRef.current.length > 0 && workflowStep === 'entities') {
        setWorkflowStep('relationships');
      }
      return true;
    } catch (err) {
      window.clearTimeout(messageTimerRef.current);
      setMessage('');
      setError(`Save failed: ${err.message}. Please click Approve & Save All to try again.`);
      setDirtyState(true);
      return false;
    } finally {
      setIsSaving(false);
      isSavingRef.current = false;
    }
  }, [
    handleNothingToValidate,
    isValidation,
    passage,
    passageIndex,
    passages,
    persist,
    setDirtyState,
    setWorking,
    workflowStep,
  ]);

  const handleSave = handleApproveAndSaveAll;
  const handleApprove = handleApproveAndSaveAll;

  const handleModalSaveAndProceed = useCallback(async () => {
    if (pendingNavigationIndex == null) return;
    const target = pendingNavigationIndex;
    const success = await handleApproveAndSaveAll();
    if (success) {
      setShowUnsavedChangesModal(false);
      setPendingNavigationIndex(null);
      goTo(target, { force: true });
    }
  }, [goTo, handleApproveAndSaveAll, pendingNavigationIndex]);

  const handleModalDiscardAndProceed = useCallback(() => {
    if (pendingNavigationIndex == null) return;
    const target = pendingNavigationIndex;
    handleDiscard();
    setShowUnsavedChangesModal(false);
    setPendingNavigationIndex(null);
    goTo(target, { force: true });
  }, [goTo, handleDiscard, pendingNavigationIndex]);

  const handleModalCancel = useCallback(() => {
    setShowUnsavedChangesModal(false);
    setPendingNavigationIndex(null);
  }, []);

  const handleReset = useCallback(() => {
    if (!passage) return;
    if (
      !window.confirm(
        'Put this passage back to what the model proposed? Anything you added here is dropped.'
      )
    ) {
      return;
    }
    const baseline = (passage.originalEntities || []).map((e) => ({ ...e }));
    setWorking(baseline);
    workingRef.current = baseline;
    setDirtyState(false, { bumpVersion: true });
    flash('Back to model output');
    const docId = docRef.current._id;
    const segments = (docRef.current.segments || []).map((seg) =>
      seg.index === passage.index ? { ...seg, entities: baseline } : seg
    );
    applyDoc({ ...docRef.current, segments, stats: computeStatsLocal(segments) });
    enqueue(() =>
      resetSegment(docId, passage.index).catch((e) => {
        setError(`That passage could not be reset: ${e.message}`);
      })
    );
  }, [applyDoc, enqueue, flash, passage]);

  // Keys: A approves, arrows move, 1-9 label the selection (handled in context).
  useEffect(() => {
    const onKeyDown = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (viewMode !== 'focus') return;
      if (isSavingRef.current) return;
      if (e.key === 'ArrowRight') {
        if (passageIndex < totalPassages - 1) {
          e.preventDefault();
          goTo(passageIndex + 1);
        }
        return;
      }
      if (e.key === 'ArrowLeft') {
        if (passageIndex > 0) {
          e.preventDefault();
          goTo(passageIndex - 1);
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
        return;
      }
      if ((e.key === 'a' || e.key === 'A') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleApproveAndSaveAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goTo, handleApprove, passageIndex, totalPassages, viewMode]);

  /*
   * Warn if the tab closes with a write still going out, or with work on screen
   * that has not been written at all. The second case is the one that loses
   * annotations: a span is tagged, nothing is pressed, and the passage is only
   * on screen.
   */
  useEffect(() => {
    if (pendingSaves === 0 && !isDirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pendingSaves, isDirty]);

  const act = async (seg, ent, body) => {
    try {
      applyDoc(await reviewEntity(docRef.current._id, seg.index, ent._id, body));
    } catch (e) {
      setError(e.message);
    }
  };

  /* --------------------------------- counts --------------------------------- */

  const docTotals = useMemo(() => {
    const counts = {};
    let active = 0;
    let manual = 0;
    let reviewedPassages = 0;
    let awaitingModel = 0;

    (doc.segments || []).forEach((seg) => {
      if (!seg) return;
      if (seg.nerStatus === 'pending') awaitingModel += 1;

      if (doc.kind === 'validate') {
        const ents = seg.entities || [];
        const complete = ents.length
          ? ents.every((e) => e.validationStatus && e.validationStatus !== 'unreviewed')
          : seg.nothingToValidate === true;
        if (complete) reviewedPassages += 1;
        ents.forEach((e) => {
          if (e.status === 'deleted') return;
          active += 1;
          if (e.validationStatus === 'confirmed' || e.validationStatus === 'relabelled') manual += 1;
          counts[e.label] = (counts[e.label] || 0) + 1;
        });
        return;
      }

      let touched = false;
      (seg.entities || []).forEach((e) => {
        if (e.status === 'deleted') return;
        active += 1;
        if (e.source === 'human') manual += 1;
        if (e.source === 'human' || e.status === 'approved' || e.status === 'edited') touched = true;
        counts[e.label] = (counts[e.label] || 0) + 1;
      });
      if (touched) reviewedPassages += 1;
    });

    return { active, manual, model: active - manual, counts, reviewedPassages, awaitingModel };
  }, [doc]);

  // Top 5 words per label, from the saved passages. `doc` is replaced on every
  // Approve & Save, so these refresh as soon as a save lands.
  const topWordsByLabel = useMemo(() => getTopWordsByLabel(doc.segments, 5), [doc.segments]);

  const workingSpans = useMemo(() => {
    const pText = passage?.text || '';
    const mText = getMetadataTextForPassage(passage);
    const valid = [...working].filter((e) => {
      if (!e || e.status === 'deleted') return false;
      if (e.field === 'metadata') {
        if (mText && (e.start < 0 || e.end > mText.length || e.start >= e.end)) {
          return false;
        }
        return true;
      }
      // Strict boundary check: ensure span belongs to current passage text
      if (pText && (e.start < 0 || e.end > pText.length || e.start >= e.end)) {
        return false;
      }
      return true;
    });
    const byKey = new Map();
    for (const span of valid) {
      const k = span.field === 'metadata' ? `metadata:${span.start}:${span.end}` : `${span.start}:${span.end}`;
      const existing = byKey.get(k);
      if (!existing || (!existing.rejectedAnnotation && span.rejectedAnnotation)) {
        byKey.set(k, span);
      }
    }
    return [...byKey.values()].sort((a, b) => {
      const aMeta = a.field === 'metadata' ? 0 : 1;
      const bMeta = b.field === 'metadata' ? 0 : 1;
      if (aMeta !== bMeta) return aMeta - bMeta;
      return a.start - b.start;
    });
  }, [working, passage]);

  /*
   * Which sources backed an entity is the most useful thing a validator can
   * see, and it lives in the untouched source record rather than in the stored
   * entity. Looked up by offset for display only; never saved back.
   */
  const displaySpans = useMemo(() => {
    if (!isValidation) return workingSpans;
    const provided = Array.isArray(passage?.sourceRecord?.entities)
      ? passage.sourceRecord.entities
      : [];
    if (provided.length === 0) return workingSpans;
    const byOffset = new Map(provided.map((e) => [`${e.start}:${e.end}`, e]));
    return workingSpans.map((span) => {
      if (Array.isArray(span.sources) && span.sources.length > 0) {
        return span;
      }
      const origin = byOffset.get(`${span.start}:${span.end}`);
      return origin && Array.isArray(origin.sources)
        ? { ...span, sources: origin.sources }
        : span;
    });
  }, [workingSpans, isValidation, passage]);

  const lineNumberFor = useCallback(
    (span) => {
      if (span?.field === 'metadata') return 'Meta';
      const i = sentences.findIndex((s) => span.start >= s.start && span.start < s.end);
      return i >= 0 ? i + 1 : null;
    },
    [sentences]
  );

  const meanConfidence = useMemo(() => {
    const model = (passage?.originalEntities || []).filter((e) => e.confidence != null);
    if (model.length === 0) return null;
    return (model.reduce((a, e) => a + Number(e.confidence), 0) / model.length) * 100;
  }, [passage]);

  return (
    <div className="flex min-h-[calc(100vh-3.3rem)] flex-col">
      <div
        className={`mx-auto w-full flex-1 px-5 pb-8 pt-6 ${
          viewMode === 'focus' ? 'lg:px-4' : 'max-w-[1560px] lg:px-8'
        }`}
      >
        {error && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border-l-2 border-hand bg-sheet px-4 py-3 text-[13px] text-ink">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="rounded border border-rule bg-sheet px-2 py-1 text-[12px] text-ink-soft transition hover:border-rule-strong hover:text-ink"
            >
              Dismiss
            </button>
          </div>
        )}

        {viewMode === 'focus' ? (
          totalPassages > 0 && passage ? (
            <div
              className={`grid grid-cols-1 items-start gap-6 lg:gap-4 ${
                workflowStep === 'relationships'
                  ? 'md:grid-cols-[1fr_26rem] lg:grid-cols-[15rem_minmax(0,1fr)_27rem] xl:grid-cols-[15rem_minmax(0,1fr)_32rem]'
                  : 'md:grid-cols-[1fr_24rem] lg:grid-cols-[15rem_1fr_24rem] xl:grid-cols-[15rem_50vw_minmax(0,1fr)]'
              }`}
            >
              {/* The span list sits to the left of the text it describes. */}
              <aside className="order-2 flex flex-col gap-4 md:order-none lg:sticky lg:top-[4.25rem] lg:h-[calc(100vh-6rem)]">
                <div className="min-h-0 flex-1">
                  <SpanListPanel
                    spans={displaySpans}
                    isValidation={isValidation}
                    onDecide={decideEntity}
                    lineNumberFor={lineNumberFor}
                    onUpdate={updateEntity}
                    onDelete={deleteEntity}
                    onApproveAll={isValidation ? confirmRemaining : approveAll}
                    focusedSpan={focusedSpan}
                    onFocusSpan={setFocusedSpan}
                    nerStatus={effectiveNerStatus}
                    passageNumber={passageIndex + 1}
                    pageNumber={passage?.page}
                  />
                </div>
                <div className="shrink-0">
                  <LeftAnnotationSidebar
                    doc={doc}
                    totalPassages={totalPassages}
                    currentPassageNumber={passageIndex + 1}
                    reviewedPassages={docTotals.reviewedPassages}
                    awaitingModel={docTotals.awaitingModel}
                    ingestionStatus={ingestionStatus}
                    ingestedCount={ingestedCount}
                    activeFilter={filter}
                    onFilterChange={setFilter}
                    onUploadClick={onOpenUpload}
                    onJumpToPassage={(n) => goTo(n - 1)}
                  />
                </div>
              </aside>

              <main className="order-1 min-w-0 md:order-none">
                <PassageAnnotationCard
                  doc={doc}
                  passage={passage}
                  isValidation={isValidation}
                  onNothingToValidate={handleNothingToValidate}
                  onFocusEntity={setFocusedSpan}
                  nerStatus={effectiveNerStatus}
                  sentences={sentences}
                  entities={working}
                  passageNumber={passageIndex + 1}
                  totalPassages={totalPassages}
                  isDirty={isDirty}
                  isSaving={isSaving}
                  message={message}
                  error={error}
                  onApproveAndSaveAll={handleApproveAndSaveAll}
                  onApprove={handleApproveAndSaveAll}
                  onSave={handleApproveAndSaveAll}
                  onDiscard={handleDiscard}
                  onReset={handleReset}
                  onNext={() => goTo(passageIndex + 1)}
                  onPrev={() => goTo(passageIndex - 1)}
                  hasPrev={passageIndex > 0}
                  hasNext={passageIndex < totalPassages - 1}
                  onRetryPredict={() => requestWindow(passageIndex, { force: true })}
                  onDeleteEntity={deleteEntity}
                  focusedSpan={focusedSpan}
                  workflowStep={workflowStep}
                  onChangeWorkflowStep={(step) => {
                    setHoveredRel(null);
                    setWorkflowStep(step);
                  }}
                  hoveredRel={hoveredRel}
                  relationships={syncedRelationships}
                  onChangeRelationships={handleChangeRelationships}
                  onSaveRelationships={handleSaveRelationships}
                  isRelDirty={isRelDirty}
                  isRelSaving={isRelSaving}
                  relMessage={relMessage}
                  relError={relError}
                />
              </main>

              {/* Right column: strictly switches to Relationships panel when Relationships tab is active; Entity labels otherwise. */}
              <aside className="order-3 md:order-none md:sticky md:top-[4.25rem] md:h-[calc(100vh-6rem)]">
                {workflowStep === 'relationships' ? (
                  <RelationshipVerificationPanel
                    sidebarMode
                    relationships={syncedRelationships}
                    entities={working}
                    onChangeRelationships={handleChangeRelationships}
                    onSaveRelationships={handleSaveRelationships}
                    onBackToEntities={() => {
                      setHoveredRel(null);
                      setWorkflowStep('entities');
                    }}
                    onHoverRelationship={setHoveredRel}
                    isSaving={isRelSaving}
                    isDirty={isRelDirty}
                    hasNext={passageIndex < totalPassages - 1}
                    message={relMessage}
                    error={relError}
                  />
                ) : (
                  <EntityPaletteSidebar
                    isValidation={isValidation}
                    focusedSpan={focusedSpan}
                    onClearFocus={() => {
                      setFocusedSpan(null);
                      annotation?.setActiveEditingEntity?.(null);
                    }}
                    modelSpans={(passage.originalEntities || []).length}
                    manualSpans={
                      workingSpans.filter((e) => e.source === 'human' || e.status === 'edited').length
                    }
                    meanConfidence={meanConfidence}
                    entityCounts={docTotals.counts}
                    topWordsByLabel={topWordsByLabel}
                    doc={doc}
                    workingEntities={working}
                  />
                )}
              </aside>
            </div>
          ) : totalPassages > 0 && !passage ? (
            <div className="flex items-center justify-center gap-2.5 rounded-md border border-rule bg-sheet px-5 py-12 text-[13px] text-ink-soft">
              <Loader2 className="h-4 w-4 animate-spin text-ink-faint" />
              <span>
                {loadingPassage || ingestionStatus === 'ingesting'
                  ? `Loading passage ${(passageIndex + 1).toLocaleString()} of ${totalPassages.toLocaleString()}...`
                  : `Fetching passage ${(passageIndex + 1).toLocaleString()}...`}
              </span>
            </div>
          ) : (
            <p className="rounded-md border border-rule bg-sheet px-5 py-10 text-center text-[13px] text-ink-faint">
              This document has no passages to annotate.
            </p>
          )
        ) : (
          <div className="mx-auto max-w-5xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rule bg-sheet px-4 py-2.5">
              <p className="text-[12.5px] text-ink-soft">
                {totalPassages.toLocaleString()} passages
                {docTotals.awaitingModel > 0
                  ? `, ${docTotals.awaitingModel.toLocaleString()} not read by the model yet`
                  : ''}
                {filter === 'review' ? ' — showing low confidence only' : ''}
              </p>
              <button
                type="button"
                onClick={() => setViewMode('focus')}
                className="rounded-md bg-ink px-2.5 py-1.5 text-[12.5px] font-medium text-paper transition hover:bg-ink/90"
              >
                Back to one passage
              </button>
            </div>

            {passages.filter(Boolean).map((seg) => (
              <SegmentCard key={seg.index} seg={seg} filter={filter} onAction={act} />
            ))}
          </div>
        )}
      </div>

      <AnnotationBottomBar
        docId={doc._id}
        docFilename={doc.filename}
        docKind={doc.kind}
        currentPassageNumber={passageIndex + 1}
        totalPassages={totalPassages}
        sentenceCount={sentences.length}
        annotationsDone={docTotals.active}
        manualAnnotationsCount={docTotals.manual}
        modelAnnotationsCount={docTotals.model}
        pendingSaves={pendingSaves}
        predicting={predicting}
        awaitingModel={docTotals.awaitingModel}
        viewMode={viewMode}
        onToggleViewMode={() => setViewMode((m) => (m === 'focus' ? 'overview' : 'focus'))}
        onBeforeExport={flushPending}
      />

      <UnsavedChangesModal
        isOpen={showUnsavedChangesModal}
        onClose={handleModalCancel}
        onSaveAndProceed={handleModalSaveAndProceed}
        onDiscardAndProceed={handleModalDiscardAndProceed}
        isSaving={isSaving}
        error={error}
        targetPageNumber={pendingNavigationIndex != null ? pendingNavigationIndex + 1 : null}
      />
    </div>
  );
}
