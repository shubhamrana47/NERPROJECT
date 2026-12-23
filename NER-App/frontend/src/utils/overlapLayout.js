/**
 * Layout helpers for nested and overlapping entity spans.
 *
 * Kept pure (no React / DOM dependency) so both the inline proof-correction
 * annotator (UI Option 1 tiered tracks) and the left-side span list (indented
 * nested tree) share identical overlap semantics and can be unit-tested directly.
 */

export const spanIdentityKey = (ent) => {
  if (!ent) return '';
  if (ent._id) return String(ent._id);
  const fieldPrefix = ent.field === 'metadata' ? 'metadata:' : '';
  return `${fieldPrefix}${Number(ent.start)}:${Number(ent.end)}:${String(ent.label || '')}`;
};

export const spansOverlap = (a, b) => {
  if (!a || !b) return false;
  if ((a.field === 'metadata') !== (b.field === 'metadata')) return false;
  return Number(a.start) < Number(b.end) && Number(b.start) < Number(a.end);
};

export const strictlyEncloses = (outer, inner) => {
  if (!outer || !inner) return false;
  if ((outer.field === 'metadata') !== (inner.field === 'metadata')) return false;
  const oS = Number(outer.start);
  const oE = Number(outer.end);
  const iS = Number(inner.start);
  const iE = Number(inner.end);
  return oS <= iS && iE <= oE && (oS < iS || iE < oE);
};

/**
 * Groups sentence entities into contiguous non-overlapping clusters.
 *
 * - Single-entity clusters (`entities.length === 1`) render with the classic
 *   inline mark so non-overlapping sentences remain unchanged.
 * - Multi-entity clusters (`entities.length >= 2`) split the covered text into
 *   atomic character slices (preserving exact `data-start`/`data-end` offsets)
 *   and pack entities into tiered underline tracks beneath the text, with
 *   shorter/inner spans closest to the words (Track 0) and wider/outer spans
 *   directly below (Track 1+).
 */
export function buildOverlapClusters(entities, sentenceText, sentenceStart, sentenceEnd) {
  const clamped = (entities || [])
    .map((ent) => {
      const start = Math.max(sentenceStart, Number(ent.start));
      const end = Math.min(sentenceEnd, Number(ent.end));
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
      return { entity: ent, start, end };
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        a.start - b.start ||
        b.end - a.end ||
        String(a.entity.label || '').localeCompare(String(b.entity.label || ''))
    );

  if (clamped.length === 0) return [];

  // 1. Merge connected overlapping spans into clusters
  const rawClusters = [];
  for (const item of clamped) {
    const prev = rawClusters[rawClusters.length - 1];
    if (!prev || item.start >= prev.end) {
      rawClusters.push({ start: item.start, end: item.end, items: [item] });
    } else {
      prev.end = Math.max(prev.end, item.end);
      prev.items.push(item);
    }
  }

  // 2. Build slice geometry & track packing for each cluster
  return rawClusters.map((cluster) => {
    if (cluster.items.length === 1) {
      return {
        start: cluster.start,
        end: cluster.end,
        isOverlap: false,
        entities: [cluster.items[0].entity],
        slices: [],
        tracks: [],
      };
    }

    // Collect all unique boundary points inside the cluster
    const pointSet = new Set([cluster.start, cluster.end]);
    for (const item of cluster.items) {
      pointSet.add(item.start);
      pointSet.add(item.end);
    }
    const points = [...pointSet].sort((a, b) => a - b);

    // Atomic slices: each slice carries exact character offsets and the entities covering it
    const slices = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const s = points[i];
      const e = points[i + 1];
      if (e <= s) continue;
      const covering = cluster.items
        .filter((item) => item.start <= s && e <= item.end)
        .sort((a, b) => (a.end - a.start) - (b.end - b.start) || a.start - b.start)
        .map((item) => item.entity);
      slices.push({
        start: s,
        end: e,
        localStart: s - sentenceStart,
        localEnd: e - sentenceStart,
        text: sentenceText.slice(s - sentenceStart, e - sentenceStart),
        covering,
      });
    }

    const totalCols = slices.length;

    // Order entities shortest (innermost) first so Track 0 sits closest to the words
    const ordered = [...cluster.items].sort(
      (a, b) =>
        (a.end - a.start) - (b.end - b.start) ||
        a.start - b.start ||
        String(a.entity.label || '').localeCompare(String(b.entity.label || ''))
    );

    // Pack into non-colliding tracks. Two non-overlapping spans share a track only
    // when there is enough character space between them that their captions won't collide;
    // otherwise each gets its own clean row underneath.
    const tracks = [];
    for (const item of ordered) {
      const firstSliceIdx = slices.findIndex((sl) => sl.start === item.start);
      let lastSliceIdx = slices.findIndex((sl) => sl.end === item.end);
      if (firstSliceIdx === -1 || lastSliceIdx === -1) continue;

      const colStart = firstSliceIdx + 1;
      const colEnd = lastSliceIdx + 2; // CSS Grid exclusive end line
      const estLabelChars = Math.max(String(item.entity.label || '').length + 4, 12);

      let placed = false;
      for (const track of tracks) {
        const prev = track[track.length - 1];
        const charRoom = item.start - prev.start;
        if (prev.end <= item.start && charRoom >= prev.estLabelChars + 2) {
          track.push({ ...item, colStart, colEnd, estLabelChars });
          placed = true;
          break;
        }
      }
      if (!placed) {
        tracks.push([{ ...item, colStart, colEnd, estLabelChars }]);
      }
    }

    // Compute clean caption column bounds & alignment for each track item
    const finalizedTracks = tracks.map((track) =>
      track.map((item, idx) => {
        const nextItem = track[idx + 1];
        const isOnlyOnTrack = track.length === 1;
        const touchesRightEdge = item.colEnd === totalCols + 1;
        const startsAfterLeftEdge = item.colStart > 1;

        // If this is the sole item on the track and sits flush against the right edge
        // (e.g. "DAP" inside "55 kg DAP"), span the caption across 1..-1 right-aligned
        // so long captions never spill past the cluster into the next sentence word.
        if (isOnlyOnTrack && touchesRightEdge && startsAfterLeftEdge) {
          return {
            ...item,
            captionColStart: 1,
            captionColEnd: totalCols + 1,
            captionAlign: 'end',
          };
        }

        return {
          ...item,
          captionColStart: item.colStart,
          captionColEnd: nextItem ? nextItem.colStart : totalCols + 1,
          captionAlign: 'start',
        };
      })
    );

    return {
      start: cluster.start,
      end: cluster.end,
      isOverlap: true,
      entities: cluster.items.map((i) => i.entity),
      slices,
      tracks: finalizedTracks,
    };
  });
}

