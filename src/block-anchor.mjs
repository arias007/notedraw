// Paragraph anchoring for free ink (pen scribbles, shapes, stickies).
//
// Priority, highest first — exactly one mechanism owns a stroke's position:
//   1. text     — the characters it covers (text-highlight strokes)
//   2. paragraph— this anchor: which block, and where inside it
//   3. layout   — width-ratio element projection
//   4. absolute — raw pixels
//
// Inside a paragraph the offset is resolved with the line grid first and the
// pixel ratio only as a fallback, so a paragraph whose text grew (more wrapped
// lines) keeps the ink at the same line instead of at the same percentage.

export const BLOCK_ANCHOR_VERSION = 1;

function finite(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function normalizeBlockAnchor(value) {
  if (!value || typeof value !== "object") {
    return null;
  }
  const ownerId = typeof value.ownerId === "string" ? value.ownerId : "";
  const path = String(value.path || "").replace(/\\/g, "/");
  const dxRatio = Number(value.dxRatio);
  const dyRatio = Number(value.dyRatio);
  const blockWidth = Number(value.blockWidth);
  const blockHeight = Number(value.blockHeight);
  if (!ownerId || !path || !Number.isFinite(dxRatio) || !Number.isFinite(dyRatio)) {
    return null;
  }
  if (!(blockWidth > 1) || !(blockHeight > 1)) {
    return null;
  }
  const dyLines = Number(value.dyLines);
  const blockLines = Number(value.blockLines);
  return {
    v: BLOCK_ANCHOR_VERSION,
    ownerId,
    path,
    dxRatio: clamp(dxRatio, -3, 4),
    dyRatio: clamp(dyRatio, -6, 8),
    blockWidth: clamp(blockWidth, 1, 20_000),
    blockHeight: clamp(blockHeight, 1, 200_000),
    dyLines: Number.isFinite(dyLines) ? clamp(dyLines, -40, 200) : null,
    blockLines: Number.isFinite(blockLines) && blockLines > 0 ? Math.round(clamp(blockLines, 1, 400)) : null
  };
}

export function createBlockAnchor({ id, path, box, rect, lineCount = null, lineHeight = null }) {
  if (!id || !box || !rect || !(rect.width > 1) || !(rect.height > 1)) {
    return null;
  }
  const height = finite(lineHeight, 0);
  return normalizeBlockAnchor({
    ownerId: id,
    path,
    dxRatio: (box.left - rect.left) / Math.max(1, rect.width),
    dyRatio: (box.top - rect.top) / Math.max(1, rect.height),
    blockWidth: rect.width,
    blockHeight: rect.height,
    blockLines: lineCount,
    dyLines: height > 1 ? (box.top - rect.top) / height : null
  });
}

// Where the ink's top-left should be for the paragraph's current rect.
export function resolveBlockAnchorOffset(anchorInput, {
  rect,
  lineCount = null,
  lineHeight = null
} = {}) {
  const anchor = normalizeBlockAnchor(anchorInput);
  if (!anchor || !rect) {
    return null;
  }
  const widthRatio = rect.width / anchor.blockWidth;
  const heightRatio = rect.height / anchor.blockHeight;
  const heightChanged = heightRatio < 0.85 || heightRatio > 1.18;
  const widthChanged = widthRatio < 0.85 || widthRatio > 1.18;

  let offsetTop = anchor.dyRatio * (heightChanged ? rect.height : anchor.blockHeight);
  let source = "ratio";
  if (Number.isFinite(anchor.dyLines) && finite(lineHeight, 0) > 1) {
    // The line grid is trustworthy while the font metrics are: a paragraph
    // gaining or losing wrapped lines keeps the same line height, so the ink
    // stays on its line. If the line height itself changed (zoom, font size,
    // a different block), the grid no longer describes the same text and the
    // pixel ratio is the honest fallback.
    const implied = anchor.blockLines ? anchor.blockHeight / anchor.blockLines : 0;
    const gridStable = !(implied > 1) || (lineHeight / implied >= 0.8 && lineHeight / implied <= 1.25);
    if (gridStable) {
      offsetTop = anchor.dyLines * lineHeight;
      source = "line";
    }
  }
  return {
    top: rect.top + offsetTop,
    left: rect.left + anchor.dxRatio * rect.width,
    widthChanged,
    heightChanged,
    source
  };
}

// Is a correction small enough to be a real anchor, or so large that it must be
// a stale one? Returns the delta to apply, or null to leave the ink alone.
export function safeBlockCorrection({ deltaY, deltaX, rect, surfaceWidth }) {
  if (!Number.isFinite(deltaY) || !Number.isFinite(deltaX)) {
    return null;
  }
  const limitY = Math.max(240, Math.abs(finite(rect?.height, 0)) * 3);
  const limitX = Math.max(120, finite(surfaceWidth, 0) * 0.8);
  if (Math.abs(deltaY) > limitY || Math.abs(deltaX) > limitX) {
    return null;
  }
  if (Math.abs(deltaY) < 0.75 && Math.abs(deltaX) < 0.75) {
    return null;
  }
  return { deltaX, deltaY };
}
