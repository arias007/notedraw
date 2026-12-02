import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The anchor hierarchy is the thing that prevents two systems from moving the
// same stroke. These assertions read the shipped source so the rule cannot be
// quietly dropped by a later edit.
const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

test("the authority resolver has no paragraph tier (it caused drift)", () => {
  const start = src.indexOf("strokeAnchorAuthority(stroke) {");
  assert.ok(start > 0, "authority resolver missing");
  const body = src.slice(start, src.indexOf("\n  }", start));
  assert.match(body, /charStart !== null \? "text" : "layout"/);
  assert.equal(/return "block"/.test(body), false, "a paragraph tier must not come back");
  assert.match(body, /return normalizeElementLayout\(stroke\.layout\) \? "layout" : "absolute"/);
});

test("layout projection stands down for text and paragraph anchors", () => {
  const at = src.indexOf("const authority = this.strokeAnchorAuthority(stroke);");
  assert.ok(at > 0);
  const after = src.slice(at, at + 1200);
  assert.match(after, /authority === "text" \|\| authority === "block"/);
  assert.match(after, /continue;/);
});

test("free ink is never repositioned by a paragraph pass", () => {
  assert.equal(/^\s*this\.restoreBlockAnchors\(\);/m.test(src), false,
    "restoreBlockAnchors must not be called from the pipeline");
});

test("text restore skips detached and degenerate anchors", () => {
  const start = src.indexOf("restoreTextHighlightAnchorsForOwners(ownerIds = null) {");
  const body = src.slice(start, start + 4200);
  assert.match(body, /anchor\.mode === "detached"/);
  assert.match(body, /anchor\.charStart !== null && anchor\.charEnd !== null/);
});

test("restoring never runs during a gesture", () => {
  const start = src.indexOf("restoreBlockAnchors() {");
  const body = src.slice(start, start + 900);
  assert.match(body, /this\.currentStroke \|\| this\.draggingStroke \|\| this\.resizingSelection/);
});

test("offscreen blocks are skipped instead of clamped", () => {
  const start = src.indexOf("applyTextHighlightAnchorRects(stroke, lineRects) {");
  const body = src.slice(start, start + 2200);
  // Both axes: a horizontally off-screen box used to slip through and collapse
  // the stroke onto x = 0.
  assert.match(body, /rect\.bottom >= canvasRect\.top - 4/);
  assert.match(body, /rect\.right >= canvasRect\.left - 4/);
  assert.match(body, /rect\.left <= canvasRect\.right \+ 4/);

  const blockStart = src.indexOf("restoreBlockAnchors() {");
  const blockBody = src.slice(blockStart, blockStart + 2600);
  assert.match(blockBody, /rect\.bottom < canvasRect\.top - 8 \|\| rect\.top > canvasRect\.bottom \+ 8/);
});

test("a failed bind is retried later instead of being dropped forever", () => {
  const start = src.indexOf("bindLegacyBlockAnchors() {");
  const body = src.slice(start, start + 2200);
  assert.match(body, /attempts\.get\(key\) \|\| 0\) >= 6/);
  assert.match(body, /attempts\.set\(item\.key, \(attempts\.get\(item\.key\) \|\| 0\) \+ 1\)/);
  assert.match(body, /if \(bound\.includes\(item\.index\)\) \{\s*attempts\.delete\(item\.key\)/);
});

test("an anchor only applies inside the note it was captured in", () => {
  const start = src.indexOf("restoreBlockAnchors() {");
  const body = src.slice(start, start + 2600);
  assert.match(body, /anchor\.path !== normalizeVaultPath\(this\.file\.path\)/);
});

test("scrolling no longer runs a paragraph bind pass", () => {
  assert.equal(/this\.scheduleBlockAnchorBind\(\);/.test(src), false);
});

test("binding never writes the drawing file from a layout pass", () => {
  // Saving here would come back as an external change, restart layout, bind
  // again — an endless reload loop. Persistence rides on real user edits.
  for (const marker of ["scheduleBlockAnchorBind(delay = 240) {"]) {
    const start = src.indexOf(marker);
    const body = src.slice(start, start + 1200);
    assert.equal(/scheduleDrawingSave/.test(body), false, `${marker} must not save`);
  }
  const legacyText = src.indexOf("if (this.bindLegacyTextHighlights()) {");
  const legacyBody = src.slice(legacyText, legacyText + 500);
  assert.equal(/scheduleDrawingSave/.test(legacyBody), false, "legacy text bind must not save");
});

test("restoring is not re-entrant", () => {
  const start = src.indexOf("restoreBlockAnchors() {");
  const body = src.slice(start, start + 700);
  assert.match(body, /if \(this\.blockAnchorRestoreDepth\) \{\s*return false;/);
  assert.match(src, /this\.blockAnchorRestoreDepth = \(this\.blockAnchorRestoreDepth \|\| 0\) \+ 1;/);
});
