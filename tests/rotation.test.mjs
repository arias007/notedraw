import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

function method(name, span = 1400) {
  // Match the definition (two-space indent), not a call site like this.foo(...)
  const start = src.indexOf(`\n  ${name}(`);
  assert.ok(start > 0, `${name} missing`);
  return src.slice(start, start + span);
}

test("an orientation flip is detected by aspect ratio, not by size", () => {
  const body = method("isOrientationFlip", 900);
  assert.match(body, /const before = prevW \/ prevH;/);
  assert.match(body, /const after = nextW \/ nextH;/);
  assert.match(body, /return ratio > 1\.6;/);
});

test("a rotation preserves absolute geometry instead of projecting", () => {
  const body = method("resizeCanvas", 20000);
  assert.match(body, /this\.isOrientationFlip\(previousCanvasWidth, previousCanvasHeight\)/);
  const at = body.indexOf("isOrientationFlip(previousCanvasWidth");
  assert.ok(at > 0);
  const branch = body.slice(at, at + 1200);
  assert.match(branch, /preserveAbsoluteStrokePlacement|scheduleOrientationRecapture/);
  assert.match(body, /scheduleOrientationRecapture/);
});

test("anchored ink keeps its absolute row instead of being rescaled", () => {
  const start = src.indexOf("const authority = this.strokeAnchorAuthority(stroke);");
  const body = src.slice(start, start + 1200);
  // Manual ratio scaling applied the resize twice and shrank the drawing.
  assert.equal(/point\.x \* prevW \/ Math\.max\(1, nextW\)/.test(body), false,
    "scaling here applied the resize twice and shrank drawings");
  // Instead the stored geometry is held as-is.
  assert.match(body, /allowLineAnchor: false/);
  assert.match(body, /projectResponsivePoint\(point, \{/);
});

test("character anchors do not require a source line number", () => {
  assert.match(src, /const anchorLineStart = Number\.isFinite\(lineRect\.lineStart\) \? lineRect\.lineStart : 0;/);
  const at = src.indexOf("function normalizeTextHighlightAnchor(value) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 2600);
  // The old guard `!Number.isFinite(lineStart)` rejected every anchor captured
  // on a paragraph without data-line; it must be gone.
  assert.equal(/!Number\.isFinite\(lineStart\)/.test(body), false);
  assert.match(body, /const safeLineStart = Number\.isFinite\(lineStart\) \? lineStart : 0;/);
});

test("a rotation re-captures the anchor basis once it settles", () => {
  const body = method("scheduleOrientationRecapture", 1200);
  assert.match(body, /captureResponsiveAnchorsForIndexes\(indexes\)/);
  assert.match(body, /this\.orientationRecaptureTimer/);
});
