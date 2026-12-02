function finite(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeRect(rect) {
  const left = finite(rect?.left);
  const top = finite(rect?.top);
  const right = finite(rect?.right, left + finite(rect?.width));
  const bottom = finite(rect?.bottom, top + finite(rect?.height));
  if (right <= left || bottom <= top) {
    return null;
  }
  return {
    ...rect,
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top
  };
}

function intervalGap(startA, endA, startB, endB) {
  return Math.max(0, startA - endB, startB - endA);
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function pickTextHighlightLine(rectInputs, pointInputs, {
  maxVerticalDistance = 36,
  maxHorizontalDistance = 140
} = {}) {
  const rects = (Array.isArray(rectInputs) ? rectInputs : []).map(normalizeRect).filter(Boolean);
  const points = (Array.isArray(pointInputs) ? pointInputs : []).map((point) => ({
    x: finite(point?.x, NaN),
    y: finite(point?.y, NaN)
  })).filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  if (!rects.length || !points.length) {
    return null;
  }

  const pointLeft = Math.min(...points.map((point) => point.x));
  const pointRight = Math.max(...points.map((point) => point.x));
  const pointCenterY = median(points.map((point) => point.y));
  let best = null;
  for (const rect of rects) {
    const verticalDistances = points.map((point) => intervalGap(point.y, point.y, rect.top, rect.bottom));
    const horizontalGap = intervalGap(pointLeft, pointRight, rect.left, rect.right);
    const nearestVertical = Math.min(...verticalDistances);
    const medianVertical = median(verticalDistances);
    const verticalLimit = Math.max(finite(maxVerticalDistance, 36), rect.height * 1.25);
    if (nearestVertical > verticalLimit || horizontalGap > Math.max(0, finite(maxHorizontalDistance, 140))) {
      continue;
    }
    const supportedPoints = points.filter((point) => (
      point.y >= rect.top - rect.height * 0.72 &&
      point.y <= rect.bottom + rect.height * 0.72 &&
      point.x >= rect.left - maxHorizontalDistance &&
      point.x <= rect.right + maxHorizontalDistance
    )).length;
    const centerDistance = Math.abs(pointCenterY - (rect.top + rect.height * 0.58));
    const overlap = Math.max(0, Math.min(pointRight, rect.right) - Math.max(pointLeft, rect.left));
    const span = Math.max(1, pointRight - pointLeft);
    const overlapRatio = Math.min(1, overlap / span);
    const supportRatio = supportedPoints / points.length;
    const score = medianVertical * 8 + nearestVertical * 3 + centerDistance * 0.8 + horizontalGap * 0.7 - supportRatio * 48 - overlapRatio * 24;
    if (!best || score < best.score) {
      best = { rect, score };
    }
  }
  return best?.rect || null;
}

// Merge per-character / per-node client rects into one rect per visual line,
// ordered top→bottom then left→right. A highlight that wraps across lines must
// be described by the real line boxes, never by a single stretched box.
export function mergeLineRects(rectInputs, { toleranceRatio = 0.45 } = {}) {
  const rects = (Array.isArray(rectInputs) ? rectInputs : []).map(normalizeRect).filter(Boolean);
  const merged = [];
  for (const rect of rects.sort((a, b) => a.top - b.top || a.left - b.left)) {
    const tolerance = Math.max(2, Math.min(rect.height, 28) * finite(toleranceRatio, 0.45));
    const bucket = merged.find((candidate) => Math.abs(candidate.top - rect.top) <= tolerance);
    if (!bucket) {
      merged.push({ ...rect });
      continue;
    }
    bucket.left = Math.min(bucket.left, rect.left);
    bucket.right = Math.max(bucket.right, rect.right);
    bucket.top = Math.min(bucket.top, rect.top);
    bucket.bottom = Math.max(bucket.bottom, rect.bottom);
    bucket.width = bucket.right - bucket.left;
    bucket.height = bucket.bottom - bucket.top;
  }
  return merged.sort((a, b) => a.top - b.top || a.left - b.left);
}

// Turn the line boxes a highlight covers into one polyline laid on the text
// baseline. Single line = a straight band; wrapped text = one band per line,
// joined at the line break so the ink never stretches over intermediate text.
export function assembleHighlightPolyline(lineRectInputs, baseline = 0.58) {
  const rects = mergeLineRects(lineRectInputs);
  const points = [];
  for (const rect of rects) {
    const y = rect.top + rect.height * clampNumber(baseline, 0, 1);
    if (!points.length) {
      points.push({ x: rect.left, y }, { x: rect.right, y });
      continue;
    }
    const previous = points[points.length - 1];
    // Move down at the right edge, then walk back to the new line's left edge.
    // A diagonal here would cut straight across the first characters.
    points.push({ x: previous.x, y }, { x: rect.left, y });
    points.push({ x: rect.right, y });
  }
  return points;
}

function clampNumber(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return min;
  }
  return Math.min(max, Math.max(min, number));
}

// Resample a polyline to a fixed point count by arc length, so a stored stroke
// keeps its brush sampling while its geometry comes purely from the text.
export function resamplePolyline(pointInputs, count) {
  const points = (Array.isArray(pointInputs) ? pointInputs : [])
    .map((point) => ({ x: finite(point?.x, NaN), y: finite(point?.y, NaN) }))
    .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
  const target = Math.max(2, Math.round(finite(count, 2)));
  if (points.length === 0) {
    return [];
  }
  if (points.length === 1) {
    return Array.from({ length: target }, () => ({ ...points[0] }));
  }
  const lengths = [0];
  for (let index = 1; index < points.length; index += 1) {
    const dx = points[index].x - points[index - 1].x;
    const dy = points[index].y - points[index - 1].y;
    lengths.push(lengths[index - 1] + Math.hypot(dx, dy));
  }
  const total = lengths[lengths.length - 1];
  if (!(total > 0)) {
    return Array.from({ length: target }, () => ({ ...points[0] }));
  }
  const result = [];
  let segment = 1;
  for (let index = 0; index < target; index += 1) {
    const distance = total * (index / (target - 1));
    while (segment < lengths.length - 1 && lengths[segment] < distance) {
      segment += 1;
    }
    const segmentStart = lengths[segment - 1];
    const segmentEnd = lengths[segment];
    const span = Math.max(1e-9, segmentEnd - segmentStart);
    const ratio = clampNumber((distance - segmentStart) / span, 0, 1);
    result.push({
      x: points[segment - 1].x + (points[segment].x - points[segment - 1].x) * ratio,
      y: points[segment - 1].y + (points[segment].y - points[segment - 1].y) * ratio
    });
  }
  return result;
}

export function pickAnchoredTextHighlightLine(rectInputs, {
  lineIndex = null,
  preferredY = Number.NaN
} = {}) {
  const rects = (Array.isArray(rectInputs) ? rectInputs : []).map(normalizeRect).filter(Boolean);
  if (!rects.length) {
    return null;
  }
  const ordered = [...rects].sort((left, right) => (
    finite(left.top) - finite(right.top)
    || finite(left.left) - finite(right.left)
  ));
  if (Number.isInteger(lineIndex) && lineIndex >= 0) {
    const indexed = ordered.filter((rect) => Number.isInteger(rect.lineIndex));
    if (indexed.length) {
      const exact = indexed.find((rect) => rect.lineIndex === lineIndex);
      if (exact) {
        return exact;
      }
    }
  }
  if (Number.isFinite(preferredY)) {
    return ordered.reduce((best, rect) => {
      const distance = Math.abs(preferredY - (rect.top + rect.height * 0.58));
      return !best || distance < best.distance ? { rect, distance } : best;
    }, null)?.rect || null;
  }
  return ordered[0] || null;
}
