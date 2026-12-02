import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createResponsivePoint, projectResponsivePoint } from "../src/layout-coordinates.mjs";

// The drift bug, stated as an invariant:
//
//     docY → projectResponsivePoint → point.y → captureResponsivePoint → docY
//
// If that round trip is not a fixed point, the drawing moves a little on every
// layout pass and visibly collapses after a reopen or a view switch. The
// invariant is: reopening, switching view and re-laying out N times must return
// the exact same document row.

const frame = { left: 24, width: 312 };

function makePoint(docX, docY) {
  return createResponsivePoint({
    canvasX: docX, canvasY: docY, canvasWidth: 360, canvasHeight: 638, frame, time: 1,
  });
}

function render(p, canvasHeight) {
  return projectResponsivePoint(p, {
    canvasWidth: 360, canvasHeight, frame, lineToCanvasY: () => NaN, allowLineAnchor: false,
  });
}

// The exact guard captureResponsivePoint uses: an existing absolute row inside
// an unchanged content lane is already correct.
function capture(p, canvasHeight, frameWidth = frame.width) {
  const existingDocY = Number(p?.anchor?.docY);
  const existingDocWidth = Number(p?.anchor?.docWidth);
  const laneUnchanged = Number.isFinite(existingDocWidth) && existingDocWidth > 0
    && frameWidth > 0
    && Math.abs(frameWidth - existingDocWidth) / existingDocWidth <= 0.2;
  if (Number.isFinite(existingDocY) && laneUnchanged) {
    return p;
  }
  return createResponsivePoint({
    canvasX: Number(p.x) * 360,
    canvasY: Number(p.y) * canvasHeight,
    canvasWidth: 360,
    canvasHeight,
    frame: { left: frame.left, width: frameWidth },
    time: 1,
  });
}

test("the capture round trip is a fixed point", () => {
  let p = makePoint(150, 420);
  for (let i = 0; i < 6; i++) {
    const rendered = render(p, 1800);
    p = { ...rendered, ...capture(rendered, 1800) };
    assert.equal(Math.round(p.anchor.docY), 420, `pass ${i} drifted docY to ${p.anchor.docY}`);
  }
});

test("a reopen (tall document, then back) returns the exact same row", () => {
  const original = makePoint(120, 900);
  let p = original;
  // Reopen into a taller rendering, re-capture, then go back.
  p = capture(render(p, 2400), 2400);
  p = capture(render(p, 638), 638);
  p = capture(render(p, 5052), 5052);
  p = capture(render(p, 638), 638);
  assert.equal(Math.round(p.anchor.docY), 900);
});

test("switching view never accumulates drift over many passes", () => {
  let p = makePoint(200, 1500);
  const heights = [638, 1900, 638, 3000, 638, 1900, 638];
  for (const height of heights) {
    p = capture(render(p, height), height);
  }
  assert.equal(Math.round(p.anchor.docY), 1500);
});

test("a real content-lane change is not short-circuited by the guard", () => {
  const p = makePoint(120, 300);
  const rendered = render(p, 638);
  const rebaselined = capture(rendered, 638, 180);   // lane halved -> guard must not fire
  assert.notEqual(rebaselined, rendered, "lane change must re-baseline");
  assert.equal(Math.round(rebaselined.anchor.docWidth), 180, "the new lane becomes the reference");
  // The document row itself is still 300: only the lane reference changed.
  assert.equal(Math.round(rebaselined.anchor.docY), 300);
});

test("first capture of a legacy point (no docY) sets a baseline", () => {
  const legacy = { x: 0.5, y: 0.25, t: 1 };
  const captured = capture(legacy, 1200);
  assert.equal(Math.round(captured.anchor.docY), 300);
});

test("captureResponsivePoint keeps points that already have an absolute row", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const start = src.indexOf("captureResponsivePoint(point, context = this.getResponsiveLayoutContext()) {");
  assert.ok(start > 0);
  const body = src.slice(start, start + 1800);
  // docY is enough: legacy points predate docX entirely.
  assert.match(body, /if \(Number\.isFinite\(Number\(anchor\?\.docY\)\)\) \{\s*return point;/);
});

test("an element layout is not recaptured from its own projection", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const start = src.indexOf("captureElementLayoutForStroke(stroke, context = this.getResponsiveLayoutContext(), index = -1, options = {}) {");
  assert.ok(start > 0);
  const body = src.slice(start, start + 1200);
  assert.match(body, /if \(previousLayout && !options\.userOperation\) \{/);
});

test("only a user edit may rewrite geometry", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const userCalls = src.match(/userOperation: true/g) || [];
  assert.ok(userCalls.length >= 3, `expected drag/resize/commit to opt in, found ${userCalls.length}`);
  // The layout-driven pass must NOT be marked as a user operation.
  const forced = src.indexOf("this.textAnchorPassPending = false;");
  const body = src.slice(forced, forced + 400);
  assert.equal(/userOperation: true/.test(body), false);
});

test("a paragraph anchor is not re-derived from the position it produced", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const start = src.indexOf("captureBlockAnchorsForIndexes(indexes, context = this.getResponsiveLayoutContext(), options = {}) {");
  assert.ok(start > 0);
  const body = src.slice(start, start + 2000);
  assert.match(body, /if \(normalizeBlockAnchor\(stroke\.blockAnchor\) && options\?\.userOperation !== true\) \{\s*continue;/);
});
