import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

// The collapse was measured, not guessed: the controller in the pane the user
// had just switched away from reported getBoundingClientRect() = 0×0, and it was
// still running geometry passes against that zero-sized surface. Every stroke
// became x = 0 and lost most of its samples. A surface that cannot be measured
// must not compute geometry at all.

test("a surface with a zero-sized canvas is not measurable", () => {
  const at = src.indexOf("  hasMeasurableSurface() {");
  assert.ok(at > 0, "hasMeasurableSurface missing");
  const body = src.slice(at, at + 900);
  assert.match(body, /if \(!rect \|\| rect\.width <= 1 \|\| rect\.height <= 1\) \{\s*return false;/);
  assert.match(body, /if \(!host \|\| host\.width <= 1\) \{\s*return false;/);
});

test("highlight restoration refuses to run on an invisible surface", () => {
  const at = src.indexOf("  restoreTextHighlightAnchorsForOwners(ownerIds = null) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 900);
  assert.match(body, /if \(!this\.hasMeasurableSurface\(\)\) \{/);
});

test("projection is frozen: it never repositions ink", () => {
  const at = src.indexOf("  initializeAndProjectResponsivePoints(context, signature, options = {}) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 1400);
  // 4.8.0 turns the whole pass into a no-op; the legacy body is kept but unused.
  assert.match(body, /FROZEN GEOMETRY/);
  assert.match(body, /project-skipped-frozen/);
  assert.match(body, /return true;/);
});

test("a pass may not gut a stroke's sampling", () => {
  const at = src.indexOf("  wouldDestroyStrokeSampling(stroke, nextPointCount) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 500);
  assert.match(body, /nextPointCount < Math\.max\(3, Math\.floor\(current \* 0\.5\)\)/);
});

test("the sampling guard runs before the geometry is committed", () => {
  const at = src.indexOf("if (this.wouldDestroyStrokeSampling(stroke, sampled.length)) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 300);
  assert.match(body, /return false;/);
});
