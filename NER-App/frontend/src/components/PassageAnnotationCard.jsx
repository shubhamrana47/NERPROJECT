import React, { useState, useMemo } from 'react';
import { Check, ChevronLeft, ChevronRight, Loader2, RotateCw } from 'lucide-react';
import LabelStudioAnnotator from './LabelStudioAnnotator.jsx';
import RelationshipVerificationPanel from './RelationshipVerificationPanel.jsx';
import { useAnnotation } from '../context/AnnotationContext.jsx';

const VIEWS = [
  { id: 'baseline', name: 'Model output' },
  { id: 'interactive', name: 'Annotate' },
  { id: 'both', name: 'Both' },
];

/** Crop and stage, as the source file records them for this passage. */
function SubjectChips({ crops = [], stages = [] }) {
  if (crops.length === 0 && stages.length === 0) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {crops.map((crop) => (
        <span
          key={`crop-${crop}`}
          className="rounded border border-rule bg-sheet px-1.5 py-px text-[11.5px] text-ink"
          title="Crop"
        >
          {crop}
        </span>
      ))}
      {stages.map((stage) => (
        <span
          key={`stage-${stage}`}
          className="rounded border border-rule bg-paper px-1.5 py-px text-[11.5px] text-ink-soft"
          title="Growth stage"
        >
          {stage}
        </span>
      ))}
    </span>
  );
}

/** One passage of the proof: a numbered gutter down the side, sentence by sentence. */
function PassageSheet({ label, meta, metadataRow, sentences, renderSentence, footer, tone = 'rule' }) {
  return (
    <div
      className={`overflow-hidden rounded-md border bg-sheet ${
        tone === 'hand' ? 'border-hand/40' : 'border-rule'
      }`}
    >
      <div className="flex items-baseline justify-between gap-3 border-b border-rule px-4 py-2.5">
        <span className="text-[13.5px] font-semibold text-ink">{label}</span>
        <span className="font-mono text-[12px] tabular-nums text-ink-faint">{meta}</span>
      </div>

      <div>
        {metadataRow}
        {sentences.map((sentence, i) => (
          <div
            key={`${sentence.start}-${sentence.end}`}
            className="grid grid-cols-[3rem_1fr] border-b border-rule/60 last:border-0"
          >
            <div className="border-r border-rule py-4 pr-3 text-right font-mono text-[11.5px] tabular-nums text-ink-faint">
              {i + 1}
            </div>
            <div className="min-w-0 px-5 py-3">{renderSentence(sentence, i)}</div>
          </div>
        ))}
      </div>

      {footer}
    </div>
  );
}

