import test from "node:test";
import assert from "node:assert/strict";
import { createElementLayout, projectElementLayout } from "../src/element-layout.mjs";
import {
  assembleHighlightPolyline,
  mergeLineRects,
  resamplePolyline
} from "../src/text-highlight.mjs";

function floatingLayout() {
  return createElementLayout({
    id: "el-1",
    bounds: { minX: 28, minY: 6, maxX: 54, maxY: 33 },
    canvasWidth: 360,
    canvasHeight: 638,
    viewportHeight: 627,
    frame: { left: 0, width: 360 },
    sourcePath: "Notes/a.md"
  });
}

const project = (layout, height, overrides = {}) => projectElementLayout(layout, {
  canvasWidth: 360,
  canvasHeight: height,
  frame: { left: 0, width: 360 },
  viewportHeight: 627,
  lineToCanvasY: () => NaN,
  sizeFollowsContentWidthOnly: true,
  preferDocumentFlow: false,
  ...overrides
});

test("growing the note does not move a floating element", () => {
  const layout = floatingLayout();
  const base = project(layout, 638);
  for (const height of [900, 1200, 2400]) {
    const taller = project(layout, height);
    assert.equal(Math.round(taller.y * 100) / 100, Math.round(base.y * 100) / 100,
      `document height ${height} must not move the element`);
    assert.equal(Math.round(taller.height * 100) / 100, Math.round(base.height * 100) / 100);
  }
});

test("a text-correction pass does not rescale floating ink", () => {
  const layout = floatingLayout();
  const base = project(layout, 638);
  const afterEdit = project(layout, 1500, { allowLineAnchor: true, viewportHeight: 700 });
  assert.equal(Math.round(afterEdit.y * 100) / 100, Math.round(base.y * 100) / 100);
});

test("a real lane change still scales the element with the content", () => {
  const layout = floatingLayout();
  const narrow = projectElementLayout(layout, {
    canvasWidth: 240,
    canvasHeight: 900,
    frame: { left: 0, width: 240 },
    viewportHeight: 627,
    lineToCanvasY: () => NaN,
    sizeFollowsContentWidthOnly: true,
    preferDocumentFlow: false
  });
  assert.ok(narrow.width < layout.box.width, "narrower lane -> smaller element");
});

test("line-anchored elements still follow their text line", () => {
  const layout = createElementLayout({
    id: "el-2",
    bounds: { minX: 40, minY: 300, maxX: 140, maxY: 340 },
    canvasWidth: 360,
    canvasHeight: 638,
    viewportHeight: 627,
    frame: { left: 0, width: 360 },
    sourcePath: "Notes/a.md",
    cornerLocations: {
      topLeft: { path: "Notes/a.md", line: 12, lineConfidence: 1 }
    }
  });
  const projected = projectElementLayout(layout, {
    canvasWidth: 360,
    canvasHeight: 1500,
    frame: { left: 0, width: 360 },
    viewportHeight: 700,
    lineToCanvasY: (path, line) => (line === 12 ? 780 : NaN),
    sizeFollowsContentWidthOnly: true,
    allowLineAnchor: true
  });
  assert.equal(Math.round(projected.y), 780);
});

test("highlight polyline stays on one baseline for a single line", () => {
  const points = assembleHighlightPolyline([
    { left: 20, right: 180, top: 100, bottom: 124 }
  ], 0.58);
  assert.equal(points.length, 2);
  assert.deepEqual(points.map((p) => Math.round(p.y)), [114, 114]);
  assert.deepEqual(points.map((p) => Math.round(p.x)), [20, 180]);
});

test("highlight polyline keeps one band per visual line", () => {
  const points = assembleHighlightPolyline([
    { left: 20, right: 180, top: 100, bottom: 124 },
    { left: 20, right: 96, top: 128, bottom: 152 }
  ], 0.58);
  const ys = new Set(points.map((p) => Math.round(p.y)));
  assert.deepEqual([...ys].sort((a, b) => a - b), [114, 142]);
});

test("a wrapped highlight never cuts across the second line from the right edge", () => {
  const points = assembleHighlightPolyline([
    { left: 20, right: 180, top: 100, bottom: 124 },
    { left: 20, right: 96, top: 128, bottom: 152 }
  ], 0.58);
  const secondLineEntry = points.filter((p) => Math.round(p.y) === 142);
  assert.ok(secondLineEntry.some((p) => Math.round(p.x) === 20),
    "the band must start at the left edge of the next line");
});

test("mergeLineRects merges per-character rects of the same visual line", () => {
  const merged = mergeLineRects([
    { left: 20, right: 60, top: 100, bottom: 124 },
    { left: 62, right: 180, top: 101, bottom: 125 },
    { left: 20, right: 90, top: 130, bottom: 154 }
  ]);
  assert.equal(merged.length, 2);
  assert.equal(Math.round(merged[0].left), 20);
  assert.equal(Math.round(merged[0].right), 180);
});

test("resamplePolyline keeps endpoints and point count", () => {
  const points = resamplePolyline([{ x: 0, y: 0 }, { x: 100, y: 0 }], 5);
  assert.equal(points.length, 5);
  assert.deepEqual(points.map((p) => Math.round(p.x)), [0, 25, 50, 75, 100]);
  assert.ok(points.every((p) => p.y === 0));
});

test("resamplePolyline walks a multi-segment path by arc length", () => {
  const points = resamplePolyline([
    { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }
  ], 3);
  assert.deepEqual(points.map((p) => [Math.round(p.x), Math.round(p.y)]), [[0, 0], [100, 0], [100, 100]]);
});
