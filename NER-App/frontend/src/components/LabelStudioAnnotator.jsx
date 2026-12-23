import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useAnnotation } from '../context/AnnotationContext.jsx';
import { getEntityColorStyle, formatEntityLabel, formatSubtypeLabel } from '../utils/textUtils.jsx';
import { CAPTION_ATTR, offsetsFromRange } from '../utils/selectionOffsets.js';
import { buildOverlapClusters, spanIdentityKey } from '../utils/overlapLayout.js';

/**
 * Interactive span annotator (supports both single and nested/overlapping spans).
 *
 * Marks follow proof-correction convention: a solid underline is the model's
 * reading, a dashed one is a person's. Non-overlapping spans render inline with
 * their caption below. Nested or overlapping spans render their text once as
 * atomic character slices with tiered colored underline tracks underneath
 * (inner spans closest to the text, outer spans below), so every span's exact
 * boundaries stay readable and selectable without duplicating words.
 */
export default function LabelStudioAnnotator({
  sentenceText,
  sentenceStart,
  sentenceEnd,
  entities,
  field = 'text',
  onAddEntity,
  onUpdateEntity,
  onDeleteEntity,
  readOnly = false,
  // Validation: entities are judged, never added, so dragging selects nothing.
  allowSelection = true,
  onFocusEntity,
  focusedSpan = null,
  onSelectionBlocked,
  onSelectionUnresolved,
}) {
  const containerRef = useRef(null);
  const [hoveredKey, setHoveredKey] = useState(null);
  const annotation = useAnnotation();
  const isMetadata = field === 'metadata';

  const selectedSpan = annotation?.selectedSpan;
  const setSelectedSpan = annotation?.setSelectedSpan;
  const activeEditingEntity = annotation?.activeEditingEntity;
  const setActiveEditingEntity = annotation?.setActiveEditingEntity;
  const clearSelection = annotation?.clearSelection;

  // Filter entities that fall within this sentence range and match this field ('text' vs 'metadata')
  const sentenceEntities = useMemo(() => {
    return (entities || [])
      .filter((e) => {
        if (!e || e.status === 'deleted') return false;
        const eIsMeta = e.field === 'metadata';
        if (eIsMeta !== isMetadata) return false;
        return e.start >= sentenceStart && e.start < sentenceEnd;
      })
      .sort(
        (a, b) =>
          a.start - b.start ||
          b.end - a.end ||
          String(a.label || '').localeCompare(String(b.label || ''))
      );
  }, [entities, sentenceStart, sentenceEnd, isMetadata]);

  // Group into non-overlapping clusters (single-entity marks vs multi-entity tiered tracks)
  const clusters = useMemo(
    () => buildOverlapClusters(sentenceEntities, sentenceText, sentenceStart, sentenceEnd),
    [sentenceEntities, sentenceText, sentenceStart, sentenceEnd]
  );

  const isSameEntity = (a, b) => {
    if (!a || !b) return false;
    if (a._id && b._id) return String(a._id) === String(b._id);
    return (
      (a.field === 'metadata') === (b.field === 'metadata') &&
      Number(a.start) === Number(b.start) &&
      Number(a.end) === Number(b.end) &&
      String(a.label || '') === String(b.label || '')
    );
  };

  const isEntityFocused = (ent) =>
    isSameEntity(activeEditingEntity, ent) || isSameEntity(focusedSpan, ent);

  const selectEntityForEdit = (ent, e) => {
    if (readOnly) return;
    if (e) e.stopPropagation();
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim()) {
      return;
    }
    if (onFocusEntity) onFocusEntity(ent);
    if (setActiveEditingEntity) setActiveEditingEntity(ent);
    if (clearSelection) clearSelection();
  };

  /*
   * Selection is read from the document rather than from a mouseup on this
   * element.
   *
   * Releasing the mouse a little outside the sentence — in the padding, the
   * gutter, or past the end of the last line — is completely normal when
   * selecting the final word, and an element-level handler never fires for it.
   * The selection was made, and nothing happened: indistinguishable from a
   * broken tagger. A document-level listener sees it, and each sentence
   * answers only for a selection that began inside it.
   */
  useEffect(() => {
    if (readOnly) return undefined;

    const onMouseUp = () => {
      const container = containerRef.current;
      if (!container) return;

      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      const startsHere = container.contains(range.startContainer);
      if (!startsHere) return; // another sentence will answer for it

      if (!allowSelection) {
        if (selection.toString().trim() && onSelectionBlocked) onSelectionBlocked();
        return;
      }

      // Began here but ran past the end of this sentence.
      if (!container.contains(range.endContainer)) {
        if (onSelectionUnresolved) onSelectionUnresolved('crosses-sentences');
        return;
      }

      const measured = offsetsFromRange(container, range, sentenceText);
      if (!measured) {
        if (selection.toString().trim() && onSelectionUnresolved) {
          onSelectionUnresolved('unresolved');
        }
        return;
      }

      if (setSelectedSpan) {
        setSelectedSpan({
          text: measured.text,
          ...(isMetadata ? { field: 'metadata' } : {}),
          localStart: measured.start,
          localEnd: measured.end,
          globalStart: sentenceStart + measured.start,
          globalEnd: sentenceStart + measured.end,
        });
      }
      if (setActiveEditingEntity) setActiveEditingEntity(null);
    };

    document.addEventListener('mouseup', onMouseUp);
    return () => document.removeEventListener('mouseup', onMouseUp);
  }, [
    readOnly,
    allowSelection,
    sentenceText,
    sentenceStart,
    isMetadata,
    setSelectedSpan,
    setActiveEditingEntity,
    onSelectionBlocked,
    onSelectionUnresolved,
  ]);

  const isManualEntity = (ent) =>
    Boolean(ent.isManual) ||
    ent.source === 'human' ||
    ent.status === 'edited' ||
    ent.validationStatus === 'added' ||
    ent.validationStatus === 'relabelled' ||
    ent._id?.toString().startsWith('temp_');

  const renderSingleEntity = (ent, entIdx) => {
    const entStartInSent = Math.max(0, ent.start - sentenceStart);
    const entEndInSent = Math.min(sentenceText.length, ent.end - sentenceStart);
    const entText = sentenceText.slice(entStartInSent, entEndInSent) || ent.text;
    const colorStyle = getEntityColorStyle(ent.label);
    const isManual = isManualEntity(ent);
    const isFresh = String(ent._id || '').startsWith('temp_');
    const isRejected = ent.validationStatus === 'rejected';
    const isEditing = isEntityFocused(ent);

    return (
      <span
        key={ent._id || `${ent.start}-${ent.end}-${ent.label}-${entIdx}`}
        className={`group relative mr-1 inline-flex select-text flex-col items-start align-baseline ${
          readOnly ? '' : 'cursor-pointer'
        }`}
        onClick={(e) => selectEntityForEdit(ent, e)}
        title={
          isManual
            ? `${formatEntityLabel(ent.label)} · added by hand`
            : `${formatEntityLabel(ent.label)} · model, ${(
                Number(ent.confidence ?? 1) * 100
              ).toFixed(0)}% confident`
        }
      >
        <span
          data-start={entStartInSent}
          data-end={entEndInSent}
          className={`inline px-[1px] pb-[2px] transition-colors ${
            isEditing ? 'bg-ink/[0.07]' : 'group-hover:bg-ink/[0.04]'
          } ${isRejected ? 'text-ink-faint line-through' : ''}`}
          style={{
            borderBottom: isRejected
              ? '2px dotted var(--color-rule-strong)'
              : `2px ${isManual ? 'dashed' : 'solid'} ${colorStyle.border}`,
            backgroundColor: isEditing ? undefined : isManual && !isRejected ? colorStyle.bg : undefined,
          }}
        >
          {entText}
        </span>

        <span
          {...{ [CAPTION_ATTR]: 'true' }}
          className={`flex select-none flex-col items-start pt-[3px] leading-tight ${
            isFresh ? 'mark-in' : ''
          }`}
        >
          <span className="flex items-center gap-1 text-[10px] leading-none">
            {isManual && (
              <span className="h-[3px] w-[3px] shrink-0 rounded-full bg-hand" aria-hidden="true" />
            )}
            <span
              style={{ color: isRejected ? undefined : colorStyle.border }}
              className={isRejected ? 'font-medium text-ink-faint line-through' : 'font-medium'}
            >
              {formatEntityLabel(ent.label)}
            </span>
            {!readOnly && (
              <button
                type="button"
                className="text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 hover:text-hand"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteEntity(ent);
                  if (activeEditingEntity && isSameEntity(activeEditingEntity, ent)) {
                    if (setActiveEditingEntity) setActiveEditingEntity(null);
                  }
                }}
                title="Remove this span"
              >
                ×
              </button>
            )}
          </span>
          {ent.subtype && (
            <span
              className={`mt-[2px] text-[9px] leading-tight ${
                isManual ? 'pl-[7px]' : ''
              } ${isRejected ? 'text-ink-faint line-through' : 'text-ink-soft'}`}
            >
              {formatSubtypeLabel(ent.subtype)}
            </span>
          )}
        </span>
      </span>
    );
  };

  const renderOverlapCluster = (cluster, clusterIdx) => {
    // Identify which entity inside this cluster is currently hovered or focused
    // so hovering/clicking a track isolates its exact character boundaries above.
    const highlightedEntity =
      cluster.entities.find((e) => hoveredKey && spanIdentityKey(e) === hoveredKey) ||
      cluster.entities.find((e) => isEntityFocused(e)) ||
      null;
    const highlightedColor = highlightedEntity ? getEntityColorStyle(highlightedEntity.label) : null;

    return (
      <span
        key={`overlap-${cluster.start}-${cluster.end}-${clusterIdx}`}
        data-testid="overlap-cluster"
        data-cluster-start={cluster.start - sentenceStart}
        data-cluster-end={cluster.end - sentenceStart}
        className="mr-1 inline-grid max-w-full align-baseline"
        style={{
          gridTemplateColumns: cluster.slices.map(() => 'auto').join(' '),
        }}
      >
        {/* Row 1: Uninterrupted sentence text as atomic slices with exact data-start/data-end */}
        {cluster.slices.map((slice, sIdx) => {
          const isCoveredByHighlight =
            highlightedEntity &&
            slice.covering.some((e) => isSameEntity(e, highlightedEntity));
          const allRejected =
            slice.covering.length > 0 &&
            slice.covering.every((e) => e.validationStatus === 'rejected');
          const innermostManual = slice.covering.find(
            (e) => isManualEntity(e) && e.validationStatus !== 'rejected'
          );
          const baseBg =
            isCoveredByHighlight && highlightedColor
              ? highlightedColor.bg
              : !highlightedEntity && innermostManual
                ? getEntityColorStyle(innermostManual.label).bg
                : undefined;

          return (
            <span
              key={`slice-${slice.localStart}-${slice.localEnd}`}
              data-start={slice.localStart}
              data-end={slice.localEnd}
              style={{
                gridRow: 1,
                gridColumn: `${sIdx + 1} / ${sIdx + 2}`,
                backgroundColor: baseBg,
              }}
              className={`select-text pb-[2px] leading-[1.35] transition-colors ${
                readOnly ? '' : 'cursor-pointer'
              } ${allRejected ? 'text-ink-faint line-through' : ''}`}
              onClick={(e) => {
                if (readOnly || slice.covering.length === 0) return;
                e.stopPropagation();
                const sel = window.getSelection();
                if (sel && !sel.isCollapsed && sel.toString().trim()) return;
                // Cycle through covering entities (innermost -> outer) if already focused
                const curIdx = slice.covering.findIndex((ent) => isEntityFocused(ent));
                const nextEnt =
                  curIdx >= 0
                    ? slice.covering[(curIdx + 1) % slice.covering.length]
                    : slice.covering[0];
                selectEntityForEdit(nextEnt);
              }}
            >
              {slice.text}
            </span>
          );
        })}

        {/* Rows 2+: Tiered colored underline tracks (Track 0 = innermost, Track 1+ = outer) */}
        {cluster.tracks.map((track, tIdx) => {
          const barRow = 2 + tIdx * 2;
          const captionRow = 3 + tIdx * 2;

          return (
            <React.Fragment key={`track-${tIdx}`}>
              {track.map((item, iIdx) => {
                const ent = item.entity;
                const entKey = spanIdentityKey(ent);
                const colorStyle = getEntityColorStyle(ent.label);
                const isManual = isManualEntity(ent);
                const isRejected = ent.validationStatus === 'rejected';
                const isActive = isEntityFocused(ent) || hoveredKey === entKey;
                const isFresh = String(ent._id || '').startsWith('temp_');
                const isInnerNested = cluster.entities.some(
                  (other) =>
                    other !== ent &&
                    Number(other.start) <= Number(ent.start) &&
                    Number(ent.end) <= Number(other.end) &&
                    (Number(other.start) < Number(ent.start) || Number(ent.end) < Number(other.end))
                );

                return (
                  <React.Fragment key={`titem-${entKey}-${iIdx}`}>
                    {/* Pixel-exact underline bar spanning only this entity's columns */}
                    <span
                      {...{ [CAPTION_ATTR]: 'true' }}
                      aria-hidden="true"
                      style={{
                        gridRow: barRow,
                        gridColumn: `${item.colStart} / ${item.colEnd}`,
                        borderBottom: isRejected
                          ? '2px dotted var(--color-rule-strong)'
                          : `${isActive ? '2.5px' : '2px'} ${isManual ? 'dashed' : 'solid'} ${
                              colorStyle.border
                            }`,
                        opacity: highlightedEntity && !isActive ? 0.45 : 1,
                      }}
                      className={`block select-none transition-opacity ${
                        tIdx === 0 ? 'h-[3px]' : 'mt-[4px] h-[3px]'
                      }`}
                    />

                    {/* Interactive label caption beneath the bar */}
                    <span
                      {...{ [CAPTION_ATTR]: 'true' }}
                      data-testid="overlap-track-caption"
                      data-entity-label={ent.label}
                      data-entity-start={ent.start}
                      data-entity-end={ent.end}
                      style={{
                        gridRow: captionRow,
                        gridColumn: `${item.captionColStart} / ${item.captionColEnd}`,
                      }}
                      onMouseEnter={() => setHoveredKey(entKey)}
                      onMouseLeave={() => setHoveredKey((prev) => (prev === entKey ? null : prev))}
                      className={`group flex min-w-0 select-none flex-col pt-[2px] leading-tight ${
                        item.captionAlign === 'end' ? 'items-end' : 'items-start'
                      } ${isFresh ? 'mark-in' : ''}`}
                    >
                      <span
                        className={`inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded px-[2px] text-[10px] leading-none transition-colors ${
                          isActive ? 'bg-ink/[0.06]' : ''
                        }`}
                      >
                        {isInnerNested && (
                          <span
                            className="font-mono text-[9px] text-ink-faint"
                            aria-hidden="true"
                            title="Nested inside an outer entity"
                          >
                            ↳
                          </span>
                        )}
                        {isManual && (
                          <span
                            className="h-[3px] w-[3px] shrink-0 rounded-full bg-hand"
                            aria-hidden="true"
                          />
                        )}
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={(e) => selectEntityForEdit(ent, e)}
                          style={{ color: isRejected ? undefined : colorStyle.border }}
                          className={`text-left focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-ink ${
                            isRejected
                              ? 'font-medium text-ink-faint line-through'
                              : isActive
                                ? 'font-semibold'
                                : 'font-medium hover:underline'
                          } ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
                          title={
                            isManual
                              ? `${formatEntityLabel(ent.label)} · "${ent.text}" · added by hand`
                              : `${formatEntityLabel(ent.label)} · "${ent.text}" · model, ${(
                                  Number(ent.confidence ?? 1) * 100
                                ).toFixed(0)}% confident`
                          }
                          aria-label={`Select ${formatEntityLabel(ent.label)} span: ${ent.text}`}
                        >
                          {formatEntityLabel(ent.label)}
                        </button>
                        {!readOnly && (
                          <button
                            type="button"
                            className={`text-ink-faint transition-opacity hover:text-hand ${
                              isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteEntity(ent);
                              if (activeEditingEntity && isSameEntity(activeEditingEntity, ent)) {
                                if (setActiveEditingEntity) setActiveEditingEntity(null);
                              }
                            }}
                            title={`Remove ${formatEntityLabel(ent.label)} ("${ent.text}")`}
                            aria-label={`Remove ${formatEntityLabel(ent.label)} span: ${ent.text}`}
                          >
                            ×
                          </button>
                        )}
                      </span>
                      {ent.subtype && (
                        <span
                          className={`mt-[1px] whitespace-nowrap text-[9px] leading-tight ${
                            isManual ? 'pl-[7px]' : ''
                          } ${isRejected ? 'text-ink-faint line-through' : 'text-ink-soft'}`}
                        >
                          {formatSubtypeLabel(ent.subtype)}
                        </span>
                      )}
                    </span>
                  </React.Fragment>
                );
              })}
            </React.Fragment>
          );
        })}
      </span>
    );
  };

  const renderAnnotatedText = () => {
    const pieces = [];
    let currentPos = sentenceStart;

    clusters.forEach((cluster, clusterIdx) => {
      if (cluster.start > currentPos) {
        const segStart = currentPos - sentenceStart;
        const segEnd = cluster.start - sentenceStart;
        pieces.push(
          <span
            key={`text-${currentPos}`}
            data-start={segStart}
            data-end={segEnd}
            className="select-text"
          >
            {sentenceText.slice(segStart, segEnd)}
          </span>
        );
      }

      if (cluster.isOverlap) {
        pieces.push(renderOverlapCluster(cluster, clusterIdx));
      } else {
        pieces.push(renderSingleEntity(cluster.entities[0], clusterIdx));
      }

      currentPos = Math.max(currentPos, cluster.end);
    });

    if (currentPos < sentenceEnd) {
      const segStart = currentPos - sentenceStart;
      const segEnd = sentenceText.length;
      pieces.push(
        <span
          key={`text-end-${currentPos}`}
          data-start={segStart}
          data-end={segEnd}
          className="select-text"
        >
          {sentenceText.slice(segStart, segEnd)}
        </span>
      );
    }

    return pieces;
  };

  return (
    <div
      ref={containerRef}
      className={`font-serif text-[20px] leading-[2.5] text-ink transition-colors ${
        selectedSpan ? 'selection:bg-[#f0d9d6]' : ''
      }`}
    >
      {renderAnnotatedText()}
    </div>
  );
}
