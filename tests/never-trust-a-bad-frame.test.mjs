import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

function method(name, span = 2200) {
  const start = src.indexOf(`\n  ${name}(`);
  assert.ok(start > 0, `${name} missing`);
  return src.slice(start, start + span);
}

// Two releases destroyed real drawings by trusting a measurement. These
// assertions pin the "never trust an implausible frame" rule.

test("a width-only anchor is never re-derived from a line box", () => {
  const start = src.indexOf("// ── v1 fallback: drawings made before character anchors existed ───────");
  assert.ok(start > 0, "v1 branch missing");
  const body = src.slice(start, start + 900);
  assert.match(body, /continue;/, "the v1 path must bail out before touching geometry");
  assert.match(body, /not enough identity to re-derive geometry/);
});

test("automatic v1 to v2 upgrading is disabled", () => {
  const at = src.indexOf("this.bindLegacyTextHighlights()");
  assert.equal(at, -1, "automatic upgrading rewrote geometry from a guessed match");
});

test("a characterless anchor still passes the geometric check", () => {
  const at = src.indexOf("isMeasuredHighlightPlausible(stroke, lineRects) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 2600);
  assert.match(body, /return this\.isMeasuredSpanCloseToStroke\(stroke, lineRects\);/);
});

test("the characterless check is strict", () => {
  const body = method("isMeasuredSpanCloseToStroke", 2400);
  assert.match(body, /lineHeight \* 1\.6/, "vertical tolerance must be about a line");
  assert.match(body, /\(currentRight - currentLeft\) \* 0\.5/, "horizontal tolerance must be proportional");
});

test("a quarter-size lane jump is treated as a bad frame", () => {
  const body = method("getResponsiveLayoutContext", 2600);
  assert.match(body, /if \(ratio < 0\.75 \|\| ratio > 1\.33\) \{/);
  assert.match(body, /width: previousWidth/);
});

test("clamp never returns NaN", () => {
  const at = src.indexOf("function clamp(value, min, max) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 520);
  assert.match(body, /if \(!Number\.isFinite\(number\)\) \{/);
  assert.match(body, /return Number\.isFinite\(min\) \? min : 0;/);
});
