import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

// The user's finished geometry is the highest authority. Every automatic pass
// may compute a position, but a pass that moves ink far from what the user last
// saw must be discarded — that is what stops "it collapsed to the left and
// vanished" from ever reaching the screen again.

function controllerMethod(name, span = 2400) {
  const start = src.indexOf(`\n  ${name}(`);
  assert.ok(start > 0, `${name} missing`);
  return src.slice(start, start + span);
}

test("a persisted snapshot is taken when a drawing loads", () => {
  const load = src.indexOf("      this.drawingData = data;\n      this.rememberAllPersistedGeometry();");
  assert.ok(load > 0, "load must snapshot the parsed geometry");
});

test("a user commit refreshes the snapshot", () => {
  const start = src.indexOf("if (options.userOperation === true || options.replace === true) {");
  const body = src.slice(start, start + 1200);
  assert.match(body, /controller\.rememberAllPersistedGeometry\(\)/);
});

test("the projection pipeline reconciles against the snapshot", () => {
  const at = src.indexOf("// ★ Last line of defence");
  assert.ok(at > 0, "reconcile must run at the end of the projection pass");
  const body = src.slice(at, at + 700);
  assert.match(body, /reconcileAgainstPersistedGeometry\(\)/);
});

test("implausible automatic movement is rolled back to the snapshot", () => {
  const body = controllerMethod("reconcileAgainstPersistedGeometry", 2600);
  assert.match(body, /const toleranceY = Math\.max\(320, height \* 0\.12\)/);
  assert.match(body, /const toleranceX = 48/);
  assert.match(body, /if \(maxShift > toleranceY \|\| maxShiftX > toleranceX\) \{/);
  assert.match(body, /stroke\.points = saved\.map/);
});

test("the geometry snapshot keys are unique per stroke", () => {
  const at = src.indexOf("function persistedGeometryKey(");
  assert.ok(at > 0);
  const body = src.slice(at, at + 400);
  assert.match(body, /return elementId \|\| layoutId \|\| `index:\$\{index\}`/);
});

test("a highlight measurement must land near the existing ink", () => {
  const body = controllerMethod("isHighlightGeometryPlausible", 2200);
  assert.match(body, /const limitY = Math\.max\(48, lineHeight \* 4\)/);
  assert.match(body, /if \(Math\.abs\(b\.left - a\.left\) > limitX/);
});

test("offscreen targets are rejected on both axes", () => {
  const start = src.indexOf("const onScreen = lineRects.every(");
  assert.ok(start > 0);
  const body = src.slice(start, start + 420);
  assert.match(body, /rect\.right >= canvasRect\.left - 4/);
  assert.match(body, /rect\.left <= canvasRect\.right \+ 4/);
});
