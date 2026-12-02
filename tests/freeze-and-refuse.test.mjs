import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

// The plugin destroyed real drawings twice by trusting an automatic pass. These
// assertions make that structurally impossible: automatic passes may not run,
// and a wrecked snapshot may not reach the disk.

test("automatic highlight restoration is frozen unconditionally", () => {
  const at = src.indexOf("  restoreTextHighlightAnchors() {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 1200);
  // 4.8.0: no automatic repositioning at all. The first statement must bail out.
  const firstReturn = body.indexOf("return false;");
  const firstCondition = body.indexOf("if (");
  assert.ok(firstReturn > 0, "must return early");
  assert.ok(firstCondition < 0 || firstReturn < firstCondition + 200);
  assert.match(body, /Frozen since 4\.8\.0: a highlight keeps its stored geometry/);
  // No lint-suppression directives may return: the community reviewer rejects
  // undeclared ones, and dead code should be deleted rather than silenced.
  assert.equal(/eslint-disable/.test(body), false);
});

test("the text-change flag comes from the source revision, not a layout pass", () => {
  const hits = src.match(/this\.textChangeAuthoritative = Boolean\(data\?\._notedrawTextChanged\)/g) || [];
  assert.ok(hits.length >= 1, "the flag must be set from the stored revision comparison");
});

test("a snapshot that lost most of its points is refused", () => {
  const at = src.indexOf("  rejectWreckedDrawing(storageKey, data) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 2200);
  assert.match(body, /pointCount < previous\.pointCount \* 0\.5/);
  assert.match(body, /return `point count dropped/);
});

test("a snapshot whose strokes collapsed onto the left edge is refused", () => {
  const at = src.indexOf("  rejectWreckedDrawing(storageKey, data) {");
  const body = src.slice(at, at + 2200);
  assert.match(body, /Math\.max\(\.\.\.xs\) - Math\.min\(\.\.\.xs\) < 0\.01/);
  assert.match(body, /collapsed onto the left edge/);
});

test("the save path consults the guard before writing", () => {
  const at = src.indexOf("      const rejection = this.rejectWreckedDrawing(path, compacted);");
  assert.ok(at > 0, "flushDrawingSave must run the guard");
  const body = src.slice(at, at + 900);
  assert.match(body, /if \(rejection\) \{/);
  assert.match(body, /return;/);
});

test("loading a drawing records the good baseline", () => {
  const at = src.indexOf("Baseline for the wrecked-drawing guard");
  assert.ok(at > 0, "the load path must establish a baseline");
  const body = src.slice(at, at + 900);
  assert.match(body, /pointCount: loadedStrokes\.reduce/);
  assert.match(body, /_for: this\.plugin\.drawingStorageKey\(file\)/);
});
