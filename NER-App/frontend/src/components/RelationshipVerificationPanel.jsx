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
  confirmed: 'confirmed',
  rejected: 'rejected',
  edited: 'edited',
  added: 'added',
};

function EntityChip({ text, type, originalType, struck = false }) {
  const color = getEntityColorStyle(type);
  const typeChanged =
    originalType &&
    type &&
    String(originalType).trim().toLowerCase() !== String(type).trim().toLowerCase();

  return (
    <span
      className={`inline-flex max-w-full flex-wrap items-center gap-1.5 rounded border px-2 py-0.5 ${
        struck
          ? 'border-rule bg-paper/60 text-ink-faint line-through'
          : 'border-rule bg-sheet text-ink'
      }`}
    >
      <span
        className="h-[3px] w-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: color.border }}
        aria-hidden="true"
      />
      <span className="font-serif text-[14px] leading-snug">{text}</span>
      {type && (
        <span className="text-[11px] font-medium text-ink-soft">
          {formatEntityLabel(type)}
        </span>
      )}
      {typeChanged && (
        <span className="text-[10.5px] text-ink-faint line-through">
          {formatEntityLabel(originalType)}
        </span>
      )}
    </span>
  );
}

/**
 * Step 2: Relationship Verification Panel
 *
 * Renders inside the main proof column right below the read-only passage text.
 * Uses Fieldnote's proof-sheet grammar (numbered gutter, hairline dividers,
 * ink/paper/hand tokens) so entity-to-relationship transitions feel cohesive.
 */
