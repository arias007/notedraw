import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

// "1 就是 1，2 就是 2" — a coordinate that has been stored is not an estimate.
// The view switch used to move ink because a layout pass re-derived positions
// that were already known. These assertions make that impossible.

test("a stroke with absolute geometry is skipped by the projection loop", () => {
  const at = src.indexOf("// ★★★ Absolute coordinates are final.");
  assert.ok(at > 0, "the guard must exist in the projection loop");
  const body = src.slice(at, at + 900);
  assert.match(body, /this\.strokeHasAbsoluteGeometry\(stroke\)/);
  assert.match(body, /continue;/);
  // NoteFlow must stay exempt: it genuinely lives inside the Markdown flow.
  assert.match(body, /!normalizeNoteFlow\(stroke\?\.noteFlow\)/);
});

test("the absolute-geometry test requires every point", () => {
  const at = src.indexOf("  strokeHasAbsoluteGeometry(stroke) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 700);
  // docY alone is the authority; requiring docX too made this guard a no-op.
  assert.match(body, /!Number\.isFinite\(Number\(anchor\.docY\)\)/);
  assert.equal(/!Number\.isFinite\(Number\(anchor\.docX\)\)/.test(body), false);
  assert.match(body, /return false;/);
});

test("capture never re-derives an existing absolute position", () => {
  const at = src.indexOf("  captureResponsivePoint(point, context = this.getResponsiveLayoutContext()) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 1500);
  assert.match(body, /if \(Number\.isFinite\(Number\(anchor\?\.docY\)\)\) \{\s*return point;/);
});

test("element-box projection is not reached by absolute strokes", () => {
  // walkOut: the guard must come before projectElementPoints is called.
  const guard = src.indexOf("this.strokeHasAbsoluteGeometry(stroke)");
  const elementProject = src.indexOf("stroke.points = projectElementPoints(sourcePoints, layout, box, {");
  assert.ok(guard > 0 && elementProject > 0);
  assert.ok(guard < elementProject, "the guard must run before element projection");
});

test("lane-ratio placement is not reached by absolute points", () => {
  const coords = readFileSync(new URL("../src/layout-coordinates.mjs", import.meta.url), "utf8");
  const at = coords.indexOf("if (!Number.isFinite(lineAnchorY) && Number.isFinite(anchor.docY)) {");
  assert.ok(at > 0, "absolute coordinates must be returned before any ratio math");
  const body = coords.slice(at, at + 1200);
  assert.match(body, /x: clamp\(Number\.isFinite\(Number\(point\?\.x\)\)/);
  assert.match(body, /y: clamp\(Number\.isFinite\(Number\(point\?\.y\)\)/);
});
