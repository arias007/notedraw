import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assembleHighlightPolyline, mergeLineRects } from "../src/text-highlight.mjs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

test("display math is scanned as its own line kind", () => {
  assert.match(src, /var MARKDOWN_MATH_SELECTOR = "\.math-block,\.math-display/);
  assert.match(src, /kind: "math"/);
  assert.match(src, /mathHint: mathElementText\(element\)/);
});

test("math elements are deduplicated to the outermost container", () => {
  assert.match(src, /element\.parentElement\?\.closest\?\.\(MARKDOWN_MATH_SELECTOR\)/);
});

test("a formula anchor is matched by the formula text itself", () => {
  assert.match(src, /const target = mathRects\.find\(\(rect\) => mathElementText\(rect\.element\) === anchor\.chars\)/);
});

test("a missing formula freezes the ink instead of re-anchoring", () => {
  const at = src.indexOf("mathRects.find(");
  assert.ok(at > 0, "math lookup missing");
  const after = src.slice(at - 200, at + 900);
  assert.match(after, /if \(!target\) \{/, "must handle a missing formula");
  assert.match(after, /continue;/, "and skip without touching the ink");
});
test("math anchors outrank layout projection", () => {
  const at = src.indexOf("strokeAnchorAuthority(stroke) {");
  const body = src.slice(at, at + 900);
  assert.match(body, /if \(textAnchor\.kind === "math"\) \{\s*return "text";/);
});

test("a formula is anchored on its middle, not a text baseline", () => {
  assert.match(src, /lineRect\.kind === "math" \? 0\.5 : 0\.58/);
  assert.match(src, /anchor\?\.kind === "math" \? 0\.5 : \(anchor\?\.baseline \?\? 0\.58\)/);
});

test("ink keeps its horizontal extent instead of being squeezed into the line", () => {
  // Clamping x to [lineLeft, lineRight] pulled strokes inward at every indent.
  const capture = src.slice(src.indexOf("captureTextHighlightAnchor(stroke, lineRect) {"), src.indexOf("captureTextHighlightAnchor(stroke, lineRect) {") + 6000);
  assert.equal(/clamp\(\(clamp\(clientX, lineRect\.left, lineRect\.right\)/.test(capture), false);
  const align = src.slice(src.indexOf("alignTextHighlightPoint(point, lineRect) {"), src.indexOf("alignTextHighlightPoint(point, lineRect) {") + 1200);
  assert.match(align, /x: clamp\(\(clientX - canvasRect\.left\)/);
  assert.equal(/clamp\(clientX, lineRect\.left, lineRect\.right\)/.test(align), false);
});

test("u ratios are allowed to exceed the line span", () => {
  assert.match(src, /clamp\(\(point\.x - lineRect\.left\) \/ Math\.max\(1, lineRect\.width\), -1\.5, 2\.5\)/);
  assert.match(src, /value\.u\.map\(\(item\) => clamp\(Number\(item\), -1\.5, 2\.5\)\)/);
});

test("a highlight over an indented line still spans the full drawn width", () => {
  // The band is built from the text boxes; nothing may shrink it back to the
  // line's own width.
  const points = assembleHighlightPolyline([
    { left: 120, right: 300, top: 100, bottom: 124 },
  ], 0.58);
  assert.deepEqual(points.map((p) => Math.round(p.x)), [120, 300]);
});

test("mergeLineRects keeps the indent of each line instead of collapsing to one left edge", () => {
  const merged = mergeLineRects([
    { left: 40, right: 200, top: 100, bottom: 124 },
    { left: 100, right: 260, top: 130, bottom: 154 },
  ]);
  assert.equal(merged.length, 2);
  assert.equal(Math.round(merged[0].left), 40);
  assert.equal(Math.round(merged[1].left), 100);
});