export default function PassageAnnotationCard({
  doc = null,
  passage,
  nerStatus,
  isValidation = false,
  onNothingToValidate,
  sentences,
  entities,
  passageNumber,
  totalPassages,
  isDirty,
  isSaving = false,
  message,
  error = '',
  onApproveAndSaveAll,
  onApprove,
  onSave,
  onDiscard,
  onReset,
  onNext,
  onPrev,
  hasPrev,
  hasNext,
  onRetryPredict,
  onDeleteEntity,
  onFocusEntity,
  focusedSpan = null,
  workflowStep = 'entities',
  onChangeWorkflowStep = null,
  relationships = [],
  onChangeRelationships = null,
  onSaveRelationships = null,
  isRelDirty = false,
  isRelSaving = false,
  relMessage = '',
  relError = '',
}) {
  const annotation = useAnnotation();
  const handleApproveSave = onApproveAndSaveAll || onSave || onApprove;
  const [activeTab, setActiveTab] = useState('interactive');
  const [hoveredRel, setHoveredRel] = useState(null);

  const showStepSwitcher = Boolean(
    onChangeWorkflowStep && (relationships.length > 0 || isValidation)
  );
  const relDecidedCount = useMemo(
    () =>
      (relationships || []).filter(
        (r) => r.validationStatus && r.validationStatus !== 'unreviewed'
      ).length,
    [relationships]
  );
  const relFlaggedCount = useMemo(
    () =>
      (relationships || []).filter((r) => r.entitySyncStatus === 'entity_rejected').length,
    [relationships]
  );

  // Highlight head/tail entities when hovering a relationship in Step 2
  const step2HighlightSpan = useMemo(() => {
    if (!hoveredRel) return null;
    if (Number.isFinite(Number(hoveredRel.head_start)) && Number.isFinite(Number(hoveredRel.head_end))) {
      return { start: Number(hoveredRel.head_start), end: Number(hoveredRel.head_end) };
    }
    return null;
  }, [hoveredRel]);

  const step2DisplayEntities = useMemo(() => {
    const active = (entities || []).filter(
      (e) => e && e.field !== 'metadata' && e.status !== 'deleted' && e.validationStatus !== 'rejected'
    );
    if (!hoveredRel) return active;
    const norm = (s) => String(s || '').trim().toLowerCase();
    const hText = norm(hoveredRel.head_entity);
    const tText = norm(hoveredRel.tail_entity);
    return active.filter((e) => {
      const matchHead =
        Number.isFinite(Number(hoveredRel.head_start)) && Number.isFinite(Number(hoveredRel.head_end))
          ? Number(e.start) === Number(hoveredRel.head_start) && Number(e.end) === Number(hoveredRel.head_end)
          : norm(e.text) === hText;
      const matchTail =
        Number.isFinite(Number(hoveredRel.tail_start)) && Number.isFinite(Number(hoveredRel.tail_end))
          ? Number(e.start) === Number(hoveredRel.tail_start) && Number(e.end) === Number(hoveredRel.tail_end)
          : norm(e.text) === tText;
      return matchHead || matchTail;
    });
  }, [entities, hoveredRel]);

  const modelSpans = (passage.originalEntities || []).length;
  const yourSpans = entities.filter(
    (e) => Boolean(e.isManual) || e.source === 'human' || e.status === 'edited' || String(e._id || '').startsWith('temp_')
  ).length;

  const decided = entities.filter(
    (e) => e.validationStatus && e.validationStatus !== 'unreviewed'
  ).length;
  const addedSpans = entities.filter((e) => e.validationStatus === 'added').length;

  const selectedSpan = annotation?.selectedSpan;

  const metadataText = (
    passage.section ||
    (() => {
      const crops = Array.isArray(passage.crops) ? passage.crops.filter(Boolean) : [];
      const stages = Array.isArray(passage.stages) ? passage.stages.filter(Boolean) : [];
      if (!crops.length && !stages.length) return '';
      const cropStr = crops.join(' / ');
      const stageStr = stages.join(' / ');
      return cropStr && stageStr ? `${cropStr} (${stageStr})` : cropStr || stageStr;
    })()
  ).trim();

  const metadataSpanCount = entities.filter(
    (e) => e.field === 'metadata' && e.status !== 'deleted' && e.validationStatus !== 'rejected'
  ).length;

  const hasMetadataInfo = Boolean(
    metadataText || passage.passageTag || (passage.crops?.length > 0) || (passage.stages?.length > 0)
  );

  const renderMetadataRow = ({ readOnly = false } = {}) => {
    if (!hasMetadataInfo) return null;
    return (
      <div
        data-testid={readOnly ? 'passage-metadata-row-baseline' : 'passage-metadata-row'}
        className="grid grid-cols-[3rem_1fr] border-b border-rule bg-paper/55"
      >
        <div
          className="border-r border-rule py-3.5 pr-2.5 text-right font-mono text-[10.5px] font-medium text-ink-soft"
          title="Advisory metadata header (select words to tag)"
        >
          Meta
        </div>
        <div className="min-w-0 px-5 py-3">
          {(passage.passageTag || passage.crops?.length > 0 || passage.stages?.length > 0) && (
            <div className="mb-1.5 flex select-none flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {passage.passageTag && (
                  <span className="font-mono text-[12px] text-ink-soft">{passage.passageTag}</span>
                )}
                <SubjectChips crops={passage.crops} stages={passage.stages} />
              </div>
              {!readOnly && metadataText && (
                <span className="font-mono text-[11px] tabular-nums text-ink-faint">
                  {metadataSpanCount > 0 ? `${metadataSpanCount} tagged` : 'Select to tag'}
                </span>
              )}
            </div>
          )}
          {metadataText && (
            <LabelStudioAnnotator
              sentenceText={metadataText}
              sentenceStart={0}
              sentenceEnd={metadataText.length}
              field="metadata"
              entities={readOnly ? [] : entities}
              onAddEntity={() => {}}
              onUpdateEntity={() => {}}
              onDeleteEntity={readOnly ? () => {} : onDeleteEntity}
              onFocusEntity={readOnly ? undefined : onFocusEntity}
              focusedSpan={readOnly ? null : focusedSpan}
              readOnly={readOnly}
            />
          )}
        </div>
      </div>
    );
  };

  const renderInteractive = (sentence) => (
    <LabelStudioAnnotator
      sentenceText={sentence.text}
      sentenceStart={sentence.start}
      sentenceEnd={sentence.end}
      entities={entities}
      onAddEntity={() => {}}
      onUpdateEntity={() => {}}
      onDeleteEntity={onDeleteEntity}
      onFocusEntity={onFocusEntity}
      focusedSpan={focusedSpan}
    />
  );

  const renderBaseline = (sentence) => (
    <LabelStudioAnnotator
      key="baseline"
      sentenceText={sentence.text}
      sentenceStart={sentence.start}
      sentenceEnd={sentence.end}
      entities={passage.originalEntities || []}
      onAddEntity={() => {}}
      onUpdateEntity={() => {}}
      onDeleteEntity={() => {}}
      readOnly
    />
  );

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
        <div className="min-w-0">
          <h1 className="font-serif text-[22px] leading-none tracking-tight text-ink">
            {hasMetadataInfo ? `Passage ${passageNumber}` : (passage.section || `Passage ${passageNumber}`)}
          </h1>
          <p className="mt-1.5 text-[12px] text-ink-faint">
            {sentences.length} {sentences.length === 1 ? 'sentence' : 'sentences'}
            {passage.page ? ` · page ${passage.page}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {showStepSwitcher && (
            <div
              role="tablist"
              aria-label="Passage verification steps"
              className="inline-flex overflow-hidden rounded-md border border-rule bg-sheet"
            >
              <button
                type="button"
                role="tab"
                aria-selected={workflowStep === 'entities'}
                data-testid="step-1-entities-pill"
                onClick={() => onChangeWorkflowStep('entities')}
                className={`border-r border-rule px-2.5 py-1.5 text-[12px] font-medium transition ${
                  workflowStep === 'entities'
                    ? 'bg-ink text-paper'
                    : 'text-ink-soft hover:bg-paper hover:text-ink'
                }`}
              >
                1. Entities
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workflowStep === 'relationships'}
                data-testid="step-2-relationships-pill"
                onClick={() => onChangeWorkflowStep('relationships')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium transition ${
                  workflowStep === 'relationships'
                    ? 'bg-ink text-paper'
                    : 'text-ink-soft hover:bg-paper hover:text-ink'
                }`}
              >
                <span>2. Relationships</span>
                <span
                  className={`rounded px-1 py-px font-mono text-[10.5px] tabular-nums ${
                    workflowStep === 'relationships'
                      ? 'bg-paper/20 text-paper'
                      : 'bg-paper text-ink-soft'
                  }`}
                >
                  {relationships.length > 0
                    ? `${relDecidedCount}/${relationships.length}`
                    : '0'}
                </span>
                {relFlaggedCount > 0 && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-hand"
                    title={`${relFlaggedCount} relationship(s) affected by rejected entities`}
                  />
                )}
              </button>
            </div>
          )}

          {workflowStep === 'entities' && (
            <div className="inline-flex overflow-hidden rounded-md border border-rule bg-sheet">
              {VIEWS.map((view) => (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => setActiveTab(view.id)}
                  className={`border-r border-rule px-2.5 py-1.5 text-[12.5px] transition last:border-0 ${
                    activeTab === view.id
                      ? 'bg-ink text-paper'
                      : 'text-ink-soft hover:bg-paper hover:text-ink'
                  }`}
                >
                  {view.name}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex items-center overflow-hidden rounded-md border border-rule bg-sheet">
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev || isSaving}
              className="px-2.5 py-1.5 text-ink-soft transition hover:bg-paper hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed"
              title={isDirty ? "Previous page (unsaved changes will prompt save)" : "Previous page (‹)"}
            >
              ‹
            </button>
            <span className="border-x border-rule px-2.5 py-1.5 font-mono text-[12px] tabular-nums text-ink">
              {passageNumber} / {totalPassages}
            </span>
            <button
              type="button"
              onClick={onNext}
              disabled={!hasNext || isSaving}
              className="px-2.5 py-1.5 text-ink-soft transition hover:bg-paper hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed"
              title={isDirty ? "Next page (unsaved changes will prompt save)" : "Next page (›)"}
            >
              ›
            </button>
          </div>
        </div>
      </div>

      {(isDirty || isSaving || message || nerStatus === 'pending' || nerStatus === 'error') && (
        <p className="flex flex-wrap items-center gap-2 text-[12.5px]">
          {isSaving ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-ink-soft" />
              <span className="text-ink-soft">Saving to database...</span>
            </>
          ) : nerStatus === 'pending' ? (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-ink-faint" />
              <span className="text-ink-soft">
                The model is reading this passage. You can start marking it up now.
              </span>
            </>
          ) : nerStatus === 'error' ? (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-hand" />
              <span className="text-ink-soft">The model service could not be reached.</span>
              <button
                type="button"
                onClick={onRetryPredict}
                className="inline-flex items-center gap-1 rounded border border-rule bg-sheet px-2 py-0.5 text-[12px] text-ink transition hover:border-rule-strong"
              >
                <RotateCw className="h-3 w-3" />
                Try again
              </button>
            </>
          ) : isDirty ? (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-hand" />
              <span className="text-ink-soft">
                Unsaved changes. Please save or discard them before continuing.
              </span>
            </>
          ) : (
            <>
              <Check className="h-3.5 w-3.5 text-ink-soft" />
              <span className="text-ink-soft">{message}</span>
            </>
          )}
        </p>
      )}

      {workflowStep === 'relationships' ? (
        <div className="space-y-3.5">
          <RelationshipVerificationPanel
            relationships={relationships}
            entities={entities}
            onChangeRelationships={onChangeRelationships}
            onSaveRelationships={onSaveRelationships}
            onBackToEntities={() => onChangeWorkflowStep?.('entities')}
            onHoverRelationship={setHoveredRel}
            isSaving={isRelSaving}
            isDirty={isRelDirty}
            hasNext={hasNext}
            message={relMessage}
            error={relError}
          />

          <div className="overflow-hidden rounded-md border border-rule bg-sheet">
            <div className="flex items-baseline justify-between gap-3 border-b border-rule px-4 py-2">
              <span className="text-[12.5px] font-semibold text-ink">Passage reference</span>
              <span className="font-mono text-[11.5px] text-ink-faint">
                {hoveredRel
                  ? `Highlighting: ${hoveredRel.head_entity} → ${hoveredRel.tail_entity}`
                  : 'Hover any relationship above to highlight its entities'}
              </span>
            </div>
            <div className="scroll-slim max-h-64 overflow-y-auto">
              {sentences.map((sentence, i) => (
                <div
                  key={`${sentence.start}-${sentence.end}`}
                  className="grid grid-cols-[3rem_1fr] border-b border-rule/60 last:border-0"
                >
                  <div className="border-r border-rule py-3 pr-3 text-right font-mono text-[11px] tabular-nums text-ink-faint">
                    {i + 1}
                  </div>
                  <div className="min-w-0 px-4 py-2.5">
                    <LabelStudioAnnotator
                      sentenceText={sentence.text}
                      sentenceStart={sentence.start}
                      sentenceEnd={sentence.end}
                      entities={step2DisplayEntities}
                      onAddEntity={() => {}}
                      onUpdateEntity={() => {}}
                      onDeleteEntity={() => {}}
                      focusedSpan={step2HighlightSpan}
                      readOnly
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          {(activeTab === 'baseline' || activeTab === 'both') && (
            <PassageSheet
              label={isValidation ? 'What the pipeline tagged' : 'What the model proposed'}
              meta={`${modelSpans} ${modelSpans === 1 ? 'span' : 'spans'}`}
              metadataRow={renderMetadataRow({ readOnly: true })}
              sentences={sentences}
              renderSentence={renderBaseline}
              footer={
                <p className="border-t border-rule px-4 py-2 text-[11.5px] text-ink-faint">
                  Untouched by your edits — use it to compare.
                </p>
              }
            />
          )}

          {(activeTab === 'interactive' || activeTab === 'both') && (
            <PassageSheet
              label={isValidation ? 'Checking these' : 'Your reading'}
              meta={
                isValidation
                  ? `${entities.length} ${entities.length === 1 ? 'entity' : 'entities'}${
                      decided > 0 ? `, ${decided} decided` : ''
                    }${addedSpans > 0 ? `, ${addedSpans} added` : ''}`
                  : `${entities.length} ${entities.length === 1 ? 'span' : 'spans'}${
                      yourSpans > 0 ? `, ${yourSpans} yours` : ''
                    }`
              }
              metadataRow={renderMetadataRow({ readOnly: false })}
              sentences={sentences}
              renderSentence={renderInteractive}
              tone={selectedSpan ? 'hand' : 'rule'}
              footer={
                <div className="border-t border-rule px-4 py-2.5">
                  {error && (
                    <p
                      role="alert"
                      className="mb-2 rounded border border-hand/30 bg-hand/5 px-3 py-1.5 text-[12px] text-hand"
                    >
                      {error}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-[11.5px] text-ink-soft">
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-0 w-4 border-b-2 border-solid border-machine" />
                      {isValidation ? 'from the pipeline' : 'model'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-0 w-4 border-b-2 border-dashed border-hand" />
                      {isValidation ? 'you changed or added it' : 'yours'}
                    </span>
                    {isValidation && (
                      <span className="flex items-center gap-1.5">
                        <span className="inline-block h-0 w-4 border-b-2 border-dotted border-rule-strong" />
                        <span className="line-through">rejected</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onReset}
                      disabled={isSaving}
                      className="rounded-md px-2.5 py-2 text-[13px] text-ink-faint transition hover:text-hand disabled:opacity-40"
                      title={
                        isValidation
                          ? 'Undo every decision in this passage'
                          : "Put this passage back to the model's own reading"
                      }
                    >
                      {isValidation ? 'Undo decisions' : 'Reset passage'}
                    </button>
                    {isDirty && onDiscard && (
                      <button
                        type="button"
                        onClick={onDiscard}
                        disabled={isSaving}
                        className="rounded-md border border-rule bg-sheet px-3 py-2 text-[13px] text-ink-soft transition hover:border-rule-strong hover:text-hand disabled:opacity-40"
                        title="Discard unsaved changes made to this passage"
                      >
                        Discard changes
                      </button>
                    )}
                    {hasPrev && (
                      <button
                        type="button"
                        onClick={onPrev}
                        disabled={isSaving}
                        className="flex items-center gap-1 rounded-md border border-rule bg-sheet px-3 py-2 text-[13px] font-medium text-ink-soft transition hover:border-rule-strong hover:bg-paper hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed"
                        title={isDirty ? "Previous page (unsaved changes will prompt save)" : "Previous page (‹)"}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span>Prev</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleApproveSave}
                      disabled={isSaving}
                      className={`flex items-center gap-1.5 rounded-md px-3.5 py-2 text-[13px] font-medium transition disabled:opacity-50 ${
                        isDirty
                          ? 'border border-ink bg-ink text-paper hover:bg-ink/90 shadow-sm'
                          : 'border border-rule bg-sheet text-ink hover:border-rule-strong hover:bg-paper'
                      }`}
                      title={
                        isDirty
                          ? "Approve all annotations and save to database (Ctrl+S / A)"
                          : "All annotations approved & saved to database (Ctrl+S / A)"
                      }
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-current" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5 text-current" />
                          <span>Approve & Save All</span>
                          <span
                            className={`ml-1 rounded px-1.5 py-px font-mono text-[10.5px] ${
                              isDirty
                                ? 'bg-paper/20 text-paper'
                                : 'bg-paper text-ink-soft border border-rule'
                            }`}
                          >
                            A
                          </span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onNext}
                      disabled={!hasNext || isSaving}
                      className="flex items-center gap-1.5 rounded-md border border-rule bg-sheet px-3.5 py-2 text-[13px] font-medium text-ink transition hover:border-rule-strong hover:bg-paper disabled:opacity-40 disabled:cursor-not-allowed"
                      title={hasNext ? (isDirty ? "Next page (unsaved changes will prompt save)" : "Next page (›)") : "You are on the last page"}
                    >
                      <span>Next</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                  </div>
                </div>
              }
            />
          )}
        </>
      )}
    </div>
  );
}
