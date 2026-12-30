import React, { useState, useMemo } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { getEntityColorStyle, formatEntityLabel } from '../utils/textUtils.jsx';
import { COMMON_RELATIONSHIP_TYPES } from '../utils/relationshipSync.js';

const REL_STATUS_LABEL = {
  confirmed: 'Correct',
  rejected: 'Wrong',
  edited: 'Edited',
  added: 'Added',
};

function formatWrappableRelation(label) {
  const str = String(label || '');
  const parts = str.split('_');
  if (parts.length <= 1) return str;
  return parts.map((part, i) => (
    <React.Fragment key={i}>
      {part}
      {i < parts.length - 1 ? (
        <>
          _<wbr />
        </>
      ) : null}
    </React.Fragment>
  ));
}

function EntityBadge({ text, type, originalType, struck = false, compact = false }) {
  const color = getEntityColorStyle(type);
  const typeChanged =
    originalType &&
    type &&
    String(originalType).trim().toLowerCase() !== String(type).trim().toLowerCase();

  return (
    <div
      className={`inline-flex max-w-full flex-col gap-0.5 rounded border ${
        compact ? 'w-full min-w-0 px-2 py-1' : 'px-2.5 py-1'
      } ${
        struck
          ? 'border-rule bg-paper/60 text-ink-faint line-through'
          : 'border-rule bg-sheet text-ink'
      }`}
    >
      <span
        className={`font-serif leading-snug ${
          compact ? 'break-words text-[13px]' : 'text-[14.5px]'
        }`}
        title={text}
      >
        {text}
      </span>
      <span
        className={`flex flex-wrap items-center gap-1 leading-tight ${
          compact ? 'text-[10px]' : 'gap-1.5 text-[11px]'
        }`}
      >
        <span
          className="h-[3px] w-2 shrink-0 rounded-full"
          style={{ backgroundColor: color.border }}
          aria-hidden="true"
        />
        <span className="truncate font-medium text-ink-soft" title={type ? formatEntityLabel(type) : 'Untyped'}>
          {type ? formatEntityLabel(type) : 'Untyped'}
        </span>
        {typeChanged && (
          <span className="text-[10px] text-ink-faint line-through">
            {formatEntityLabel(originalType)}
          </span>
        )}
      </span>
    </div>
  );
}

/**
 * Step 2: Relationship Verification Panel
 *
 * Displayed directly below the passage header when the Relationships tab is
 * clicked. Shows structured Head Entity (Type) -> Relationship -> Tail Entity (Type)
 * rows for validation, plus an inline builder to add new relationships.
 */