export default function RelationshipVerificationPanel({
  relationships = [],
  entities = [],
  onChangeRelationships,
  onSaveRelationships,
  onBackToEntities,
  onHoverRelationship,
  isSaving = false,
  isDirty = false,
  hasNext = false,
  message = '',
  error = '',
}) {
  const [editingIndex, setEditingIndex] = useState(null);
  const [editLabelValue, setEditLabelValue] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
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

  const handleDecide = (idx, status) => {
    const cur = relationships[idx];
    if (!cur) return;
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
      originalHeadEntity: cur.originalHeadEntity || cur.head_entity,
      originalHeadEntityType: cur.originalHeadEntityType || cur.head_entity_type,
      originalTailEntity: cur.originalTailEntity || cur.tail_entity,
      originalTailEntityType: cur.originalTailEntityType || cur.tail_entity_type,
      validationStatus: cur.validationStatus === 'added' ? 'added' : 'edited',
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
      relationship: cleaned,
      validationStatus: cur.validationStatus === 'added' ? 'added' : 'edited',
      isManual: true,
    });
  };

  const handleRemoveAdded = (idx) => {
    const next = relationships.filter((_, i) => i !== idx);
    onChangeRelationships(next);
  };

  const handleConfirmRemaining = () => {
    const next = relationships.map((r) => {
      if (r.entitySyncStatus === 'entity_rejected') {
        return r.validationStatus === 'unreviewed'
          ? { ...r, validationStatus: 'rejected' }
          : r;
      }
      if (!r.validationStatus || r.validationStatus === 'unreviewed') {
        return { ...r, validationStatus: 'confirmed' };
      }
      return r;
    });
    onChangeRelationships(next);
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
    setShowAddForm(false);
  };

  return (
    <div
      data-testid="relationship-verification-panel"
      className="overflow-hidden rounded-md border border-rule bg-sheet"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="text-[13.5px] font-semibold text-ink">
            Step 2 · Verify relationships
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
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            disabled={activeEntities.length < 2}
            className="inline-flex items-center gap-1 rounded border border-rule bg-sheet px-2 py-1 text-[12px] font-medium text-ink transition hover:border-rule-strong hover:bg-paper disabled:opacity-40"
            title={
              activeEntities.length < 2
                ? 'Need at least 2 verified entities in this passage to add a relationship'
                : 'Add a missing relationship between two verified entities'
            }
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add relationship</span>
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddRelationship}
          className="border-b border-rule bg-paper/65 px-4 py-3"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <select
              value={newHeadIdx}
              onChange={(e) => setNewHeadIdx(e.target.value)}
              aria-label="Head entity"
              required
              className="min-w-0 rounded border border-rule bg-sheet px-2.5 py-1.5 text-[12.5px] text-ink focus:border-ink focus:outline-none"
            >
              <option value="">Head entity…</option>
              {activeEntities.map((ent, idx) => (
                <option key={`h-${idx}-${ent.start}-${ent.end}`} value={idx}>
                  {ent.text} ({formatEntityLabel(ent.label)})
                </option>
              ))}
            </select>

            <input
              type="text"
              list="agri-relation-suggestions"
              value={newRelLabel}
              onChange={(e) => setNewRelLabel(e.target.value)}
              placeholder="Relationship label…"
              aria-label="Relationship label"
              required
              className="min-w-0 rounded border border-rule bg-sheet px-2.5 py-1.5 text-[12.5px] text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none"
            />

            <select
              value={newTailIdx}
              onChange={(e) => setNewTailIdx(e.target.value)}
              aria-label="Tail entity"
              required
              className="min-w-0 rounded border border-rule bg-sheet px-2.5 py-1.5 text-[12.5px] text-ink focus:border-ink focus:outline-none"
            >
              <option value="">Tail entity…</option>
              {activeEntities.map((ent, idx) => (
                <option key={`t-${idx}-${ent.start}-${ent.end}`} value={idx}>
                  {ent.text} ({formatEntityLabel(ent.label)})
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="rounded border border-ink bg-ink px-3 py-1.5 text-[12.5px] font-medium text-paper transition hover:bg-ink/90"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded border border-rule bg-sheet p-1.5 text-ink-soft hover:text-ink"
                aria-label="Cancel adding relationship"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </form>
      )}

      <datalist id="agri-relation-suggestions">
        {relationSuggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {relationships.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="text-[13px] text-ink-soft">
            No relationships were extracted for this passage.
          </p>
          {activeEntities.length >= 2 && (
            <p className="mt-1 text-[12px] text-ink-faint">
              Use <span className="font-medium text-ink">Add relationship</span> above if two
              verified entities should be linked, or continue to the next passage.
            </p>
          )}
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

            return (
              <div
                key={rel._id || `rel-${idx}-${rel.head_entity}-${rel.relationship}-${rel.tail_entity}`}
                data-testid={`relationship-row-${idx}`}
                data-entity-sync={rel.entitySyncStatus || 'ok'}
                onMouseEnter={() => onHoverRelationship?.(rel)}
                onMouseLeave={() => onHoverRelationship?.(null)}
                className={`grid grid-cols-[3rem_1fr] border-b border-rule/60 transition last:border-0 ${
                  entityRejected
                    ? 'bg-hand/[0.04]'
                    : isRejected
                    ? 'bg-paper/45'
                    : 'hover:bg-paper/40'
                }`}
              >
                <div className="border-r border-rule py-3.5 pr-3 text-right font-mono text-[11.5px] tabular-nums text-ink-faint">
                  {idx + 1}
                </div>

                <div className="min-w-0 px-4 py-3">
                  {/* Triple row: Head --(relation)--> Tail */}
                  <div
                    className={`flex flex-wrap items-center gap-2 ${
                      entityRejected ? 'opacity-70' : ''
                    }`}
                  >
                    <EntityChip
                      text={rel.head_entity}
                      type={rel.head_entity_type}
                      originalType={rel.originalHeadEntityType}
                      struck={isRejected || entityRejected}
                    />

                    <span className="inline-flex items-center gap-1.5 text-ink-soft">
                      <span className="text-ink-faint">─</span>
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
                            className="w-44 rounded border border-ink bg-sheet px-2 py-0.5 font-mono text-[12px] text-ink focus:outline-none"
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
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11.5px] transition ${
                            isRejected
                              ? 'border-rule bg-paper text-ink-faint line-through'
                              : status === 'edited'
                              ? 'border-hand/40 bg-hand/10 text-hand'
                              : 'border-rule bg-paper text-ink hover:border-rule-strong'
                          }`}
                          title="Click to edit relationship label"
                        >
                          <span>{rel.relationship}</span>
                          <Pencil className="h-2.5 w-2.5 opacity-60" />
                        </button>
                      )}
                      <ArrowRight className="h-3.5 w-3.5 text-ink-faint" aria-hidden="true" />
                    </span>

                    <EntityChip
                      text={rel.tail_entity}
                      type={rel.tail_entity_type}
                      originalType={rel.originalTailEntityType}
                      struck={isRejected || entityRejected}
                    />

                    {status && (
                      <span
                        className={`ml-auto text-[11.5px] font-medium ${
                          isRejected || status === 'edited' ? 'text-hand' : 'text-ink-soft'
                        }`}
                      >
                        {REL_STATUS_LABEL[status]}
                      </span>
                    )}
                  </div>

                  {/* Entity-to-relation sync notice */}
                  {(entityRejected || entityRelabelled) && (
                    <p
                      className={`mt-1.5 text-[11.5px] ${
                        entityRejected ? 'font-medium text-hand' : 'text-ink-soft'
                      }`}
                    >
                      {entityRejected
                        ? rel.entitySyncNote || 'Entity rejected in Step 1'
                        : rel.entitySyncNote || 'Entity type updated from Step 1'}
                    </p>
                  )}

                  {status === 'edited' &&
                    rel.originalRelationship &&
                    rel.originalRelationship !== rel.relationship && (
                      <p className="mt-1 text-[11px] text-ink-faint">
                        Was:{' '}
                        <span className="font-mono line-through">{rel.originalRelationship}</span>
                      </p>
                    )}

                  {/* Row actions */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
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
                          ? 'Restore the rejected entity in Step 1 before confirming this relationship'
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
                    <button
                      type="button"
                      onClick={() => handleSwap(idx)}
                      disabled={entityRejected}
                      className="inline-flex items-center gap-1 rounded border border-rule bg-sheet px-2 py-0.5 text-[11.5px] text-ink-soft transition hover:border-rule-strong hover:text-ink disabled:opacity-40"
                      title="Swap head and tail direction"
                    >
                      <ArrowLeftRight className="h-3 w-3" />
                      <span>Swap</span>
                    </button>
                    {isAdded && (
                      <button
                        type="button"
                        onClick={() => handleRemoveAdded(idx)}
                        className="inline-flex items-center gap-1 rounded border border-rule bg-sheet px-2 py-0.5 text-[11.5px] text-hand transition hover:border-hand/50"
                        title="Remove this added relationship"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      <div className="border-t border-rule px-4 py-2.5">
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
            {relationships.length > 0 && (
              <button
                type="button"
                onClick={handleConfirmRemaining}
                disabled={isSaving}
                className="rounded-md border border-rule bg-sheet px-3 py-1.5 text-[12.5px] text-ink-soft transition hover:border-rule-strong hover:text-ink disabled:opacity-40"
                title="Confirm all unreviewed valid relationships (and reject any with rejected entities)"
              >
                Confirm remaining
              </button>
            )}
            <button
              type="button"
              onClick={() => onSaveRelationships({ advanceNext: false })}
              disabled={isSaving}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-[12.5px] font-medium transition disabled:opacity-50 ${
                isDirty
                  ? 'border border-ink bg-ink text-paper hover:bg-ink/90'
                  : 'border border-rule bg-sheet text-ink hover:border-rule-strong hover:bg-paper'
              }`}
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Save Relationships</span>
                </>
              )}
            </button>
            {hasNext && (
              <button
                type="button"
                onClick={() => onSaveRelationships({ advanceNext: true })}
                disabled={isSaving}
                className="inline-flex items-center gap-1 rounded-md border border-ink bg-ink px-3.5 py-1.5 text-[12.5px] font-medium text-paper transition hover:bg-ink/90 disabled:opacity-50"
              >
                <span>Save & Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
