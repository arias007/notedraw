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

test("the same document row survives a taller document", () => {
  const point = pointAt(300, 638, frame);
  const taller = project(point, 1800);
  assert.equal(Math.round(taller.y * 1800), 300);
});

test("the same document row survives a shorter document", () => {
  const point = pointAt(600, 1800, frame);
  const shorter = project(point, 700);
  assert.equal(Math.round(shorter.y * 700), 600);
});

test("ratio-only points still fall back to proportional placement", () => {
  const legacy = { x: 0.5, y: 0.5, t: 1 };
  const projected = project(legacy, 1200);
  assert.equal(projected.y, 0.5);
});

test("the content lane still decides horizontal placement", () => {
  const point = pointAt(300, 638, frame);
  const wider = projectResponsivePoint(point, {
    canvasWidth: 700,
    canvasHeight: 638,
    frame: { left: 40, width: 620 },
    lineToCanvasY: () => NaN,
    allowLineAnchor: false,
  });
  // 100px inside a 312px lane starting at 24 → same ratio inside the wider lane.
  const expected = 40 + ((100 - 24) / 312) * 620;
  assert.ok(Math.abs(wider.x * 700 - expected) < 1.5, `got ${wider.x * 700}, want ${expected}`);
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
