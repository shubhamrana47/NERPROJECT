import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ChevronDown, Search, SlidersHorizontal, Tags, X } from 'lucide-react';
import { useAnnotation } from '../context/AnnotationContext.jsx';
import { LabelPicker } from './SpanListPanel.jsx';
import {
  ENTITY_TYPES,
  ENTITY_GROUPS,
  ENTITY_SHORTCUTS,
  ENTITY_DESCRIPTIONS,
  getEntityColorStyle,
  formatEntityLabel,
  formatSubtypeLabel,
  getTopWordsBySubtype,
} from '../utils/textUtils.jsx';
import {
  getEntitySubtypes,
  getEntityLeafSubtypes,
  getEntitySubtypeCount,
  SUBSUMED_ENTITY_TYPES,
} from '../utils/entitySubtypes.js';
import {
  getAllowedAttributes,
  getAttributeDefinition,
  getAttributeOptions,
  isValidAttributeValue,
  parseAttributeValue,
  parseFlagTextValue,
  formatFlagTextValue,
  formatAttributeLabel,
  formatAttributeOption,
  cleanAttributes,
  filterAttributesForEntity,
} from '../utils/entityAttributes.js';

/**
 * Entity card component:
 * - Entities without Level-1 subcategories render as a single click-to-label card.
 * - Parent entities with Level-1 subcategories render with a split dropdown
 *   trigger on the right that opens the subcategory list.
 */