export default function RelationshipVerificationPanel({
  relationships = [],
  entities = [],
  onChangeRelationships,
  onSaveRelationships,
  onBackToEntities,
  onHoverRelationship,
  sidebarMode = false,
  isSaving = false,
  isDirty = false,
  hasNext = false,
  message = '',
  error = '',
}) {
  const [editingIndex, setEditingIndex] = useState(null);
  const [editLabelValue, setEditLabelValue] = useState('');
  const [showAddForm, setShowAddForm] = useState(() => relationships.length === 0);
  const [newHeadIdx, setNewHeadIdx] = useState('');
  const [newTailIdx, setNewTailIdx] = useState('');
  const [newRelLabel, setNewRelLabel] = useState('');

  const activeEntities = useMemo(
    () =>
      (entities || []).filter(
        (e) =>
          e &&
          e.field !== 'metadata' &&
          e.status !== 'deleted' &&
          e.validationStatus !== 'rejected'
      ),
    [entities]
  );

  const relationSuggestions = useMemo(() => {
    const set = new Set(COMMON_RELATIONSHIP_TYPES);
    relationships.forEach((r) => {
      if (r?.relationship) set.add(r.relationship);
    });
    return [...set].sort();
  }, [relationships]);

  const counts = useMemo(() => {
    let decided = 0;
    let flagged = 0;
    relationships.forEach((r) => {
      if (r.validationStatus && r.validationStatus !== 'unreviewed') decided += 1;
      if (r.entitySyncStatus === 'entity_rejected') flagged += 1;
    });
    return { total: relationships.length, decided, flagged };
  }, [relationships]);

  const updateAt = (idx, patch) => {
    const next = relationships.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    onChangeRelationships(next);
  };

  const hasLlmModification = (r) => {
    if (!r || r.validationStatus === 'added') return false;
    return Boolean(
      (r.originalRelationship && r.originalRelationship !== r.relationship) ||
      (r.originalHeadEntity && r.originalHeadEntity !== r.head_entity) ||
      (r.originalTailEntity && r.originalTailEntity !== r.tail_entity)
    );
  };

  const handleDecide = (idx, status) => {
    const cur = relationships[idx];
    if (!cur) return;
    if (status === 'confirmed' && hasLlmModification(cur)) {
      // Keep 'edited' status so original_llm_prediction is always preserved
      updateAt(idx, { validationStatus: 'edited', source: 'human', isManual: true });
      return;
    }
    const nextStatus = cur.validationStatus === status ? 'unreviewed' : status;
    updateAt(idx, { validationStatus: nextStatus });
  };

  const handleSwap = (idx) => {
    const cur = relationships[idx];
    if (!cur) return;
    updateAt(idx, {
      head_entity: cur.tail_entity,
      head_entity_type: cur.tail_entity_type,
      head_start: cur.tail_start,
      head_end: cur.tail_end,
      tail_entity: cur.head_entity,
      tail_entity_type: cur.head_entity_type,
      tail_start: cur.head_start,
      tail_end: cur.head_end,
      originalRelationship: cur.originalRelationship || cur.relationship,
      originalHeadEntity: cur.originalHeadEntity || cur.head_entity,
      originalHeadEntityType: cur.originalHeadEntityType || cur.head_entity_type,
      originalTailEntity: cur.originalTailEntity || cur.tail_entity,
      originalTailEntityType: cur.originalTailEntityType || cur.tail_entity_type,
      validationStatus: cur.validationStatus === 'added' ? 'added' : 'edited',
      source: 'human',
      isManual: true,
    });
  };

  const startEditLabel = (idx) => {
    const cur = relationships[idx];
    if (!cur) return;
    setEditingIndex(idx);
    setEditLabelValue(cur.relationship || '');
  };

  const commitEditLabel = (idx) => {
    const cleaned = editLabelValue.trim();
    const cur = relationships[idx];
    setEditingIndex(null);
    if (!cleaned || !cur || cleaned === cur.relationship) return;
    updateAt(idx, {
      originalRelationship: cur.originalRelationship || cur.relationship,
      originalHeadEntity: cur.originalHeadEntity || cur.head_entity,
      originalHeadEntityType: cur.originalHeadEntityType || cur.head_entity_type,
      originalTailEntity: cur.originalTailEntity || cur.tail_entity,
      originalTailEntityType: cur.originalTailEntityType || cur.tail_entity_type,
      relationship: cleaned,
      validationStatus: cur.validationStatus === 'added' ? 'added' : 'edited',
      source: 'human',
      isManual: true,
    });
  };

  const handleRemoveAdded = (idx) => {
    const next = relationships.filter((_, i) => i !== idx);
    onChangeRelationships(next);
  };

  const buildConfirmedRemaining = () =>
    relationships.map((r) => {
      if (r.entitySyncStatus === 'entity_rejected') {
        return !r.validationStatus || r.validationStatus === 'unreviewed'
          ? { ...r, validationStatus: 'rejected' }
          : r;
      }
      if (!r.validationStatus || r.validationStatus === 'unreviewed') {
        return { ...r, validationStatus: 'confirmed' };
      }
      return r;
    });

  const handleConfirmAndSaveAll = ({ advanceNext = false } = {}) => {
    const confirmed = buildConfirmedRemaining();
    onChangeRelationships(confirmed);
    onSaveRelationships({ advanceNext, relationshipsOverride: confirmed });
  };

  const handleAddRelationship = (e) => {
    e.preventDefault();
    const head = activeEntities[Number(newHeadIdx)];
    const tail = activeEntities[Number(newTailIdx)];
    const relLabel = newRelLabel.trim();
    if (!head || !tail || !relLabel) return;

    const added = {
      _id: `temp_rel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      head_entity: head.text,
      head_entity_type: head.label,
      head_start: head.start,
      head_end: head.end,
      relationship: relLabel,
      tail_entity: tail.text,
      tail_entity_type: tail.label,
      tail_start: tail.start,
      tail_end: tail.end,
      validationStatus: 'added',
      source: 'human',
      isManual: true,
      entitySyncStatus: 'ok',
    };
    onChangeRelationships([...relationships, added]);
    setNewHeadIdx('');
    setNewTailIdx('');
    setNewRelLabel('');
  };

  const isAddOpen = showAddForm || relationships.length === 0;

  return (
    <div
      data-testid="relationship-verification-panel"
      className={`overflow-hidden rounded-md border border-rule bg-sheet ${
        sidebarMode ? 'flex h-full flex-col' : ''
      }`}
    >
      {/* Header bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-rule px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="text-[13.5px] font-semibold text-ink">
            Relationships to validate
          </span>
          {counts.flagged > 0 && (
            <span className="rounded border border-hand/30 bg-hand/10 px-1.5 py-0.5 text-[11px] font-medium text-hand">
              {counts.flagged} entity rejected
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[12px] tabular-nums text-ink-faint">
            {counts.total} {counts.total === 1 ? 'relationship' : 'relationships'}
            {counts.decided > 0 ? `, ${counts.decided} decided` : ''}
          </span>
          {relationships.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              disabled={activeEntities.length < 2}
              className="inline-flex items-center gap-1 rounded border border-rule bg-sheet px-2.5 py-1 text-[12px] font-medium text-ink transition hover:border-rule-strong hover:bg-paper disabled:opacity-40"
              title={
                activeEntities.length < 2
                  ? 'Need at least 2 verified entities in this passage to add a relationship'
                  : 'Add a new relationship between two entities'
              }
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showAddForm ? 'Hide form' : 'Add relationship'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Add new relationship form */}
      {isAddOpen && (
        <form
          onSubmit={handleAddRelationship}
          data-testid="add-relationship-form"
          className="shrink-0 border-b border-rule bg-paper/65 px-4 py-3"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-ink">
              Add a new relationship between entities in this passage
            </span>
            {relationships.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded p-0.5 text-ink-faint hover:text-ink"
                aria-label="Close add relationship form"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {activeEntities.length < 2 ? (
            <p className="text-[12px] text-ink-faint">
              Tag or confirm at least 2 entities in Step 1 to link them here.
            </p>
          ) : (
            <div
              className={
                sidebarMode
                  ? 'grid grid-cols-1 gap-2'
                  : 'grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]'
              }
            >
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-ink-soft">Head entity (type)</span>
                <select
                  value={newHeadIdx}
                  onChange={(e) => setNewHeadIdx(e.target.value)}
                  aria-label="Head entity"
                  required
                  className="min-w-0 rounded border border-rule bg-sheet px-2.5 py-1.5 text-[12.5px] text-ink focus:border-ink focus:outline-none"
                >
                  <option value="">Select head entity…</option>
                  {activeEntities.map((ent, idx) => (
                    <option key={`h-${idx}-${ent.start}-${ent.end}`} value={idx}>
                      {ent.text} — {formatEntityLabel(ent.label)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-ink-soft">Relationship</span>
                <input
                  type="text"
                  list="agri-relation-suggestions"
                  value={newRelLabel}
                  onChange={(e) => setNewRelLabel(e.target.value)}
                  placeholder="e.g. has_management_action"
                  aria-label="Relationship label"
                  required
                  className="min-w-0 rounded border border-rule bg-sheet px-2.5 py-1.5 font-mono text-[12px] text-ink placeholder:font-sans placeholder:text-ink-faint focus:border-ink focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-ink-soft">Tail entity (type)</span>
                <select
                  value={newTailIdx}
                  onChange={(e) => setNewTailIdx(e.target.value)}
                  aria-label="Tail entity"
                  required
                  className="min-w-0 rounded border border-rule bg-sheet px-2.5 py-1.5 text-[12.5px] text-ink focus:border-ink focus:outline-none"
                >
                  <option value="">Select tail entity…</option>
                  {activeEntities.map((ent, idx) => (
                    <option key={`t-${idx}-${ent.start}-${ent.end}`} value={idx}>
                      {ent.text} — {formatEntityLabel(ent.label)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1 rounded border border-ink bg-ink px-3 py-1.5 text-[12.5px] font-medium text-paper transition hover:bg-ink/90 sm:w-auto"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      <datalist id="agri-relation-suggestions">
        {relationSuggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {/* Column headers (full-width table mode only) */}
      {!sidebarMode && relationships.length > 0 && (
        <div className="hidden grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1.05fr)_minmax(0,1fr)_9.5rem] items-center border-b border-rule bg-paper/45 px-2 py-1.5 text-[11.5px] font-medium text-ink-soft md:grid">
          <span className="pr-2 text-right font-mono text-[11px] text-ink-faint">#</span>
          <span className="px-2">Head entity &amp; type</span>
          <span className="px-2">Relationship</span>
          <span className="px-2">Tail entity &amp; type</span>
          <span className="px-2 text-right">Validation</span>
        </div>
      )}

      {/* Relationship rows */}
      <div className={sidebarMode ? 'scroll-slim min-h-0 flex-1 overflow-y-auto' : ''}>
      {relationships.length === 0 ? (
        <div className="px-5 py-6 text-center">
          <p className="text-[13px] text-ink-soft">
            No pre-extracted relationships in this passage yet.
          </p>
          <p className="mt-1 text-[12px] text-ink-faint">
            Use the form above to link any two entities from this passage, or proceed to the next passage.
          </p>
        </div>
      ) : (
        <div>
          {relationships.map((rel, idx) => {
            const status =
              rel.validationStatus && rel.validationStatus !== 'unreviewed'
                ? rel.validationStatus
                : null;
            const isRejected = status === 'rejected';
            const isAdded = status === 'added';
            const entityRejected = rel.entitySyncStatus === 'entity_rejected';
            const entityRelabelled = rel.entitySyncStatus === 'entity_relabelled';
            const isEditing = editingIndex === idx;
            const isIndirect = String(rel.expression_type || '')
              .toLowerCase()
              .includes('indirect');

            return (
              <div
                key={rel._id || `rel-${idx}-${rel.head_entity}-${rel.relationship}-${rel.tail_entity}`}
                data-testid={`relationship-row-${idx}`}
                data-entity-sync={rel.entitySyncStatus || 'ok'}
                onMouseEnter={() => onHoverRelationship?.(rel)}
                onMouseLeave={() => onHoverRelationship?.(null)}
                className={`border-b border-rule/60 transition last:border-0 ${
                  entityRejected
                    ? 'bg-hand/[0.04]'
                    : isRejected
                    ? 'bg-paper/45'
                    : 'hover:bg-paper/40'
                }`}
              >
                {sidebarMode ? (
                  <div className="space-y-2.5 px-3.5 py-3">
                    {/* Compact sidebar top row: index, expression badge, validation actions */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] tabular-nums text-ink-faint">
                          #{idx + 1}
                        </span>
                        {rel.expression_type && (
                          <span
                            className={`rounded px-1.5 py-px text-[10.5px] font-medium ${
                              isIndirect
                                ? 'border border-hand/30 bg-hand/10 text-hand'
                                : 'border border-rule bg-paper text-ink-soft'
                            }`}
                          >
                            {isIndirect ? 'Indirect' : 'Direct'}
                          </span>
                        )}
                        {status && (
                          <span
                            className={`text-[10.5px] font-medium ${
                              isRejected || status === 'edited' ? 'text-hand' : 'text-ink-faint'
                            }`}
                          >
                            · {REL_STATUS_LABEL[status]}
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleSwap(idx)}
                          disabled={entityRejected}
                          className="rounded border border-rule bg-sheet p-1 text-ink-faint transition hover:border-rule-strong hover:text-ink disabled:opacity-40"
                          title="Swap head and tail direction"
                          aria-label="Swap head and tail direction"
                        >
                          <ArrowLeftRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={entityRejected}
                          onClick={() => handleDecide(idx, 'confirmed')}
                          className={`rounded border px-2 py-0.5 text-[11.5px] transition disabled:opacity-40 ${
                            status === 'confirmed'
                              ? 'border-ink bg-ink font-medium text-paper'
                              : 'border-rule bg-sheet text-ink hover:border-rule-strong'
                          }`}
                          title={
                            entityRejected
                              ? 'Restore the rejected entity in Step 1 before confirming'
                              : 'Mark relationship as correct'
                          }
                        >
                          Correct
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecide(idx, 'rejected')}
                          className={`rounded border px-2 py-0.5 text-[11.5px] transition ${
                            isRejected
                              ? 'border-hand bg-hand font-medium text-paper'
                              : 'border-rule bg-sheet text-hand hover:border-hand/50'
                          }`}
                          title="Mark relationship as wrong"
                        >
                          Wrong
                        </button>
                        {isAdded && (
                          <button
                            type="button"
                            onClick={() => handleRemoveAdded(idx)}
                            className="rounded border border-rule bg-sheet p-1 text-hand transition hover:border-hand/50"
                            title="Remove this added relationship"
                            aria-label="Remove added relationship"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Strict single-row Head -> Relationship -> Tail layout */}
                    <div
                      className={`grid grid-cols-[minmax(0,1fr)_minmax(0,9.5rem)_minmax(0,1fr)] items-center gap-1.5 ${
                        entityRejected ? 'opacity-70' : ''
                      }`}
                    >
                      <EntityBadge
                        compact
                        text={rel.head_entity}
                        type={rel.head_entity_type}
                        originalType={rel.originalHeadEntityType}
                        struck={isRejected || entityRejected}
                      />

                      <div className="flex min-w-0 items-center justify-center gap-1">
                        {isEditing ? (
                          <span className="flex w-full min-w-0 items-center gap-1">
                            <input
                              type="text"
                              list="agri-relation-suggestions"
                              value={editLabelValue}
                              onChange={(e) => setEditLabelValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  commitEditLabel(idx);
                                } else if (e.key === 'Escape') {
                                  setEditingIndex(null);
                                }
                              }}
                              autoFocus
                              className="min-w-0 flex-1 rounded border border-ink bg-sheet px-1.5 py-0.5 font-mono text-[10.5px] text-ink focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitEditLabel(idx)}
                              className="shrink-0 rounded border border-ink bg-ink px-1.5 py-0.5 text-[10px] text-paper"
                            >
                              Save
                            </button>
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditLabel(idx)}
                              className={`inline-flex min-w-0 max-w-full items-center gap-1 rounded border px-1.5 py-0.5 text-left font-mono text-[10.5px] leading-tight transition ${
                                isRejected
                                  ? 'border-rule bg-paper text-ink-faint line-through'
                                  : status === 'edited'
                                  ? 'border-hand/40 bg-hand/10 text-hand'
                                  : 'border-rule bg-paper text-ink hover:border-rule-strong'
                              }`}
                              title={`${rel.relationship} (click to edit)`}
                            >
                              <span className="min-w-0 whitespace-normal break-words">
                                {formatWrappableRelation(rel.relationship)}
                              </span>
                              <Pencil className="h-2.5 w-2.5 shrink-0 opacity-60" />
                            </button>
                            <ArrowRight className="h-3 w-3 shrink-0 text-ink-faint" aria-hidden="true" />
                          </>
                        )}
                      </div>

                      <EntityBadge
                        compact
                        text={rel.tail_entity}
                        type={rel.tail_entity_type}
                        originalType={rel.originalTailEntityType}
                        struck={isRejected || entityRejected}
                      />
                    </div>

                    {status === 'edited' &&
                      rel.originalRelationship &&
                      rel.originalRelationship !== rel.relationship && (
                        <p className="text-[10.5px] text-ink-faint">
                          Was:{' '}
                          <span className="font-mono line-through">{rel.originalRelationship}</span>
                        </p>
                      )}
                  </div>
                ) : (
                <div className="grid grid-cols-1 gap-2.5 px-2 py-3 md:grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1.05fr)_minmax(0,1fr)_9.5rem] md:items-center md:gap-0">
                  {/* Index */}
                  <div className="hidden pr-2 text-right font-mono text-[11.5px] tabular-nums text-ink-faint md:block">
                    {idx + 1}
                  </div>

                  {/* Head Entity & Type */}
                  <div className={`min-w-0 px-2 ${entityRejected ? 'opacity-70' : ''}`}>
                    <span className="mb-0.5 block text-[10.5px] text-ink-faint md:hidden">
                      Head entity &amp; type
                    </span>
                    <EntityBadge
                      text={rel.head_entity}
                      type={rel.head_entity_type}
                      originalType={rel.originalHeadEntityType}
                      struck={isRejected || entityRejected}
                    />
                  </div>

                  {/* Relationship */}
                  <div className="min-w-0 px-2">
                    <span className="mb-0.5 block text-[10.5px] text-ink-faint md:hidden">
                      Relationship
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isEditing ? (
                        <span className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            list="agri-relation-suggestions"
                            value={editLabelValue}
                            onChange={(e) => setEditLabelValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitEditLabel(idx);
                              } else if (e.key === 'Escape') {
                                setEditingIndex(null);
                              }
                            }}
                            autoFocus
                            className="w-40 rounded border border-ink bg-sheet px-2 py-0.5 font-mono text-[11.5px] text-ink focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitEditLabel(idx)}
                            className="rounded border border-ink bg-ink px-1.5 py-0.5 text-[11px] text-paper"
                          >
                            Save
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEditLabel(idx)}
                          className={`inline-flex max-w-full items-center gap-1 rounded border px-2 py-1 font-mono text-[11.5px] transition ${
                            isRejected
                              ? 'border-rule bg-paper text-ink-faint line-through'
                              : status === 'edited'
                              ? 'border-hand/40 bg-hand/10 text-hand'
                              : 'border-rule bg-paper text-ink hover:border-rule-strong'
                          }`}
                          title="Click to edit relationship label"
                        >
                          <span className="truncate">{rel.relationship}</span>
                          <Pencil className="h-2.5 w-2.5 shrink-0 opacity-60" />
                        </button>
                      )}
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
                      <button
                        type="button"
                        onClick={() => handleSwap(idx)}
                        disabled={entityRejected}
                        className="rounded border border-rule bg-sheet p-1 text-ink-faint transition hover:border-rule-strong hover:text-ink disabled:opacity-40"
                        title="Swap head and tail direction"
                        aria-label="Swap head and tail direction"
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                      </button>
                    </div>
                    {status === 'edited' &&
                      rel.originalRelationship &&
                      rel.originalRelationship !== rel.relationship && (
                        <p className="mt-1 text-[10.5px] text-ink-faint">
                          Was:{' '}
                          <span className="font-mono line-through">{rel.originalRelationship}</span>
                        </p>
                      )}
                  </div>

                  {/* Tail Entity & Type */}
                  <div className={`min-w-0 px-2 ${entityRejected ? 'opacity-70' : ''}`}>
                    <span className="mb-0.5 block text-[10.5px] text-ink-faint md:hidden">
                      Tail entity &amp; type
                    </span>
                    <EntityBadge
                      text={rel.tail_entity}
                      type={rel.tail_entity_type}
                      originalType={rel.originalTailEntityType}
                      struck={isRejected || entityRejected}
                    />
                  </div>

                  {/* Validation buttons */}
                  <div className="flex flex-wrap items-center justify-start gap-1.5 px-2 md:justify-end">
                    <button
                      type="button"
                      disabled={entityRejected}
                      onClick={() => handleDecide(idx, 'confirmed')}
                      className={`rounded border px-2 py-1 text-[11.5px] transition disabled:opacity-40 ${
                        status === 'confirmed'
                          ? 'border-ink bg-ink font-medium text-paper'
                          : 'border-rule bg-sheet text-ink hover:border-rule-strong'
                      }`}
                      title={
                        entityRejected
                          ? 'Restore the rejected entity in Step 1 before confirming'
                          : 'Mark relationship as correct'
                      }
                    >
                      Correct
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecide(idx, 'rejected')}
                      className={`rounded border px-2 py-1 text-[11.5px] transition ${
                        isRejected
                          ? 'border-hand bg-hand font-medium text-paper'
                          : 'border-rule bg-sheet text-hand hover:border-hand/50'
                      }`}
                      title="Mark relationship as wrong"
                    >
                      Wrong
                    </button>
                    {isAdded && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAdded(idx)}
                        className="rounded border border-rule bg-sheet p-1 text-hand transition hover:border-hand/50"
                        title="Remove this added relationship"
                        aria-label="Remove added relationship"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {status && (
                      <span
                        className={`w-full text-[10.5px] md:text-right ${
                          isRejected || status === 'edited' ? 'text-hand' : 'text-ink-faint'
                        }`}
                      >
                        {REL_STATUS_LABEL[status]}
                      </span>
                    )}
                  </div>
                </div>
                )}

                {/* Previous LLM prediction summary (when swapped or relabelled) */}
                {hasLlmModification(rel) && (
                  <p className="border-t border-rule/40 bg-paper/35 px-4 py-1.5 text-[11.5px] text-ink-soft">
                    <span className="font-medium text-ink-faint">Original LLM prediction: </span>
                    <span className="font-serif">{rel.originalHeadEntity || rel.head_entity}</span>
                    <span className="mx-1.5 font-mono text-[11px] text-ink-faint">
                      ── {rel.originalRelationship || rel.relationship} →
                    </span>
                    <span className="font-serif">{rel.originalTailEntity || rel.tail_entity}</span>
                  </p>
                )}

                {/* Evidence snippet from imported JSON (when present) */}
                {rel.evidence && (
                  <p className="border-t border-rule/40 px-3.5 py-1.5 text-[11.5px] text-ink-soft">
                    <span className="font-medium text-ink-faint">Evidence: </span>
                    <span className="font-serif italic">&ldquo;{rel.evidence}&rdquo;</span>
                  </p>
                )}

                {/* Indirect reasoning clues (AgriCode-KG) */}
                {rel.indirect_clues && (
                  <p className="border-t border-rule/40 bg-hand/[0.03] px-3.5 py-1.5 text-[11px] text-ink-soft">
                    <span className="font-medium text-hand">Indirect clues: </span>
                    <span>{rel.indirect_clues}</span>
                  </p>
                )}

                {/* Entity-to-relation sync notice */}
                {(entityRejected || entityRelabelled) && (
                  <p
                    className={`border-t border-rule/40 px-4 py-1.5 text-[11.5px] ${
                      entityRejected ? 'font-medium text-hand' : 'text-ink-soft'
                    }`}
                  >
                    {entityRejected
                      ? rel.entitySyncNote || 'Entity rejected in Step 1'
                      : rel.entitySyncNote || 'Entity type updated from Step 1'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      </div>
      <div className="shrink-0 border-t border-rule px-4 py-2.5">
        {error && (
          <p
            role="alert"
            className="mb-2 rounded border border-hand/30 bg-hand/5 px-3 py-1.5 text-[12px] text-hand"
          >
            {error}
          </p>
        )}
        {message && !error && (
          <p className="mb-2 flex items-center gap-1.5 text-[12px] text-ink-soft">
            <Check className="h-3.5 w-3.5" />
            <span>{message}</span>
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToEntities}
            disabled={isSaving}
            className="inline-flex items-center gap-1 rounded-md border border-rule bg-sheet px-3 py-1.5 text-[12.5px] font-medium text-ink-soft transition hover:border-rule-strong hover:bg-paper hover:text-ink disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Step 1: Entities</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleConfirmAndSaveAll({ advanceNext: false })}
              disabled={isSaving}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-[12.5px] font-medium transition disabled:opacity-50 ${
                isDirty || counts.decided < counts.total
                  ? 'border border-ink bg-ink text-paper hover:bg-ink/90'
                  : 'border border-rule bg-sheet text-ink hover:border-rule-strong hover:bg-paper'
              }`}
              title="Confirm all remaining unreviewed relationships and save to database"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Confirm &amp; Save All</span>
                </>
              )}
            </button>
            {hasNext && (
              <button
                type="button"
                onClick={() => handleConfirmAndSaveAll({ advanceNext: true })}
                disabled={isSaving}
                className="inline-flex items-center gap-1 rounded-md border border-rule bg-sheet px-3.5 py-1.5 text-[12.5px] font-medium text-ink transition hover:border-rule-strong hover:bg-paper disabled:opacity-50"
                title="Confirm all remaining relationships, save, and go to next passage"
              >
                <span>Save &amp; Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
