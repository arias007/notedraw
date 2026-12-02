import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createResponsivePoint, projectResponsivePoint } from "../src/layout-coordinates.mjs";

// The permanent fix for "the drawing moves on its own": a point stores where it
// is in the document (docX / docY). The window, the view and the keyboard only
// change how that position is rendered — never the position itself.

const frame = { left: 24, width: 312 };

function makePoint(docX, docY, canvasHeight = 638) {
  return createResponsivePoint({
    canvasX: docX,
    canvasY: docY,
    canvasWidth: 360,
    canvasHeight,
    frame,
    time: 1,
  });
}

function absolute(point, canvasHeight, f = frame, canvasWidth = 360) {
  return projectResponsivePoint(point, {
    canvasWidth,
    canvasHeight,
    frame: f,
    lineToCanvasY: () => NaN,
    allowLineAnchor: false,
  });
}

test("a point records absolute document coordinates", () => {
  const p = makePoint(120, 300);
  assert.equal(p.anchor.docX, 120);
  assert.equal(p.anchor.docY, 300);
  assert.equal(p.anchor.docWidth, frame.width);
});

test("every document height leaves the stored y untouched", () => {
  const p = makePoint(120, 300);
  const expectedY = p.y;
  for (const height of [400, 638, 1200, 2400, 6000]) {
    const projected = absolute(p, height);
    assert.equal(projected.y, expectedY, `height ${height} changed y`);
  }
});

test("every canvas width leaves the stored x untouched", () => {
  const p = makePoint(120, 300);
  for (const width of [360, 400, 500]) {
    const projected = absolute(p, 638, frame, width);
    assert.equal(projected.x, p.x, `width ${width} changed x`);
  }
});

test("switching view (different height, same lane) never moves the ink", () => {
  const p = makePoint(150, 420);
  const reading = absolute(p, 638);
  const source = absolute(p, 1900);   // editing view: much taller document
  assert.equal(reading.y, p.y);
  assert.equal(source.y, p.y);
  assert.equal(reading.x, p.x);
  assert.equal(source.x, p.x);
});

test("a keyboard eating half the window does not move the ink", () => {
  const p = makePoint(90, 500);
  const before = absolute(p, 1600);
  const after = absolute(p, 800);
  assert.equal(before.y, p.y);
  assert.equal(after.y, p.y);
});

test("a real lane change still reflows, because the text itself reflowed", () => {
  const p = makePoint(120, 300);
  const reflowed = projectResponsivePoint(p, {
    canvasWidth: 200,
    canvasHeight: 1800,
    frame: { left: 8, width: 180 },
    lineToCanvasY: () => NaN,
    allowLineAnchor: false,
  });
  // Narrow lane -> the absolute row no longer describes the same text, so the
  // ratio takes over.
  assert.notEqual(Math.round(reflowed.y * 1800), 300);
});

test("points without absolute coordinates keep the legacy ratio behaviour", () => {
  const legacy = { x: 0.4, y: 0.25, t: 1 };
  const projected = absolute(legacy, 1600);
  assert.equal(projected.x, 0.4);
  assert.equal(projected.y, 0.25);
});

test("the resolver no longer maps unanchored ink through an element box", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const start = src.indexOf("      } else {\n        // No element layout and no anchor");
  assert.ok(start > 0, "fallback projection branch missing");
  const body = src.slice(start, start + 800);
  assert.match(body, /allowLineAnchor: false/);
});