/**
 * Organizes passage spans into an indented nested-tree order for the left-side
 * Span List. Each inner span is placed directly below its tightest enclosing
 * outer span with `depth >= 1` and `parentSpan` reference. Non-nested partial
 * or same-span overlaps are flagged with `hasPartialOverlap = true`.
 */
export function buildNestedSpanTree(spans = []) {
  if (!Array.isArray(spans) || spans.length === 0) return [];

  const isActive = (s) => s && s.status !== 'deleted' && s.validationStatus !== 'rejected';

  // Find tightest strictly enclosing parent for each span (same field)
  const parentOf = new Map();
  const childrenOf = new Map();
  const hasPartialOverlap = new Set();

  for (let i = 0; i < spans.length; i += 1) {
    const child = spans[i];
    if (!child) continue;
    let bestParentIdx = null;
    let bestParentLen = Infinity;

    for (let j = 0; j < spans.length; j += 1) {
      if (i === j) continue;
      const cand = spans[j];
      if (!cand) continue;
      if ((cand.field === 'metadata') !== (child.field === 'metadata')) continue;

      if (strictlyEncloses(cand, child)) {
        // Active parents preferred over rejected ones
        if (!isActive(cand) && isActive(child)) continue;
        const len = Number(cand.end) - Number(cand.start);
        if (len < bestParentLen) {
          bestParentLen = len;
          bestParentIdx = j;
        }
      } else if (spansOverlap(cand, child) && !strictlyEncloses(child, cand)) {
        if (isActive(cand) && isActive(child)) {
          hasPartialOverlap.add(i);
          hasPartialOverlap.add(j);
        }
      }
    }

    if (bestParentIdx !== null) {
      parentOf.set(i, bestParentIdx);
      if (!childrenOf.has(bestParentIdx)) childrenOf.set(bestParentIdx, []);
      childrenOf.get(bestParentIdx).push(i);
    }
  }

  const compareIdx = (ia, ib) => {
    const a = spans[ia];
    const b = spans[ib];
    const aMeta = a.field === 'metadata' ? 0 : 1;
    const bMeta = b.field === 'metadata' ? 0 : 1;
    if (aMeta !== bMeta) return aMeta - bMeta;
    return (
      Number(a.start) - Number(b.start) ||
      Number(b.end) - Number(a.end) ||
      String(a.label || '').localeCompare(String(b.label || ''))
    );
  };

  const roots = [];
  for (let i = 0; i < spans.length; i += 1) {
    if (!parentOf.has(i)) roots.push(i);
  }
  roots.sort(compareIdx);

  const result = [];
  const visited = new Set();

  const walk = (idx, depth, parentSpan) => {
    if (visited.has(idx)) return;
    visited.add(idx);
    const kids = (childrenOf.get(idx) || []).slice().sort(compareIdx);
    result.push({
      span: spans[idx],
      depth,
      parentSpan,
      childCount: kids.length,
      hasPartialOverlap: hasPartialOverlap.has(idx),
    });
    for (const childIdx of kids) {
      walk(childIdx, depth + 1, spans[idx]);
    }
  };

  for (const r of roots) {
    walk(r, 0, null);
  }
  // Safety fallback for any unvisited nodes
  for (let i = 0; i < spans.length; i += 1) {
    if (!visited.has(i)) walk(i, 0, null);
  }

  return result;
}
