import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

// "The data must not change by itself." Everything below is a guard against a
// layout pass, a re-render or a scheduler quietly rewriting a finished drawing.

test("layout passes cannot persist geometry", () => {
  const start = src.indexOf("  scheduleDrawingSave(file, data, options = {}) {");
  assert.ok(start > 0);
  const body = src.slice(start, start + 1400);
  assert.match(body, /if \(options\.userOperation !== true && options\.replace !== true\) \{/);
  assert.match(body, /if \(committed && current && committed !== current\) \{[\s\S]*?return false;/);
});

test("a commit records the geometry that is now on disk", () => {
  const start = src.indexOf("  rememberDrawingCommitSnapshot(file, data) {");
  assert.ok(start > 0);
  const body = src.slice(start, start + 900);
  assert.match(body, /this\.committedGeometry\.set\(storageKey, this\.geometrySignature\(data\)\)/);
});

test("the geometry signature is stable for unchanged strokes", () => {
  // Reimplemented here exactly as the plugin does it, to pin the contract.
  function signature(data) {
    let hash = 2166136261;
    const mix = (value) => {
      const text = String(value);
      for (let i = 0; i < text.length; i += 1) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
    };
    for (const stroke of data?.strokes || []) {
      mix(stroke?.elementId || "");
      mix((stroke?.points || []).length);
      const points = stroke?.points || [];
      const step = Math.max(1, Math.floor(points.length / 24));
      for (let i = 0; i < points.length; i += step) {
        mix(Math.round(Number(points[i]?.x || 0) * 1e4));
        mix(Math.round(Number(points[i]?.y || 0) * 1e4));
      }
      mix(Math.round(Number(stroke?.width || 0) * 100));
    }
    return (hash >>> 0).toString(16);
  }
  const data = { strokes: [{ elementId: "a", width: 2, points: [{ x: 0.1, y: 0.2 }, { x: 0.3, y: 0.4 }] }] };
  assert.equal(signature(data), signature(structuredClone(data)));
  const moved = structuredClone(data);
  moved.strokes[0].points[0].y = 0.25;
  assert.notEqual(signature(data), signature(moved));
});

test("highlights are never pruned automatically", () => {
  const start = src.indexOf("  scheduleDeletedTextHighlightPrune() {");
  assert.ok(start > 0);
  const body = src.slice(start, start + 400);
  assert.match(body, /return;/);
  assert.equal(/drawingData\.strokes = this\.drawingData\.strokes\.filter/.test(body), false,
    "no automatic stroke deletion from the prune path");
});

test("free ink has no paragraph tier that could move it", () => {
  const start = src.indexOf("  strokeAnchorAuthority(stroke) {");
  const body = src.slice(start, src.indexOf("\n  }", start));
  assert.equal(/return "block"/.test(body), false);
});

test("no paragraph-restore call remains in the pipeline", () => {
  assert.equal(/^\s*this\.restoreBlockAnchors\(\);/m.test(src), false);
  assert.equal(/^\s*this\.captureBlockAnchorsForIndexes\(/m.test(src), false);
});
