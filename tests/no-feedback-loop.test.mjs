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
  for (let i = 0; i < 5; i++) {
    const rendered = project(p, 1900);
    // Feeding the rendered geometry back must be a fixed point, otherwise every
    // layout pass would nudge the ink.
    p = { ...rendered, anchor: rendered.anchor };
    assert.equal(Math.round(p.y * 1900), 420, `pass ${i} drifted to ${p.y * 1900}`);
  }
});

test("a stroke stays in the same document row across many heights", () => {
  const p = point(100, 1500);
  const rows = [1600, 2400, 6000, 3000, 1600].map((h) => Math.round(project(p, h).y * h));
  assert.deepEqual(rows, [1500, 1500, 1500, 1500, 1500]);
});

test("the canvas height is not derived from stroke layout boxes", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const start = src.indexOf("const domHeight = measuredHeight;");
  assert.ok(start > 0, "high-water height block missing");
  const body = src.slice(start, start + 900);
  assert.equal(/estimateStableElementLayoutExtent/.test(body), false,
    "height must not be estimated from stroke layout again");
  assert.match(body, /this\.canvasDocumentHighWater/);
});

test("the canvas height only grows, so it cannot oscillate", () => {
  const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");
  const start = src.indexOf("const domHeight = measuredHeight;");
  const body = src.slice(start, start + 900);
  assert.match(body, /Math\.max\(this\.canvasDocumentHighWater \|\| 0, maxDocY \+ extentPad\)/);
  assert.match(body, /this\.canvasDocumentHighWater = highWater;/);
  assert.match(body, /height = Math\.max\(domHeight, Math\.ceil\(highWater\)\)/);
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
