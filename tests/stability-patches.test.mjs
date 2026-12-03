import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

// 4.1.3 is the reference implementation for interaction: selection, in-place
// editing and double-tap protection all work there. The only thing it needed was
// stability — nothing may reposition or delete a finished drawing on its own.
//
// These assertions lock the four patches that were added on top of 4.1.3. They
// are the whole delta, so if someone removes one the drawings start moving again.

test("automatic projection is frozen", () => {
  const at = src.indexOf("  initializeAndProjectResponsivePoints(context, signature, options = {}) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 1200);
  assert.match(body, /冻结几何/);
  assert.match(body, /this\.responsivePointsInitialized = true;/);
  assert.match(body, /return true;/);
  // The original implementation must still exist under its renamed form, so the
  // frozen entry point cannot silently diverge from it.
  assert.ok(src.indexOf("initializeAndProjectResponsivePointsUnfrozen(") > 0);
});

test("text highlights no longer re-derive their geometry", () => {
  const at = src.indexOf("  restoreTextHighlightAnchors() {");
  assert.ok(at > 0);
  const body = src.slice(at, src.indexOf("\n  }", at));
  assert.match(body, /return false;/);
  assert.equal(/restoreTextHighlightAnchorsForOwners/.test(body), false,
    "the automatic follow-the-text pass must stay disabled");
});

test("strokes are never pruned automatically", () => {
  const at = src.indexOf("  scheduleDeletedTextHighlightPrune() {");
  assert.ok(at > 0);
  const body = src.slice(at, src.indexOf("\n  }", at));
  assert.match(body, /return;/);
  assert.ok(src.indexOf("scheduleDeletedTextHighlightPruneUnfrozen(") > 0,
    "the original prune logic is kept for reference");
});

test("a wrecked snapshot is refused before it reaches the cache or the disk", () => {
  const at = src.indexOf("  describeWreckedDrawing(storageKey, data) {");
  assert.ok(at > 0, "the guard must exist");
  const body = src.slice(at, at + 2200);
  assert.match(body, /pointCount < previous\.pointCount \* 0\.6/);
  assert.match(body, /collapsed onto the left edge/);

  const flush = src.indexOf("const wrecked = this.describeWreckedDrawing(path, canonical);");
  assert.ok(flush > 0, "flushDrawingSave must consult the guard");
  const tail = src.slice(flush, flush + 400);
  assert.match(tail, /if \(wrecked\) \{/);
  assert.match(tail, /return;/);
  // The guard has to run BEFORE the cache is written, otherwise a mangled
  // snapshot poisons every later read (that is what survived restarts before).
  const cacheWrite = src.indexOf("this.drawingStateCache.set(path, canonical);", flush);
  assert.ok(cacheWrite > flush, "the guard must precede the cache write");
});

test("no lone eslint directives (community review rejects them)", () => {
  const directives = src.match(/eslint-(disable|enable)/g) || [];
  // Exactly the documented, paired TypeScript-interop pair is allowed.
  assert.equal(directives.length, 2);
  assert.match(src, /eslint-disable @typescript-eslint\/no-unsafe-assignment[\s\S]*-- /);
});
