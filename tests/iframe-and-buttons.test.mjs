import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

function fn(name, span = 2600) {
  const at = src.indexOf("\nfunction " + name + "(");
  assert.ok(at > 0, name + " missing");
  return src.slice(at, at + span);
}

// 笔记里内嵌的 iframe（B 站播放器、PDF 预览……）不是独立绘图表面。
// 之前它被当成一个 webview 表面，于是多出一个魔法棒，画布还固定在那个元素上，
// 涂鸦不跟笔记滚动。

test("iframes inside note content are not treated as drawing surfaces", () => {
  const body = fn("findWebviewSurfaces", 2600);
  assert.ok(body.includes("inNoteContent"), "must exclude note-embedded iframes");
  assert.ok(body.includes(".markdown-preview-view"));
  assert.ok(body.includes(".markdown-embed-content"));
  assert.ok(body.includes(".cm-editor"));
});

test("an iframe only counts when its own leaf is a web view", () => {
  const body = fn("findWebviewSurfaces", 3200);
  // 光排除 .markdown-preview-view 不够：内嵌播放器可能挂在别的容器里，
  // 于是给当前视图挂上了属于另一篇笔记的第二个魔法棒。
  assert.ok(body.includes("WEBVIEW_LEAF_TYPES"),
    "the decision must be based on the owning leaf type");
  assert.ok(body.includes("filter((element) => WEBVIEW_LEAF_TYPES.test(leafTypeOf(element)))"));
  assert.ok(body.includes("return !inNoteContent(element);"));
});

test("installing a surface button is idempotent", () => {
  const at = src.indexOf("  installSurfaceButton(controller) {");
  assert.ok(at > 0);
  const body = src.slice(at, at + 1800);
  assert.ok(body.includes("existingButton"), "must reuse an existing button");
  assert.ok(body.includes("stale.remove()"), "must drop leftovers in the same host");
});

test("duplicate surface buttons are pruned per view", () => {
  assert.ok(src.includes("pruneDuplicateSurfaceButtons()"),
    "a per-view de-duplication pass must exist");
  const at = src.indexOf("  pruneDuplicateSurfaceButtons() {");
  const body = src.slice(at, at + 1600);
  assert.ok(body.includes(".notedraw-webview-button, .notedraw-fallback-button"));
  assert.ok(body.includes("button.remove()"));
  // syncWebviewControllers 必须先清再建，否则每次重建都多一个。
  const sync = src.indexOf("  syncWebviewControllers() {");
  assert.ok(src.slice(sync, sync + 400).includes("this.pruneDuplicateSurfaceButtons()"));
});