function EntityCard({
  type,
  count,
  shortcut,
  armed,
  isCurrent = false,
  subtypes,
  subtypeCount,
  isOpen,
  onPick,
  onHover,
  onToggleDropdown,
}) {
  const { bg, border, text } = getEntityColorStyle(type);
  const formatted = formatEntityLabel(type);
  const desc = ENTITY_DESCRIPTIONS[type] || '';
  const hasSubtypes = subtypes.length > 0;
  const leafCount = subtypeCount ?? subtypes.length;

  if (!hasSubtypes) {
    return (
      <button
        type="button"
        data-entity-card={type}
        data-entity-current={isCurrent ? 'true' : undefined}
        aria-pressed={isCurrent || undefined}
        onClick={() => onPick(type)}
        onMouseEnter={(e) =>
          onHover?.({
            type,
            label: formatted,
            desc,
            rect: e.currentTarget.getBoundingClientRect(),
          })
        }
        onMouseLeave={() => onHover?.(null)}
        style={isCurrent ? { backgroundColor: bg, borderColor: border } : undefined}
        className={`group relative flex flex-col justify-between rounded-md text-left transition-all duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 ${
          isCurrent
            ? 'z-10 scale-[1.03] border-2 px-[11px] py-[5px] shadow-sm'
            : armed
              ? 'border border-slate-300 bg-white px-3 py-1.5 hover:border-slate-900 hover:shadow-xs'
              : 'border border-slate-200 bg-white px-3 py-1.5 hover:border-slate-400 hover:bg-slate-50/80 shadow-2xs'
        }`}
        aria-label={desc ? `${formatted}: ${desc}` : formatted}
      >
        <div className="flex items-center justify-between gap-1 w-full">
          <span
            className="h-[3px] w-3.5 shrink-0 rounded-full"
            style={{ backgroundColor: border }}
            aria-hidden="true"
          />
          {shortcut && (
            <span
              className={`rounded border px-1 py-px font-mono text-[10px] leading-tight font-medium ${
                isCurrent
                  ? 'border-black/15 bg-white/80 text-slate-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {shortcut}
            </span>
          )}
        </div>

        <div className="mt-1 flex items-baseline justify-between gap-2 w-full leading-snug">
          <span
            className={`truncate text-[12px] ${
              isCurrent ? 'font-semibold' : 'font-medium text-slate-800 group-hover:text-black'
            }`}
            style={isCurrent ? { color: text } : undefined}
          >
            {formatted}
          </span>
          {count > 0 && (
            <span
              className={`shrink-0 font-mono text-[10.5px] tabular-nums ${
                isCurrent ? 'font-medium opacity-85' : 'text-slate-500'
              }`}
              style={isCurrent ? { color: text } : undefined}
            >
              {count.toLocaleString()}
            </span>
          )}
        </div>
      </button>
    );
  }

  return (
    <div
      data-entity-card-wrap={type}
      style={isCurrent ? { backgroundColor: bg, borderColor: border } : undefined}
      className={`group relative flex items-stretch overflow-hidden rounded-md transition-all duration-150 ease-out ${
        isCurrent
          ? 'z-10 scale-[1.03] border-2 shadow-sm'
          : isOpen
            ? 'border border-ink bg-paper/80 shadow-xs'
            : armed
              ? 'border border-slate-300 bg-white hover:border-slate-900 hover:shadow-xs'
              : 'border border-slate-200 bg-white hover:border-slate-400 shadow-2xs'
      }`}
    >
      <button
        type="button"
        data-entity-card={type}
        data-entity-current={isCurrent ? 'true' : undefined}
        aria-pressed={isCurrent || undefined}
        onClick={() => onPick(type)}
        onMouseEnter={(e) =>
          onHover?.({
            type,
            label: formatted,
            desc,
            rect: e.currentTarget.getBoundingClientRect(),
          })
        }
        onMouseLeave={() => onHover?.(null)}
        className={`flex min-w-0 flex-1 flex-col justify-between text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-900 ${
          isCurrent
            ? 'px-[11px] py-[5px] hover:bg-black/[0.03]'
            : 'px-3 py-1.5 hover:bg-slate-50/80'
        }`}
        aria-label={desc ? `${formatted}: ${desc}` : formatted}
      >
        <div className="flex items-center justify-between gap-1 w-full">
          <span
            className="h-[3px] w-3.5 shrink-0 rounded-full"
            style={{ backgroundColor: border }}
            aria-hidden="true"
          />
          {shortcut && (
            <span
              className={`rounded border px-1 py-px font-mono text-[10px] leading-tight font-medium ${
                isCurrent
                  ? 'border-black/15 bg-white/80 text-slate-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {shortcut}
            </span>
          )}
        </div>

        <div className="mt-1 flex items-baseline justify-between gap-2 w-full leading-snug">
          <span
            className={`truncate text-[12px] ${
              isCurrent ? 'font-semibold' : 'font-medium text-slate-800 group-hover:text-black'
            }`}
            style={isCurrent ? { color: text } : undefined}
          >
            {formatted}
          </span>
          {count > 0 && (
            <span
              className={`shrink-0 font-mono text-[10.5px] tabular-nums ${
                isCurrent ? 'font-medium opacity-85' : 'text-slate-500'
              }`}
              style={isCurrent ? { color: text } : undefined}
            >
              {count.toLocaleString()}
            </span>
          )}
        </div>
      </button>

      <button
        type="button"
        data-subtype-toggle={type}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Show subcategories for ${formatted} (${leafCount})`}
        onClick={(e) => {
          e.stopPropagation();
          const cardRect = e.currentTarget.parentElement.getBoundingClientRect();
          onToggleDropdown(type, cardRect);
        }}
        style={
          isCurrent && !isOpen
            ? { borderColor: `${border}55`, color: text }
            : undefined
        }
        className={`flex shrink-0 items-center justify-center border-l px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-900 ${
          isOpen
            ? 'border-slate-300 bg-slate-900 text-white'
            : isCurrent
              ? 'bg-white/45 hover:bg-white/75'
              : 'border-slate-200 bg-slate-50/70 text-slate-500 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        <ChevronDown
          className={`h-3 w-3 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
    </div>
  );
}

/**
 * Single optional attribute control rendered inside the Attributes tab.
 * - Enum attributes render as fixed-option dropdowns scoped to the active
 *   entity/subtype when applicable.
 * - number (min, max), numeric_or_ratio (value), and numeric_percent
 *   (concentration) render as validated text inputs with inline accessible
 *   hints on invalid blur.
 * - flag_text (substitution_rule) renders a full-width flag dropdown plus a
 *   conditional free-text detail input when "has_substitution_rule" is active.
 * Hovering or focusing the attribute name displays its description (Meaning)
 * from AgNER_Entity_Attribute_Relation_Separation_Guide.docx.
 */
function AttributeField({
  attrKey,
  def,
  entityType,
  subtype,
  value,
  onChange,
  onHoverLabel,
  isTooltipVisible = false,
}) {
  const label = formatAttributeLabel(attrKey);
  const id = `attr-field-${attrKey}`;
  const isTextValidated =
    def?.kind === 'number' ||
    def?.kind === 'numeric_or_ratio' ||
    def?.kind === 'numeric_percent';
  const isFlagText = def?.kind === 'flag_text';

  const presetValues = useMemo(
    () => (def?.kind === 'enum' ? getAttributeOptions(attrKey, entityType, subtype) : []),
    [def?.kind, attrKey, entityType, subtype]
  );
  const hasValidValue = isValidAttributeValue(attrKey, value, entityType, subtype);
  const selectedValue = hasValidValue ? String(value) : '';
  const parsedFlagText = useMemo(
    () => (isFlagText ? parseFlagTextValue(selectedValue) : { flag: '', detail: '' }),
    [isFlagText, selectedValue]
  );

  const [draft, setDraft] = useState(selectedValue);
  const [detailDraft, setDetailDraft] = useState(parsedFlagText.detail);
  const [invalidHint, setInvalidHint] = useState('');

  useEffect(() => {
    setDraft(selectedValue);
    setInvalidHint('');
  }, [selectedValue, attrKey, entityType, subtype]);

  useEffect(() => {
    if (isFlagText) {
      setDetailDraft(parsedFlagText.detail);
    }
  }, [isFlagText, parsedFlagText.detail, attrKey]);

  const controlClass =
    'w-full min-w-0 rounded-md border border-rule bg-sheet px-2 py-1.5 text-[12px] text-ink placeholder:text-ink-faint transition-colors focus:border-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink';

  const showTooltip = (el) => {
    if (!onHoverLabel || !def?.description) return;
    onHoverLabel({
      attrKey,
      description: def.description,
      rect: el?.getBoundingClientRect ? el.getBoundingClientRect() : null,
    });
  };

  const hideTooltip = () => {
    onHoverLabel?.(null);
  };

  const handleTextValidatedChange = (e) => {
    const next = e.target.value;
    setDraft(next);
    const trimmed = next.trim();
    if (!trimmed) {
      setInvalidHint('');
      onChange(attrKey, undefined);
      return;
    }
    if (isValidAttributeValue(attrKey, trimmed, entityType, subtype)) {
      setInvalidHint('');
      onChange(attrKey, parseAttributeValue(attrKey, trimmed, entityType, subtype));
    }
  };

  const handleTextValidatedBlur = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      setInvalidHint('');
      return;
    }
    if (!isValidAttributeValue(attrKey, trimmed, entityType, subtype)) {
      setInvalidHint(
        def?.kind === 'numeric_percent'
          ? 'Enter a number or percentage (e.g. 18.5, 480, or 39%).'
          : def?.kind === 'numeric_or_ratio'
            ? 'Enter a number (e.g. 55, 1.5) or ratio (e.g. 13:0:45).'
            : 'Enter a valid number (e.g. 10, 25.5, or -4).'
      );
    } else {
      setInvalidHint('');
    }
  };

  return (
    <div className={`min-w-0 space-y-1 ${isFlagText ? 'col-span-2' : ''}`}>
      <div className="flex items-center justify-between gap-1.5">
        <label
          htmlFor={id}
          data-attr-label={attrKey}
          tabIndex={0}
          aria-describedby={isTooltipVisible ? 'attribute-description-tooltip' : undefined}
          onMouseEnter={(e) => showTooltip(e.currentTarget)}
          onMouseLeave={hideTooltip}
          onFocus={(e) => showTooltip(e.currentTarget)}
          onBlur={hideTooltip}
          className="inline-block max-w-full cursor-default truncate border-b border-dotted border-ink-faint/80 pb-px text-[12px] font-medium text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {label}
        </label>
        {(hasValidValue || (isTextValidated && draft !== '')) && (
          <button
            type="button"
            onClick={() => {
              setDraft('');
              setDetailDraft('');
              setInvalidHint('');
              onChange(attrKey, undefined);
            }}
            className="shrink-0 text-[11px] text-ink-faint transition hover:text-hand"
          >
            Clear
          </button>
        )}
      </div>

      {isTextValidated ? (
        <>
          <input
            id={id}
            type="text"
            inputMode={
              def.kind === 'number' || def.kind === 'numeric_percent' ? 'decimal' : 'text'
            }
            data-attr-input={attrKey}
            data-attr-kind={def.kind}
            value={draft}
            placeholder={def.placeholder || 'Optional'}
            aria-invalid={invalidHint ? 'true' : undefined}
            onChange={handleTextValidatedChange}
            onBlur={handleTextValidatedBlur}
            className={`${controlClass} font-mono tabular-nums ${
              invalidHint ? 'border-hand focus:border-hand' : ''
            }`}
          />
          {invalidHint && (
            <p role="alert" className="text-[10.5px] leading-snug text-hand">
              {invalidHint}
            </p>
          )}
        </>
      ) : isFlagText ? (
        <div className="space-y-1.5">
          <select
            id={id}
            data-attr-input={attrKey}
            data-attr-kind="flag_text"
            value={parsedFlagText.flag}
            onChange={(e) => {
              const nextFlag = e.target.value;
              if (!nextFlag) {
                setDetailDraft('');
                onChange(attrKey, undefined);
              } else if (nextFlag === 'none') {
                setDetailDraft('');
                onChange(attrKey, 'none');
              } else {
                onChange(attrKey, formatFlagTextValue(nextFlag, detailDraft));
              }
            }}
            className={controlClass}
          >
            <option value="">None (optional)</option>
            {(def.flagOptions || ['none', 'has_substitution_rule']).map((opt) => (
              <option key={opt} value={opt}>
                {formatAttributeOption(opt)}
              </option>
            ))}
          </select>
          {parsedFlagText.flag === 'has_substitution_rule' && (
            <input
              type="text"
              data-attr-detail={attrKey}
              aria-label={`${label} details`}
              value={detailDraft}
              placeholder={def.placeholder || 'Describe substitute nutrient and compensating dose'}
              onChange={(e) => {
                const nextDetail = e.target.value;
                setDetailDraft(nextDetail);
                onChange(attrKey, formatFlagTextValue('has_substitution_rule', nextDetail));
              }}
              className={controlClass}
            />
          )}
        </div>
      ) : (
        <select
          id={id}
          data-attr-input={attrKey}
          data-attr-kind="enum"
          value={selectedValue}
          onChange={(e) => {
            const next = e.target.value;
            if (!next) {
              onChange(attrKey, undefined);
            } else if (isValidAttributeValue(attrKey, next, entityType, subtype)) {
              onChange(attrKey, next);
            }
          }}
          className={controlClass}
        >
          <option value="">None (optional)</option>
          {presetValues.map((opt) => (
            <option key={opt} value={opt}>
              {formatAttributeOption(opt)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export default function EntityPaletteSidebar({
  modelSpans = 0,
  manualSpans = 0,
  meanConfidence = null,
  entityCounts = {},
  topWordsByLabel = {},
  isValidation = false,
  focusedSpan = null,
  onClearFocus = null,
  doc = null,
  workingEntities = [],
}) {
  const annotation = useAnnotation();
  const [search, setSearch] = useState('');
  const [justTagged, setJustTagged] = useState('');
  const [notice, setNotice] = useState('');
  const [hoveredEntity, setHoveredEntity] = useState(null);
  const [hoveredSubtype, setHoveredSubtype] = useState(null);
  const [hoveredAttribute, setHoveredAttribute] = useState(null);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [openSubtypeGroup, setOpenSubtypeGroup] = useState(null);
  const [activeTab, setActiveTab] = useState('labels');
  const [activeGroupId, setActiveGroupId] = useState('all');
  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set());
  const [typePickerOpen, setTypePickerOpen] = useState(false);
  const [typePickerRect, setTypePickerRect] = useState(null);
  const searchInputRef = useRef(null);
  const dropdownRef = useRef(null);
  const typePickerTriggerRef = useRef(null);

  const topWordsBySubtype = useMemo(
    () => getTopWordsBySubtype(doc?.segments, 5),
    [doc?.segments]
  );

  const selectedSpan = annotation?.selectedSpan;
  const activeEditingEntity = annotation?.activeEditingEntity;
  const applyLabel = annotation?.applyLabel;
  const updateEntity = annotation?.updateEntity;
  const clearSelection = annotation?.clearSelection;
  const setActiveEditingEntity = annotation?.setActiveEditingEntity;

  // Resolve the currently focused/tagged entity from live workingEntities so attribute
  // changes reflect immediately even after saves or relabels.
  const targetEntity = useMemo(() => {
    const candidate = activeEditingEntity || focusedSpan;
    if (!candidate) return null;
    const live = (Array.isArray(workingEntities) ? workingEntities : []).find((e) => {
      if (e.status === 'deleted') return false;
      if (candidate._id && e._id && String(e._id) === String(candidate._id)) return true;
      return (
        (e.field === 'metadata') === (candidate.field === 'metadata') &&
        Number(e.start) === Number(candidate.start) &&
        Number(e.end) === Number(candidate.end)
      );
    });
    return live || (candidate.status !== 'deleted' ? candidate : null);
  }, [activeEditingEntity, focusedSpan, workingEntities]);

  const hasTargetEntity = Boolean(targetEntity && targetEntity.label);

  // Switch back to Labels automatically when the user drags a new text selection
  // or when no tagged entity is in focus.
  useEffect(() => {
    if (selectedSpan) {
      setActiveTab('labels');
      setTypePickerOpen(false);
    } else if (!hasTargetEntity) {
      setActiveTab('labels');
      setTypePickerOpen(false);
    }
  }, [selectedSpan, hasTargetEntity]);

  useEffect(() => {
    if (activeTab !== 'attributes') {
      setTypePickerOpen(false);
      setHoveredAttribute(null);
    }
  }, [activeTab]);

  useEffect(() => {
    if (typePickerOpen) {
      setHoveredAttribute(null);
    }
  }, [typePickerOpen]);

  // Close subcategory dropdown on outside click or resize
  useEffect(() => {
    if (!openDropdown) {
      setOpenSubtypeGroup(null);
      return;
    }
    const handlePointerDown = (e) => {
      if (dropdownRef.current?.contains(e.target)) return;
      if (e.target.closest?.('[data-subtype-toggle]')) return;
      setOpenDropdown(null);
      setOpenSubtypeGroup(null);
    };
    const handleResize = () => {
      setOpenDropdown(null);
      setOpenSubtypeGroup(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [openDropdown]);

  // Keyboard shortcut "/" to focus search input & Escape to close dropdown/search/selection
  useEffect(() => {
    const handleKeyDown = (e) => {
      const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
      if (e.key === '/' && !typing && activeTab === 'labels') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (e.key === 'Escape') {
        if (typePickerOpen) {
          setTypePickerOpen(false);
        } else if (openDropdown) {
          setOpenDropdown(null);
        } else if (search) {
          setSearch('');
          searchInputRef.current?.blur();
        } else if (selectedSpan) {
          clearSelection?.();
        } else if (activeTab === 'attributes') {
          setActiveTab('labels');
        } else if (hasTargetEntity) {
          if (onClearFocus) {
            onClearFocus();
          } else {
            setActiveEditingEntity?.(null);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [typePickerOpen, openDropdown, search, selectedSpan, activeTab, hasTargetEntity, clearSelection, onClearFocus, setActiveEditingEntity]);

  const shortcutMap = useMemo(() => {
    const map = {};
    ENTITY_SHORTCUTS.forEach((s) => {
      map[s.label] = s.key;
    });
    return map;
  }, []);

  // All entities from FINAL_ENTITY_TABLE.docx displayed strictly A-Z alphabetically
  const visibleEntityTypes = useMemo(
    () =>
      ENTITY_TYPES.filter((t) => !SUBSUMED_ENTITY_TYPES.has(t)).sort((a, b) =>
        formatEntityLabel(a).localeCompare(formatEntityLabel(b))
      ),
    []
  );

  // Categorized groups (filtered to visible entities, sorted A-Z inside each group)
  const visibleGroups = useMemo(() => {
    const visibleSet = new Set(visibleEntityTypes);
    return ENTITY_GROUPS.map((group) => ({
      ...group,
      types: group.types
        .filter((t) => visibleSet.has(t))
        .sort((a, b) => formatEntityLabel(a).localeCompare(formatEntityLabel(b))),
    })).filter((group) => group.types.length > 0);
  }, [visibleEntityTypes]);

  const toggleGroupCollapsed = (groupId) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  // Alphabetically sorted matches if search is active (matches parent name, group name, Level-1 group, or any leaf subcategory)
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    const groupByType = new Map();
    visibleGroups.forEach((g) => {
      g.types.forEach((t) => groupByType.set(t, g.name.toLowerCase()));
    });
    return visibleEntityTypes.filter((t) => {
      if (formatEntityLabel(t).toLowerCase().includes(q)) return true;
      if ((groupByType.get(t) || '').includes(q)) return true;
      return getEntityLeafSubtypes(t).some(
        (sub) =>
          sub.name.toLowerCase().includes(q) ||
          sub.fullName.toLowerCase().includes(q) ||
          (sub.parentGroup && sub.parentGroup.toLowerCase().includes(q))
      );
    });
  }, [search, visibleEntityTypes, visibleGroups]);

  const displayedGroups = useMemo(() => {
    if (activeGroupId === 'all') return visibleGroups;
    return visibleGroups.filter((g) => g.id === activeGroupId);
  }, [visibleGroups, activeGroupId]);

  const visibleCountInActiveGroup = useMemo(
    () => displayedGroups.reduce((sum, g) => sum + g.types.length, 0),
    [displayedGroups]
  );

  const armed = Boolean(selectedSpan || hasTargetEntity);

  const handleToggleDropdown = (type, rect) => {
    setHoveredEntity(null);
    setHoveredSubtype(null);
    setOpenSubtypeGroup(null);
    setOpenDropdown((prev) => (prev?.type === type ? null : { type, rect }));
  };

  const handlePick = (type, subtype = undefined) => {
    setOpenDropdown(null);
    setOpenSubtypeGroup(null);
    setHoveredSubtype(null);
    setTypePickerOpen(false);
    const displayTag = subtype
      ? `${formatEntityLabel(type)} (${formatSubtypeLabel(subtype)})`
      : formatEntityLabel(type);

    if (!selectedSpan) {
      if (!targetEntity) {
        setJustTagged('');
        setNotice(
          isValidation
            ? 'Click an entity in the passage first, then pick its correct label.'
            : 'Select words in the sentence — or click a tagged entity — then pick a label.'
        );
        setTimeout(() => setNotice(''), 3000);
        return;
      }
      const { droppedCount } =
        type !== targetEntity.label || subtype !== targetEntity.subtype
          ? filterAttributesForEntity(type, targetEntity.attributes, subtype)
          : { droppedCount: 0 };
      applyLabel(type, subtype);
      setSearch('');
      setNotice('');
      setJustTagged(
        `${targetEntity.text} → ${displayTag}${
          droppedCount > 0
            ? ` · cleared ${droppedCount} incompatible ${droppedCount === 1 ? 'attribute' : 'attributes'}`
            : ''
        }`
      );
      setActiveTab('attributes');
      setTimeout(() => setJustTagged(''), 3000);
      return;
    }

    const text = selectedSpan.text;
    applyLabel(type, subtype);
    setSearch('');
    setNotice('');
    setJustTagged(`${text} → ${displayTag}`);
    setActiveTab('attributes');
    setTimeout(() => setJustTagged(''), 2600);
  };

  const allowedAttrs = useMemo(
    () => (hasTargetEntity ? getAllowedAttributes(targetEntity.label, targetEntity.subtype) : []),
    [hasTargetEntity, targetEntity?.label, targetEntity?.subtype]
  );

  const currentAttrs = useMemo(() => {
    if (!targetEntity?.attributes || typeof targetEntity.attributes !== 'object') return {};
    return targetEntity.attributes;
  }, [targetEntity?.attributes]);

  const setAttrCount = Object.keys(cleanAttributes(currentAttrs) || {}).length;

  const handleAttributeChange = (attrKey, nextVal) => {
    if (!targetEntity || !updateEntity) return;
    const draft = { ...currentAttrs };
    if (nextVal === undefined || nextVal === null || nextVal === '') {
      delete draft[attrKey];
    } else {
      draft[attrKey] = nextVal;
    }
    const cleaned = cleanAttributes(draft);
    updateEntity(targetEntity, { attributes: cleaned });
  };

  const handleClearAllAttributes = () => {
    if (!targetEntity || !updateEntity) return;
    updateEntity(targetEntity, { attributes: undefined });
  };

  const openSubtypes = openDropdown ? getEntitySubtypes(openDropdown.type) : [];
  const openLeafCount = openDropdown ? getEntitySubtypeCount(openDropdown.type) : 0;
  const openColor = openDropdown ? getEntityColorStyle(openDropdown.type) : null;

  // Compute viewport-safe position for the subcategory dropdown popover
  const dropdownPosition = useMemo(() => {
    if (!openDropdown?.rect) return null;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const width = Math.min(310, Math.max(248, vw - 24));
    const visibleRowCount = openSubtypes.reduce((acc, sub) => {
      if (Array.isArray(sub.children) && sub.children.length > 0) {
        return acc + 1 + (openSubtypeGroup === sub.name ? sub.children.length : 0);
      }
      return acc + 1;
    }, 0);
    const estimatedHeight = Math.min(360, 44 + visibleRowCount * 34);
    const left = Math.max(12, Math.min(vw - width - 12, openDropdown.rect.left));
    const spaceBelow = vh - openDropdown.rect.bottom - 12;
    const openUpward = spaceBelow < estimatedHeight && openDropdown.rect.top > estimatedHeight;
    const maxHeight = Math.min(
      340,
      Math.max(160, openUpward ? openDropdown.rect.top - 16 : vh - openDropdown.rect.bottom - 16)
    );
    return openUpward
      ? { left, top: openDropdown.rect.top - 4, transform: 'translateY(-100%)', width, maxHeight }
      : { left, top: openDropdown.rect.bottom + 4, width, maxHeight };
  }, [openDropdown, openSubtypes, openSubtypeGroup]);

  const renderCard = (type) => (
    <EntityCard
      key={type}
      type={type}
      count={entityCounts[type] || 0}
      shortcut={shortcutMap[type]}
      armed={armed}
      isCurrent={!selectedSpan && hasTargetEntity && targetEntity.label === type}
      subtypes={getEntitySubtypes(type)}
      subtypeCount={getEntitySubtypeCount(type)}
      isOpen={openDropdown?.type === type}
      onPick={handlePick}
      onHover={(info) => {
        if (!openDropdown) setHoveredEntity(info);
      }}
      onToggleDropdown={handleToggleDropdown}
    />
  );

  const displayedEntities = matches ?? visibleEntityTypes;
  const targetColor = targetEntity ? getEntityColorStyle(targetEntity.label) : null;

  return (
    <div className="relative flex max-h-[46rem] flex-col overflow-hidden rounded-md border border-rule bg-sheet md:h-full md:max-h-none">
      {/* Dark Hover Tooltip Card */}
      {hoveredEntity && !openDropdown && activeTab === 'labels' && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-50 max-w-[280px] rounded-md border border-neutral-800 bg-[#222222] px-3 py-2 text-white shadow-2xl backdrop-blur-md transition-opacity duration-150"
          style={{
            left: Math.max(12, Math.min(window.innerWidth - 300, hoveredEntity.rect?.left ?? 20)),
            top: (hoveredEntity.rect?.top ?? 100) - 6,
            transform: 'translateY(-100%)',
          }}
        >
          <div className="flex items-start gap-2 text-[12px] leading-snug">
            <span className="text-white font-bold opacity-80 select-none">→</span>
            <span>{hoveredEntity.desc}</span>
          </div>
          {(() => {
            const top = topWordsByLabel[hoveredEntity.type] || [];
            return (
              <div className="mt-2 border-t border-white/15 pt-1.5">
                <p className="text-[10.5px] text-neutral-400">Most tagged in this file</p>
                {top.length > 0 ? (
                  <ol className="mt-1 space-y-0.5" data-testid="top-words">
                    {top.map((w) => (
                      <li key={w.text} className="flex items-baseline justify-between gap-4 text-[12px]">
                        <span className="truncate">{w.text}</span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-neutral-400">
                          ×{w.count.toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-0.5 text-[11.5px] text-neutral-300">Nothing saved under this label yet.</p>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Subcategories Dropdown Popover */}
      {openDropdown && dropdownPosition && openSubtypes.length > 0 && activeTab === 'labels' && (
        <div
          ref={dropdownRef}
          role="listbox"
          aria-label={`${formatEntityLabel(openDropdown.type)} subcategories`}
          data-testid={`subtype-dropdown-${openDropdown.type}`}
          className="scroll-slim fixed z-50 max-h-[340px] overflow-y-auto rounded-md border border-slate-300 bg-white shadow-xl"
          style={dropdownPosition}
        >
          <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-2.5 py-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: openColor?.border }}
                aria-hidden="true"
              />
              <span className="truncate text-[11.5px] font-semibold text-slate-800">
                {formatEntityLabel(openDropdown.type)} subcategories
              </span>
            </div>
            <span className="shrink-0 font-mono text-[10px] text-slate-500">
              {openLeafCount}
            </span>
          </div>

          <div className="divide-y divide-slate-100 py-0.5">
            {openSubtypes.map((sub) => {
              if (Array.isArray(sub.children) && sub.children.length > 0) {
                const isGroupOpen = openSubtypeGroup === sub.name;
                const groupListId = `subtype-group-list-${openDropdown.type}-${sub.name}`
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '-');
                return (
                  <div
                    key={sub.name}
                    role="group"
                    aria-label={sub.name}
                    data-subtype-group={sub.name}
                    className={isGroupOpen ? 'bg-slate-50/60' : undefined}
                  >
                    <button
                      type="button"
                      data-subtype-group-toggle={sub.name}
                      aria-expanded={isGroupOpen}
                      aria-controls={groupListId}
                      aria-label={`${isGroupOpen ? 'Hide' : 'Show'} ${formatSubtypeLabel(sub.name)} subtypes (${sub.children.length})`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setHoveredSubtype(null);
                        setOpenSubtypeGroup((prev) => (prev === sub.name ? null : sub.name));
                      }}
                      onMouseEnter={(e) =>
                        setHoveredSubtype({
                          parent: openDropdown.type,
                          name: sub.name,
                          desc: sub.description || '',
                          rect: e.currentTarget.getBoundingClientRect(),
                        })
                      }
                      onMouseLeave={() => setHoveredSubtype(null)}
                      className={`flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-900 ${
                        isGroupOpen
                          ? 'bg-slate-100/80 text-slate-900'
                          : 'text-slate-800 hover:bg-slate-50 hover:text-black'
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate text-[12px] font-medium leading-snug">
                        {formatSubtypeLabel(sub.name)}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                          isGroupOpen
                            ? 'border-slate-800 bg-slate-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        <span>{sub.children.length}</span>
                        <ChevronDown
                          className={`h-3 w-3 transition-transform duration-150 motion-reduce:transition-none ${
                            isGroupOpen ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </span>
                    </button>

                    {isGroupOpen && (
                      <div
                        id={groupListId}
                        data-testid={`subtype-group-children-${sub.name}`}
                        className="border-t border-slate-100 bg-slate-50/70 py-1 pl-3 pr-1.5"
                      >
                        <div className="border-l border-slate-300 pl-2">
                          {sub.children.map((child) => {
                            const fullName = child.fullName || `${sub.name} > ${child.name}`;
                            return (
                              <button
                                key={fullName}
                                type="button"
                                role="option"
                                data-subtype-option={fullName}
                                onClick={() => handlePick(openDropdown.type, fullName)}
                                onMouseEnter={(e) =>
                                  setHoveredSubtype({
                                    parent: openDropdown.type,
                                    name: fullName,
                                    desc: child.description || '',
                                    rect: e.currentTarget.getBoundingClientRect(),
                                  })
                                }
                                onMouseLeave={() => setHoveredSubtype(null)}
                                aria-label={
                                  child.description
                                    ? `${formatSubtypeLabel(fullName)}: ${child.description}`
                                    : formatSubtypeLabel(fullName)
                                }
                                className="flex w-full items-start rounded px-2 py-1 text-left text-[12px] font-medium leading-snug text-slate-800 transition-colors hover:bg-white hover:text-black focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-900"
                              >
                                <span className="min-w-0 flex-1 break-words">
                                  {formatSubtypeLabel(child.name)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <button
                  key={sub.name}
                  type="button"
                  role="option"
                  data-subtype-option={sub.name}
                  onClick={() => handlePick(openDropdown.type, sub.name)}
                  onMouseEnter={(e) =>
                    setHoveredSubtype({
                      parent: openDropdown.type,
                      name: sub.name,
                      desc: sub.description || '',
                      rect: e.currentTarget.getBoundingClientRect(),
                    })
                  }
                  onMouseLeave={() => setHoveredSubtype(null)}
                  aria-label={
                    sub.description
                      ? `${formatSubtypeLabel(sub.name)}: ${sub.description}`
                      : formatSubtypeLabel(sub.name)
                  }
                  className="flex w-full items-start px-2.5 py-1.5 text-left text-[12px] font-medium leading-snug text-slate-800 transition-colors hover:bg-slate-50 hover:text-black focus-visible:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-900"
                >
                  <span className="min-w-0 flex-1 break-words">{formatSubtypeLabel(sub.name)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Dark Hover Tooltip for Subcategory Options */}
      {openDropdown && hoveredSubtype && activeTab === 'labels' && (
        <div
          role="tooltip"
          data-testid="subtype-tooltip"
          className="pointer-events-none fixed z-[60] max-w-[290px] rounded-md border border-neutral-800 bg-[#222222] px-3 py-2 text-white shadow-2xl backdrop-blur-md transition-opacity duration-150"
          style={(() => {
            const tooltipWidth = 290;
            const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
            const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
            const anchorLeft = dropdownPosition?.left ?? hoveredSubtype.rect?.left ?? 320;
            const popoverWidth = dropdownPosition?.width ?? 310;
            const openLeft = anchorLeft - tooltipWidth - 10 >= 12;
            const left = openLeft
              ? anchorLeft - tooltipWidth - 10
              : Math.min(vw - tooltipWidth - 12, (hoveredSubtype.rect?.right ?? anchorLeft + popoverWidth) + 10);
            const top = Math.max(12, Math.min(vh - 180, hoveredSubtype.rect?.top ?? 100));
            return { left, top };
          })()}
        >
          {hoveredSubtype.desc && (
            <div className="flex items-start gap-2 text-[12px] leading-snug">
              <span className="text-white font-bold opacity-80 select-none">→</span>
              <span>{hoveredSubtype.desc}</span>
            </div>
          )}
          {(() => {
            const subKey = `${hoveredSubtype.parent}::${hoveredSubtype.name}`;
            const top = topWordsBySubtype[subKey] || [];
            return (
              <div className={hoveredSubtype.desc ? 'mt-2 border-t border-white/15 pt-1.5' : ''}>
                <p className="text-[10.5px] text-neutral-400">Most tagged in this file</p>
                {top.length > 0 ? (
                  <ol className="mt-1 space-y-0.5" data-testid="subtype-top-words">
                    {top.map((w) => (
                      <li key={w.text} className="flex items-baseline justify-between gap-4 text-[12px]">
                        <span className="truncate">{w.text}</span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-neutral-400">
                          ×{w.count.toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-0.5 text-[11.5px] text-neutral-300">
                    Nothing saved under this subcategory yet.
                  </p>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Attribute Description Hover Tooltip */}
      {hoveredAttribute && activeTab === 'attributes' && !typePickerOpen && (
        <div
          id="attribute-description-tooltip"
          role="tooltip"
          data-testid="attribute-tooltip"
          data-tooltip-attr={hoveredAttribute.attrKey}
          className="pointer-events-none fixed z-[60] max-w-[290px] rounded-md border border-[#33413a] bg-[#1c2621] px-3 py-2 text-[#f3f5f1] shadow-xl transition-opacity duration-150"
          style={(() => {
            const tooltipWidth = 290;
            const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
            const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
            const r = hoveredAttribute.rect;
            if (!r) return { left: 16, top: 80 };
            const openLeft = r.left - tooltipWidth - 12 >= 12;
            if (openLeft) {
              const top = Math.max(12, Math.min(vh - 140, r.top - 4));
              return { left: r.left - tooltipWidth - 12, top };
            }
            const left = Math.max(12, Math.min(vw - tooltipWidth - 12, r.left));
            const showAbove = r.top > 140;
            return showAbove
              ? { left, top: r.top - 8, transform: 'translateY(-100%)' }
              : { left, top: Math.min(vh - 120, r.bottom + 8) };
          })()}
        >
          <p
            data-testid="attribute-tooltip-description"
            className="text-[12px] leading-snug text-[#eef2ee]"
          >
            {hoveredAttribute.description}
          </p>
        </div>
      )}

      {/* Header: Title, Contextual Tabs, Instructions & Search */}
      <div className="shrink-0 border-b border-rule px-4 pb-3 pt-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-bold text-ink">Entity labels</h2>
          <span className="font-mono text-[12px] text-ink-faint">
            {matches
              ? `${matches.length} of ${visibleEntityTypes.length}`
              : activeGroupId !== 'all'
                ? `${visibleCountInActiveGroup} of ${visibleEntityTypes.length}`
                : visibleEntityTypes.length}
          </span>
        </div>

        {/* Contextual Tab Bar — appears ONLY when a tagged entity is in focus */}
        {hasTargetEntity && (
          <div
            role="tablist"
            aria-label="Entity labels and attributes"
            data-testid="palette-mode-tabs"
            className="mt-2.5 grid grid-cols-2 gap-1 rounded-md border border-rule bg-paper p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'labels'}
              data-testid="tab-entity-labels"
              onClick={() => setActiveTab('labels')}
              className={`flex items-center justify-center gap-1.5 rounded px-2 py-1 text-[12px] font-medium transition-colors ${
                activeTab === 'labels'
                  ? 'bg-sheet text-ink shadow-2xs'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              <Tags className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Entity labels</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'attributes'}
              data-testid="tab-entity-attributes"
              onClick={() => setActiveTab('attributes')}
              className={`flex items-center justify-center gap-1.5 rounded px-2 py-1 text-[12px] font-medium transition-colors ${
                activeTab === 'attributes'
                  ? 'bg-sheet text-ink shadow-2xs'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Attributes</span>
              {setAttrCount > 0 && (
                <span className="rounded-full bg-ink px-1.5 py-px font-mono text-[10px] leading-none text-sheet">
                  {setAttrCount}
                </span>
              )}
            </button>
          </div>
        )}

        {activeTab === 'labels' ? (
          <>
            {hasTargetEntity && !selectedSpan ? (
              <div
                data-testid="relabel-context-banner"
                className="mt-2 flex items-center justify-between gap-2 rounded-md border border-rule-strong bg-paper px-2.5 py-1.5"
              >
                <div className="flex min-w-0 items-center gap-1.5 text-[12px]">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: targetColor?.border }}
                    aria-hidden="true"
                  />
                  <span className="shrink-0 text-ink-soft">Relabeling</span>
                  <span className="truncate font-medium text-ink" title={targetEntity.text}>
                    “{targetEntity.text}”
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="clear-relabel-target-btn"
                  onClick={() => (onClearFocus ? onClearFocus() : setActiveEditingEntity?.(null))}
                  className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium text-ink-soft transition hover:bg-sheet hover:text-ink"
                  title="Stop relabeling this span (Esc)"
                >
                  Done
                </button>
              </div>
            ) : (
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
                Select words or click a tagged entity in the passage, then pick a label here. Use the dropdown arrow on parent entities for subcategories.
              </p>
            )}

            {/* Search input with / shortcut */}
            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute left-3 top-[10px] h-3.5 w-3.5 text-ink-faint" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder={`Search all ${visibleEntityTypes.length} labels`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (selectedSpan || hasTargetEntity) && matches?.length) {
                    handlePick(matches[0]);
                  }
                }}
                className="w-full rounded-md border border-rule bg-paper py-1.5 pl-8 pr-7 text-[13px] text-ink placeholder:text-ink-faint focus:border-ink focus:bg-sheet focus:outline-none"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-2 text-ink-faint transition hover:text-ink"
                  title="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span className="pointer-events-none absolute right-2.5 top-1.5 rounded border border-rule bg-sheet px-1.5 font-mono text-[10.5px] text-ink-faint">
                  /
                </span>
              )}
            </div>

            {/* Category filter chips for fast scanning */}
            {!matches && (
              <div
                role="group"
                aria-label="Filter entity labels by category"
                data-testid="entity-category-filters"
                className="mt-2 flex flex-wrap gap-1"
              >
                <button
                  type="button"
                  data-category-filter="all"
                  aria-pressed={activeGroupId === 'all'}
                  onClick={() => setActiveGroupId('all')}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${
                    activeGroupId === 'all'
                      ? 'border-ink bg-ink text-sheet'
                      : 'border-rule bg-paper text-ink-soft hover:border-rule-strong hover:text-ink'
                  }`}
                >
                  <span>All</span>
                  <span className={`font-mono text-[10px] tabular-nums ${activeGroupId === 'all' ? 'opacity-80' : 'text-ink-faint'}`}>
                    {visibleEntityTypes.length}
                  </span>
                </button>
                {visibleGroups.map((group) => {
                  const isActive = activeGroupId === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      data-category-filter={group.id}
                      aria-pressed={isActive}
                      onClick={() => {
                        setActiveGroupId((prev) => (prev === group.id ? 'all' : group.id));
                        setCollapsedGroups((prev) => {
                          if (!prev.has(group.id)) return prev;
                          const next = new Set(prev);
                          next.delete(group.id);
                          return next;
                        });
                      }}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${
                        isActive
                          ? 'border-ink bg-ink text-sheet'
                          : 'border-rule bg-paper text-ink-soft hover:border-rule-strong hover:text-ink'
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: isActive ? '#ffffff' : group.accent }}
                        aria-hidden="true"
                      />
                      <span>{group.shortName || group.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
            Select optional attributes for this tagged span, or skip and continue tagging. Hover an attribute name for its description.
          </p>
        )}

        {justTagged && (
          <p className="mark-in mt-1.5 truncate text-[11.5px] font-medium text-hand" title={justTagged}>
            {justTagged}
          </p>
        )}
        {notice && !justTagged && (
          <p className="mt-1.5 text-[11.5px] leading-snug text-ink-soft">{notice}</p>
        )}
      </div>

      {/* Main Body: Alphabetical Entity Labels OR Optional Attributes Panel */}
      {activeTab === 'attributes' && hasTargetEntity ? (
        <div
          data-testid="entity-attributes-panel"
          onScroll={() => setHoveredAttribute(null)}
          className="scroll-slim flex-1 overflow-y-auto px-4 py-3"
        >
          {/* Context card for the tagged text */}
          <div className="rounded-md border border-rule bg-paper/70 px-3 py-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-ink-soft">Tagged text</p>
                <p className="truncate text-[13.5px] font-semibold text-ink" title={targetEntity.text}>
                  “{targetEntity.text}”
                </p>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-ink-soft">
                {setAttrCount} set
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <button
                ref={typePickerTriggerRef}
                type="button"
                data-testid="attributes-change-type-btn"
                aria-haspopup="dialog"
                aria-expanded={typePickerOpen}
                aria-label={`Change entity type from ${formatEntityLabel(targetEntity.label)}`}
                title="Click to change entity type or subcategory"
                onClick={() => {
                  setTypePickerRect(typePickerTriggerRef.current?.getBoundingClientRect() || null);
                  setTypePickerOpen((prev) => !prev);
                }}
                className="inline-flex max-w-full items-center gap-1.5 rounded border px-2 py-1 text-[11.5px] font-medium transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink"
                style={targetColor || undefined}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: targetColor?.border }}
                  aria-hidden="true"
                />
                <span className="truncate">{formatEntityLabel(targetEntity.label)}</span>
                {targetEntity.subtype && (
                  <span className="truncate text-[11px] opacity-80">
                    / {formatSubtypeLabel(targetEntity.subtype)}
                  </span>
                )}
                <ChevronDown
                  className={`h-3 w-3 shrink-0 opacity-75 transition-transform duration-150 ${
                    typePickerOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              <span className="text-[11px] text-ink-faint">Click to change type</span>
            </div>
            {typePickerOpen && (
              <LabelPicker
                span={targetEntity}
                anchorRect={typePickerRect}
                onCancel={() => setTypePickerOpen(false)}
                onPick={(label, subtype) => handlePick(label, subtype)}
              />
            )}
          </div>

          {allowedAttrs.length > 0 ? (
            <div data-testid="entity-attributes-grid" className="mt-3 grid grid-cols-2 gap-x-2.5 gap-y-2.5">
              {allowedAttrs.map((attrKey) => {
                const def = getAttributeDefinition(attrKey);
                if (!def) return null;
                return (
                  <AttributeField
                    key={`${targetEntity._id || `${targetEntity.start}-${targetEntity.end}`}-${targetEntity.label}-${targetEntity.subtype || ''}-${attrKey}`}
                    attrKey={attrKey}
                    def={def}
                    entityType={targetEntity.label}
                    subtype={targetEntity.subtype}
                    value={currentAttrs[attrKey]}
                    onChange={handleAttributeChange}
                    onHoverLabel={setHoveredAttribute}
                    isTooltipVisible={hoveredAttribute?.attrKey === attrKey}
                  />
                );
              })}
            </div>
          ) : (
            <p className="mt-4 rounded-md border border-rule bg-paper/50 px-3 py-2.5 text-[12.5px] text-ink-soft">
              No attributes are defined for{' '}
              {targetEntity.subtype
                ? `${formatEntityLabel(targetEntity.label)} (${formatSubtypeLabel(targetEntity.subtype)})`
                : formatEntityLabel(targetEntity.label)}
              . You can continue tagging.
            </p>
          )}

          {/* Optional Actions Footer inside Attributes tab */}
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-rule pt-3">
            <button
              type="button"
              disabled={setAttrCount === 0}
              onClick={handleClearAllAttributes}
              className="rounded-md border border-rule bg-sheet px-2.5 py-1 text-[12px] font-medium text-ink-soft transition hover:border-ink hover:text-ink disabled:opacity-40"
            >
              Clear attributes
            </button>
            <button
              type="button"
              data-testid="attributes-done-btn"
              onClick={() => setActiveTab('labels')}
              className="rounded-md bg-ink px-3 py-1 text-[12px] font-medium text-sheet transition hover:opacity-90"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <div
          data-testid="entity-grid-container"
          className="scroll-slim flex-1 overflow-y-auto px-4 py-2.5"
        >
          {matches ? (
            matches.length > 0 ? (
              <div>
                <div className="mb-1.5 px-0.5 text-[12px] font-semibold text-slate-700">
                  Search results ({matches.length})
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2" data-testid="alphabetical-entity-grid">
                  {matches.map((type) => renderCard(type))}
                </div>
              </div>
            ) : (
              <p className="py-6 text-center text-[12.5px] text-ink-faint">
                No label matches “{search}”.
              </p>
            )
          ) : (
            <div className="space-y-3.5" data-testid="categorized-entity-groups">
              {displayedGroups.map((group) => {
                const isCollapsed = activeGroupId === 'all' && collapsedGroups.has(group.id);
                return (
                  <section
                    key={group.id}
                    data-entity-group={group.id}
                    aria-label={group.name}
                    className="space-y-1.5"
                  >
                    <button
                      type="button"
                      data-entity-group-toggle={group.id}
                      aria-expanded={!isCollapsed}
                      onClick={() => {
                        if (activeGroupId === 'all') toggleGroupCollapsed(group.id);
                      }}
                      className={`flex w-full items-center justify-between gap-2 border-b border-rule/80 pb-1 text-left focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${
                        activeGroupId === 'all' ? 'cursor-pointer hover:border-rule-strong' : 'cursor-default'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-3 w-[3px] shrink-0 rounded-full"
                          style={{ backgroundColor: group.accent }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-[12px] font-semibold text-ink">
                          {group.name}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 font-mono text-[10.5px] tabular-nums text-ink-faint">
                        <span>{group.types.length}</span>
                        {activeGroupId === 'all' && (
                          <ChevronDown
                            className={`h-3 w-3 transition-transform duration-150 motion-reduce:transition-none ${
                              isCollapsed ? '-rotate-90' : ''
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </span>
                    </button>

                    {!isCollapsed && (
                      <>
                        {group.hint && (
                          <p className="text-[11px] leading-snug text-ink-soft">
                            {group.hint}
                          </p>
                        )}
                        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                          {group.types.map((type) => renderCard(type))}
                        </div>
                      </>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Fixed Footer */}
      <div className="shrink-0 border-t border-rule bg-sheet px-4 py-3 text-[12.5px]">
        <div className="flex items-baseline justify-between gap-3 py-0.5">
          <span className="flex items-center gap-2 text-ink-soft">
            <span className="inline-block h-0 w-4 border-b-2 border-solid border-blue-600" />
            Model found
          </span>
          <span className="font-mono text-[13px] tabular-nums text-blue-600 font-medium">
            {modelSpans}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3 py-0.5">
          <span className="flex items-center gap-2 text-ink-soft">
            <span className="inline-block h-0 w-4 border-b-2 border-dashed border-red-500" />
            You added
          </span>
          <span className="font-mono text-[13px] tabular-nums text-red-500 font-medium">
            {manualSpans}
          </span>
        </div>
      </div>
    </div>
  );
}
