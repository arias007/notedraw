import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createResponsivePoint, projectResponsivePoint } from "../src/layout-coordinates.mjs";

// The flicker ("sometimes there, sometimes gone") came from a closed loop:
//   docY → canvas height → rendered y → docY
// The canvas height was estimated from the strokes' own layout boxes, and the
// absolute coordinate was written back from the rendered y. Every pass could
// change the numbers, so ink flipped in and out of the canvas window.
//
// The invariant that breaks the loop: projection is a pure function of the
// absolute position, so projecting twice gives the same answer for any height.

const frame = { left: 24, width: 312 };

function point(docX, docY, canvasHeight = 638) {
  return createResponsivePoint({
    canvasX: docX, canvasY: docY, canvasWidth: 360, canvasHeight, frame, time: 1,
  });
}

function project(p, canvasHeight, canvasWidth = 360) {
  return projectResponsivePoint(p, {
    canvasWidth, canvasHeight, frame, lineToCanvasY: () => NaN, allowLineAnchor: false,
  });
}

test("projection is idempotent: same input, same height, same output", () => {
  const p = point(150, 420);
  const a = project(p, 1200);
  const b = project(p, 1200);
  assert.deepEqual(a.x, b.x);
  assert.deepEqual(a.y, b.y);
});

test("re-projecting a rendered point does not move it", () => {
  let p = point(150, 420);
  const initialY = p.y;
  for (let i = 0; i < 5; i++) {
    const rendered = project(p, 1900);
    // Feeding the rendered geometry back must be a fixed point, otherwise every
    // layout pass would nudge the ink.
    p = { ...rendered, anchor: rendered.anchor };
    // Under the freeze design the stored y is itself the invariant.
    assert.equal(p.y, initialY, `pass ${i} drifted from ${initialY} to ${p.y}`);
  }
});

test("a stroke keeps the same stored y across many heights", () => {
  const p = point(100, 1500);
  const ys = [1600, 2400, 6000, 3000, 1600].map((h) => project(p, h).y);
  assert.deepEqual(ys, [p.y, p.y, p.y, p.y, p.y]);
});

test("the denominator never comes from the window", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const at = src.indexOf("deriveCanvasDocumentHeight(width, extentFrame, domHeight) {");
  assert.ok(at > 0, "the denominator must live in one place");
  const body = src.slice(at, at + 1800);
  // 4.8.4: docY / y is not used either — the two fields can come from different
  // sessions, so their ratio is not the height `y` was normalised against.
  assert.match(body, /const persisted = Number\(this\.drawingData\?\.documentHeight\);/);
  assert.equal(/derived = ratios/.test(body), false);
});

test("the denominator stays stable across passes", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const at = src.indexOf("deriveCanvasDocumentHeight(width, extentFrame, domHeight) {");
  const body = src.slice(at, at + 1800);
  // 4.8.2: the denominator is a pure function of the drawing — stored in the
  // file when possible, otherwise derived from the points. No window input, no
  // monotone lock, so the same data always produces the same value.
  assert.match(body, /const persisted = Number\(this\.drawingData\?\.documentHeight\);/);
  assert.match(body, /return Math\.round\(persisted\);/);
  assert.equal(/Math\.max\(previous, resolved\)/.test(body), false);
});

test("absolute coordinates are never written back from a rendered y", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  assert.equal(/const docY = clamp\(Number\(point\.y\) \* height/.test(src), false,
    "writing docY from point.y * canvasHeight closes the loop again");
  assert.equal(/refreshPointDocAnchors/.test(src), false, "the ratio writer must be gone");
});

test("a DOM measurement writes absolute coordinates", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const start = src.indexOf("writeAbsoluteAnchor(point, docX, docY, frameWidth, frameLeft) {");
  assert.ok(start > 0);
  const body = src.slice(start, start + 700);
  assert.match(body, /docY: clamp\(Number\(docY\)/);
  assert.match(body, /docWidth: width/);
});

test("the fallback that skips scaling keeps absolute points untouched", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const start = src.indexOf("const preserve = (points) =>");
  const body = src.slice(start, start + 800);
  assert.match(body, /if \(Number\.isFinite\(Number\(point\?\.anchor\?\.docY\)\)\) \{\s*return point;/);
});
