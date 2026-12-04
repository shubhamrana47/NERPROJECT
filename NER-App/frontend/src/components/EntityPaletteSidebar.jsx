import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ChevronDown, Search, SlidersHorizontal, Tags, X } from 'lucide-react';
import { useAnnotation } from '../context/AnnotationContext.jsx';
import {
  ENTITY_TYPES,
  ENTITY_SHORTCUTS,
  ENTITY_DESCRIPTIONS,
  getEntityColorStyle,
  formatEntityLabel,
  formatSubtypeLabel,
  getTopWordsBySubtype,
} from '../utils/textUtils.jsx';
import { getEntitySubtypes, SUBSUMED_ENTITY_TYPES } from '../utils/entitySubtypes.js';
import {
  getAllowedAttributes,
  getAttributeDefinition,
  formatAttributeLabel,
  formatAttributeOption,
  cleanAttributes,
} from '../utils/entityAttributes.js';

const CUSTOM_OPTION_VALUE = '__custom__';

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
  subtypes,
  isOpen,
  onPick,
  onHover,
  onToggleDropdown,
}) {
  const { border } = getEntityColorStyle(type);
  const formatted = formatEntityLabel(type);
  const desc = ENTITY_DESCRIPTIONS[type] || '';
  const hasSubtypes = subtypes.length > 0;

  if (!hasSubtypes) {
    return (
      <button
        type="button"
        data-entity-card={type}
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
        className={`group relative flex flex-col justify-between rounded-md border px-1.5 py-1 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 ${
          armed
            ? 'border-slate-300 bg-white hover:border-slate-900 hover:shadow-xs'
            : 'border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50/80 shadow-2xs'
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
            <span className="rounded border border-slate-200 bg-slate-50 px-1 py-px font-mono text-[10px] font-medium text-slate-600">
              {shortcut}
            </span>
          )}
        </div>

        <div className="mt-0.5 flex items-baseline justify-between gap-1 w-full">
          <span className="truncate text-[12px] font-medium text-slate-800 group-hover:text-black">
            {formatted}
          </span>
          {count > 0 && (
            <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-slate-500">
              {count.toLocaleString()}
            </span>
          )}
        </div>
      </button>
    );
  }

  return (
    <div
      className={`group relative flex items-stretch overflow-hidden rounded-md border transition-all ${
        isOpen
          ? 'border-slate-900 bg-white shadow-xs'
          : armed
            ? 'border-slate-300 bg-white hover:border-slate-900 hover:shadow-xs'
            : 'border-slate-200 bg-white hover:border-slate-400 shadow-2xs'
      }`}
    >
      <button
        type="button"
        data-entity-card={type}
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
        className="flex min-w-0 flex-1 flex-col justify-between px-1.5 py-1 text-left transition-colors hover:bg-slate-50/80 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-900"
        aria-label={desc ? `${formatted}: ${desc}` : formatted}
      >
        <div className="flex items-center justify-between gap-1 w-full">
          <span
            className="h-[3px] w-3.5 shrink-0 rounded-full"
            style={{ backgroundColor: border }}
            aria-hidden="true"
          />
          {shortcut && (
            <span className="rounded border border-slate-200 bg-slate-50 px-1 py-px font-mono text-[10px] font-medium text-slate-600">
              {shortcut}
            </span>
          )}
        </div>

        <div className="mt-0.5 flex items-baseline justify-between gap-1 w-full">
          <span className="truncate text-[12px] font-medium text-slate-800 group-hover:text-black">
            {formatted}
          </span>
          {count > 0 && (
            <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-slate-500">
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
        aria-label={`Show subcategories for ${formatted} (${subtypes.length})`}
        onClick={(e) => {
          e.stopPropagation();
          const cardRect = e.currentTarget.parentElement.getBoundingClientRect();
          onToggleDropdown(type, cardRect);
        }}
        className={`flex shrink-0 items-center justify-center border-l px-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-900 ${
          isOpen
            ? 'border-slate-300 bg-slate-900 text-white'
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
 * Supports enum (strict dropdown), enum_or_other (dropdown + custom input),
 * number, and text fields from final_entity_schema_config.json.
 */
function AttributeField({ attrKey, def, value, onChange }) {
  const [customMode, setCustomMode] = useState(false);
  const label = formatAttributeLabel(attrKey);
  const id = `attr-field-${attrKey}`;

  const presetValues = Array.isArray(def?.values) ? def.values : [];
  const hasValue = value !== undefined && value !== null && String(value) !== '';
  const isPresetValue = hasValue && presetValues.includes(String(value));

  useEffect(() => {
    if (def?.kind === 'enum_or_other') {
      setCustomMode(hasValue && !isPresetValue);
    } else {
      setCustomMode(false);
    }
  }, [attrKey, def?.kind, hasValue, isPresetValue]);

  const inputBaseClass =
    'w-full rounded-md border border-rule bg-sheet px-2.5 py-1.5 text-[12.5px] text-ink transition-colors focus:border-ink focus:outline-none';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[12px] font-medium text-ink">
          {label}
        </label>
        {hasValue && (
          <button
            type="button"
            onClick={() => {
              setCustomMode(false);
              onChange(attrKey, undefined);
            }}
            className="text-[11px] text-ink-faint transition hover:text-hand"
          >
            Clear
          </button>
        )}
      </div>

      {def?.kind === 'enum' && (
        <select
          id={id}
          data-attr-input={attrKey}
          value={hasValue ? String(value) : ''}
          onChange={(e) => onChange(attrKey, e.target.value || undefined)}
          className={inputBaseClass}
        >
          <option value="">None (optional)</option>
          {presetValues.map((opt) => (
            <option key={opt} value={opt}>
              {formatAttributeOption(opt)}
            </option>
          ))}
        </select>
      )}

      {def?.kind === 'enum_or_other' && (
        <div className="space-y-1.5">
          <select
            id={id}
            data-attr-input={attrKey}
            value={customMode ? CUSTOM_OPTION_VALUE : isPresetValue ? String(value) : ''}
            onChange={(e) => {
              const v = e.target.value;
              if (v === CUSTOM_OPTION_VALUE) {
                setCustomMode(true);
                if (isPresetValue) onChange(attrKey, undefined);
              } else {
                setCustomMode(false);
                onChange(attrKey, v || undefined);
              }
            }}
            className={inputBaseClass}
          >
            <option value="">None (optional)</option>
            {presetValues.map((opt) => (
              <option key={opt} value={opt}>
                {formatAttributeOption(opt)}
              </option>
            ))}
            <option value={CUSTOM_OPTION_VALUE}>Other (custom value)…</option>
          </select>

          {customMode && (
            <input
              type="text"
              data-attr-custom-input={attrKey}
              value={hasValue ? String(value) : ''}
              onChange={(e) => onChange(attrKey, e.target.value || undefined)}
              placeholder={`Enter custom ${label.toLowerCase()}`}
              className={inputBaseClass}
            />
          )}
        </div>
      )}

      {def?.kind === 'number' && (
        <input
          id={id}
          data-attr-input={attrKey}
          type="number"
          step="any"
          value={hasValue ? String(value) : ''}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '') {
              onChange(attrKey, undefined);
            } else {
              const num = Number(raw);
              onChange(attrKey, Number.isNaN(num) ? undefined : num);
            }
          }}
          placeholder="Optional number"
          className={inputBaseClass}
        />
      )}

      {def?.kind === 'text' && (
        <input
          id={id}
          data-attr-input={attrKey}
          type="text"
          value={hasValue ? String(value) : ''}
          onChange={(e) => onChange(attrKey, e.target.value || undefined)}
          placeholder={`Optional ${label.toLowerCase()}`}
          className={inputBaseClass}
        />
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
  doc = null,
  workingEntities = [],
}) {
  const annotation = useAnnotation();
  const [search, setSearch] = useState('');
  const [justTagged, setJustTagged] = useState('');
  const [notice, setNotice] = useState('');
  const [hoveredEntity, setHoveredEntity] = useState(null);
  const [hoveredSubtype, setHoveredSubtype] = useState(null);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [activeTab, setActiveTab] = useState('labels');
  const searchInputRef = useRef(null);
  const dropdownRef = useRef(null);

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
      return Number(e.start) === Number(candidate.start) && Number(e.end) === Number(candidate.end);
    });
    return live || (candidate.status !== 'deleted' ? candidate : null);
  }, [activeEditingEntity, focusedSpan, workingEntities]);

  const hasTargetEntity = Boolean(targetEntity && targetEntity.label);

  // Switch back to Labels automatically when the user drags a new text selection
  // or when no tagged entity is in focus.
  useEffect(() => {
    if (selectedSpan) {
      setActiveTab('labels');
    } else if (!hasTargetEntity) {
      setActiveTab('labels');
    }
  }, [selectedSpan, hasTargetEntity]);

  // Close subcategory dropdown on outside click or resize
  useEffect(() => {
    if (!openDropdown) return;
    const handlePointerDown = (e) => {
      if (dropdownRef.current?.contains(e.target)) return;
      if (e.target.closest?.('[data-subtype-toggle]')) return;
      setOpenDropdown(null);
    };
    const handleResize = () => setOpenDropdown(null);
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
        if (openDropdown) {
          setOpenDropdown(null);
        } else if (search) {
          setSearch('');
          searchInputRef.current?.blur();
        } else if (selectedSpan) {
          clearSelection?.();
        } else if (activeTab === 'attributes') {
          setActiveTab('labels');
        } else if (activeEditingEntity) {
          setActiveEditingEntity?.(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openDropdown, search, selectedSpan, activeTab, activeEditingEntity, clearSelection, setActiveEditingEntity]);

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

  // Alphabetically sorted matches if search is active (matches parent name or any subcategory)
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    return visibleEntityTypes.filter((t) => {
      if (formatEntityLabel(t).toLowerCase().includes(q)) return true;
      return getEntitySubtypes(t).some((sub) => sub.name.toLowerCase().includes(q));
    });
  }, [search, visibleEntityTypes]);

  const armed = Boolean(selectedSpan);

  const handleToggleDropdown = (type, rect) => {
    setHoveredEntity(null);
    setHoveredSubtype(null);
    setOpenDropdown((prev) => (prev?.type === type ? null : { type, rect }));
  };

  const handlePick = (type, subtype = undefined) => {
    setOpenDropdown(null);
    setHoveredSubtype(null);
    const displayTag = subtype
      ? `${formatEntityLabel(type)} (${formatSubtypeLabel(subtype)})`
      : formatEntityLabel(type);

    if (isValidation && !selectedSpan) {
      const target = focusedSpan || activeEditingEntity;
      if (!target) {
        setJustTagged('');
        setNotice('Click an entity in the passage first, then pick its correct label.');
        setTimeout(() => setNotice(''), 3000);
        return;
      }
      applyLabel(type, subtype);
      setSearch('');
      setNotice('');
      setJustTagged(`${target.text} → ${displayTag}`);
      setActiveTab('attributes');
      setTimeout(() => setJustTagged(''), 2600);
      return;
    }

    if (!selectedSpan) {
      setJustTagged('');
      setNotice('Select the words in the sentence first, then pick this label.');
      setTimeout(() => setNotice(''), 3000);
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
    () => (hasTargetEntity ? getAllowedAttributes(targetEntity.label) : []),
    [hasTargetEntity, targetEntity?.label]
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
  const openColor = openDropdown ? getEntityColorStyle(openDropdown.type) : null;

  // Compute viewport-safe position for the subcategory dropdown popover
  const dropdownPosition = useMemo(() => {
    if (!openDropdown?.rect) return null;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const width = Math.min(310, Math.max(240, vw - 24));
    const estimatedHeight = Math.min(340, 40 + openSubtypes.length * 36);
    const left = Math.max(12, Math.min(vw - width - 12, openDropdown.rect.left));
    const spaceBelow = vh - openDropdown.rect.bottom - 12;
    const openUpward = spaceBelow < estimatedHeight && openDropdown.rect.top > estimatedHeight;
    return openUpward
      ? { left, top: openDropdown.rect.top - 4, transform: 'translateY(-100%)', width }
      : { left, top: openDropdown.rect.bottom + 4, width };
  }, [openDropdown, openSubtypes.length]);

  const renderCard = (type) => (
    <EntityCard
      key={type}
      type={type}
      count={entityCounts[type] || 0}
      shortcut={shortcutMap[type]}
      armed={armed}
      subtypes={getEntitySubtypes(type)}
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
              {openSubtypes.length}
            </span>
          </div>

          <div className="divide-y divide-slate-100 py-0.5">
            {openSubtypes.map((sub) => (
              <button
                key={sub.name}
                type="button"
                role="option"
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
                className="flex w-full items-start px-2.5 py-1.5 text-left text-[12px] font-medium leading-snug text-slate-800 transition-colors hover:bg-slate-50 hover:text-black focus-visible:bg-slate-100 focus-visible:outline-none"
              >
                <span className="min-w-0 flex-1 break-words">{formatSubtypeLabel(sub.name)}</span>
              </button>
            ))}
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

      {/* Header: Title, Contextual Tabs, Instructions & Search */}
      <div className="shrink-0 border-b border-rule px-4 pb-3 pt-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-bold text-ink">Entity labels</h2>
          <span className="font-mono text-[12px] text-ink-faint">
            {matches ? `${matches.length} of ${visibleEntityTypes.length}` : visibleEntityTypes.length}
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
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              Click an entity in the passage to put it in focus, then pick a label here to correct it. Use the dropdown arrow on parent entities to pick a subcategory.
            </p>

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
                  if (e.key === 'Enter' && selectedSpan && matches?.length) {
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
          </>
        ) : (
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
            Select optional attributes for this tagged span, or skip and continue tagging.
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
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11.5px] font-medium"
                style={targetColor || undefined}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: targetColor?.border }}
                  aria-hidden="true"
                />
                {formatEntityLabel(targetEntity.label)}
              </span>
              {targetEntity.subtype && (
                <span className="rounded border border-rule bg-sheet px-2 py-0.5 text-[11px] text-ink-soft">
                  {formatSubtypeLabel(targetEntity.subtype)}
                </span>
              )}
            </div>
          </div>

          {allowedAttrs.length > 0 ? (
            <div className="mt-3 space-y-2.5">
              {allowedAttrs.map((attrKey) => {
                const def = getAttributeDefinition(attrKey);
                if (!def) return null;
                return (
                  <AttributeField
                    key={`${targetEntity._id || `${targetEntity.start}-${targetEntity.end}`}-${attrKey}`}
                    attrKey={attrKey}
                    def={def}
                    value={currentAttrs[attrKey]}
                    onChange={handleAttributeChange}
                  />
                );
              })}
            </div>
          ) : (
            <p className="mt-4 rounded-md border border-rule bg-paper/50 px-3 py-2.5 text-[12.5px] text-ink-soft">
              No attributes are defined for {formatEntityLabel(targetEntity.label)}. You can continue tagging.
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
        <div className="scroll-slim flex-1 overflow-y-auto p-2.5">
          {displayedEntities.length > 0 ? (
            <div>
              {matches && (
                <div className="mb-2 text-[12px] font-semibold text-slate-700">
                  Search Results ({matches.length})
                </div>
              )}
              <div className="grid grid-cols-2 gap-1.5" data-testid="alphabetical-entity-grid">
                {displayedEntities.map((type) => renderCard(type))}
              </div>
            </div>
          ) : (
            <p className="py-6 text-center text-[12.5px] text-ink-faint">
              No label matches “{search}”.
            </p>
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
