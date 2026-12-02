import test from "node:test";
import assert from "node:assert/strict";
import { createResponsivePoint, projectResponsivePoint } from "../src/layout-coordinates.mjs";

// Points are normalised against the document height. Switching view changes that
// height, so the same stored y lands on a different absolute row unless the
// recorded document row is used. That is the "doodle position lost after
// switching view" report.
function pointAt(docY, canvasHeight, frame) {
  return createResponsivePoint({
    canvasX: 100,
    canvasY: docY,
    canvasWidth: 360,
    canvasHeight,
    frame,
    time: 1,
  });
}

const frame = { left: 24, width: 312 };

function project(point, canvasHeight) {
  return projectResponsivePoint(point, {
    canvasWidth: 360,
    canvasHeight,
    frame,
    lineToCanvasY: () => NaN,
    allowLineAnchor: false,
  });
}

test("a taller document leaves the stored y untouched", () => {
  const point = pointAt(300, 638, frame);
  const taller = project(point, 1800);
  assert.equal(taller.y, point.y);
});

test("a shorter document leaves the stored y untouched", () => {
  const point = pointAt(600, 1800, frame);
  const shorter = project(point, 700);
  assert.equal(shorter.y, point.y);
});

test("ratio-only points still fall back to proportional placement", () => {
  const legacy = { x: 0.5, y: 0.5, t: 1 };
  const projected = project(legacy, 1200);
  assert.equal(projected.y, 0.5);
});

test("a wider lane still leaves a stored position untouched", () => {
  const point = pointAt(300, 638, frame);
  const wider = projectResponsivePoint(point, {
    canvasWidth: 700,
    canvasHeight: 638,
    frame: { left: 40, width: 620 },
    lineToCanvasY: () => NaN,
    allowLineAnchor: false,
  });
  // A lane ratio may not re-derive a position the user already placed; a real
  // reflow would be handled by the anchor layer, not by rescaling the pixels.
  assert.equal(wider.x, point.x);
});

test("a genuine lane change is allowed to reflow the row ratio", () => {
  const point = pointAt(300, 638, frame);
  const reflowed = projectResponsivePoint(point, {
    canvasWidth: 200,
    canvasHeight: 1500,
    frame: { left: 10, width: 180 },
    lineToCanvasY: () => NaN,
    allowLineAnchor: false,
  });
  assert.ok(reflowed.y >= 0 && reflowed.y <= 1);
  assert.notEqual(Math.round(reflowed.y * 1500), 300);
});
