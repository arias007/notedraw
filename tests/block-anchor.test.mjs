import test from "node:test";
import assert from "node:assert/strict";
import {
  createBlockAnchor,
  normalizeBlockAnchor,
  resolveBlockAnchorOffset,
  safeBlockCorrection
} from "../src/block-anchor.mjs";

const rect = { left: 24, top: 200, width: 300, height: 40 };
const box = { left: 54, top: 210, right: 200, bottom: 230 };

function anchor(overrides = {}) {
  return createBlockAnchor({
    id: "md-1",
    path: "a.md",
    box,
    rect,
    lineCount: 2,
    lineHeight: 20,
    ...overrides,
  });
}

test("anchor records the paragraph, the offset and the line grid", () => {
  const a = anchor();
  assert.equal(a.ownerId, "md-1");
  assert.equal(a.dxRatio, 0.1);
  assert.equal(a.dyRatio, 0.25);
  assert.equal(a.blockLines, 2);
  assert.equal(a.dyLines, 0.5);
});

test("normalizeBlockAnchor rejects anchors that cannot place anything", () => {
  assert.equal(normalizeBlockAnchor(null), null);
  assert.equal(normalizeBlockAnchor({ ownerId: "x", path: "a.md" }), null);
  assert.equal(normalizeBlockAnchor({
    ownerId: "", path: "a.md", dxRatio: 0, dyRatio: 0, blockWidth: 300, blockHeight: 40
  }), null);
  assert.equal(normalizeBlockAnchor({
    ownerId: "x", path: "a.md", dxRatio: 0, dyRatio: 0, blockWidth: 0, blockHeight: 40
  }), null);
});

test("same paragraph, same line grid: the line offset wins", () => {
  const r = resolveBlockAnchorOffset(anchor(), { rect: { left: 24, top: 500, width: 300, height: 40 }, lineCount: 2, lineHeight: 20 });
  assert.equal(r.source, "line");
  assert.equal(r.top, 500 + 0.5 * 20);
});

test("a paragraph that gained a line keeps the ink on the same line", () => {
  // The block grew from 2 lines to 4: the ratio would slide the ink down, the
  // line grid keeps it at 0.5 lines from the top.
  const grown = { left: 24, top: 200, width: 300, height: 80 };
  const r = resolveBlockAnchorOffset(anchor(), { rect: grown, lineCount: 4, lineHeight: 20 });
  assert.equal(r.source, "line");
  assert.equal(r.top, 200 + 0.5 * 20);
});

test("a rewrapped paragraph falls back to the pixel ratio", () => {
  const rewrapped = { left: 24, top: 200, width: 300, height: 80 };
  const r = resolveBlockAnchorOffset(anchor(), { rect: rewrapped, lineCount: 3, lineHeight: 27 });
  assert.equal(r.source, "ratio");
  assert.equal(r.top, 200 + 0.25 * 80);
});

test("no line information at all still places the ink", () => {
  const a = createBlockAnchor({ id: "md-1", path: "a.md", box, rect });
  const r = resolveBlockAnchorOffset(a, { rect });
  assert.equal(r.source, "ratio");
  assert.equal(r.top, 200 + 0.25 * 40);
});

test("the ink follows the paragraph when it moves", () => {
  const before = resolveBlockAnchorOffset(anchor(), { rect, lineCount: 2, lineHeight: 20 });
  const moved = { left: 24, top: 520, width: 300, height: 40 };
  const after = resolveBlockAnchorOffset(anchor(), { rect: moved, lineCount: 2, lineHeight: 20 });
  assert.equal(after.top - before.top, 320);
});

test("a wider lane moves the ink horizontally with the paragraph", () => {
  const wide = { left: 100, top: 200, width: 600, height: 40 };
  const r = resolveBlockAnchorOffset(anchor(), { rect: wide, lineCount: 2, lineHeight: 20 });
  assert.equal(r.widthChanged, true);
  assert.equal(r.left, 100 + 0.1 * 600);
});

test("tiny corrections are ignored so ink never twitches", () => {
  assert.equal(safeBlockCorrection({ deltaY: 0.3, deltaX: 0.2, rect, surfaceWidth: 400 }), null);
});

test("a stale anchor never teleports the ink", () => {
  assert.equal(safeBlockCorrection({ deltaY: 900, deltaX: 0, rect, surfaceWidth: 400 }), null);
  assert.equal(safeBlockCorrection({ deltaY: 0, deltaX: 500, rect, surfaceWidth: 400 }), null);
});

test("a real correction is applied", () => {
  const c = safeBlockCorrection({ deltaY: 36, deltaX: 0, rect, surfaceWidth: 400 });
  assert.deepEqual(c, { deltaX: 0, deltaY: 36 });
});
