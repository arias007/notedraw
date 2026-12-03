import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/notedraw-plugin.js", import.meta.url), "utf8");

function method(name, span = 2400) {
  const at = src.indexOf("\n  " + name + "(");
  assert.ok(at > 0, name + " missing");
  return src.slice(at, at + span);
}

// 渲染位置 = y * canvasHeight，所以 canvasHeight 就是分母。
// 分母一旦依赖「当前环境」，同一份绘图每次打开都会落在不同的行上 ——
// 用户看到的是「重启后整体偏移」「个别元素自己漂」。
//
// 规则：分母只来自绘图文件里的 documentHeight。

test("the render denominator comes from the drawing, not the environment", () => {
  const body = method("canvasHeight", 700);
  assert.ok(body.includes("this.drawingData?.documentHeight"));
  assert.ok(body.includes("return Math.round(stored)"));
});

test("a new drawing records its denominator once", () => {
  const body = method("resolveStableCanvasHeight", 1800);
  assert.ok(body.includes("this.drawingData.documentHeight = measured"));
  // 首帧测量与稳定帧测量差一点时沿用旧值，避免墨迹被挪一下。
  assert.ok(body.includes("previous < 0.06"));
});

test("the element-layout estimate no longer decides the height", () => {
  const at = src.indexOf("height = this.resolveStableCanvasHeight(measuredHeight);");
  assert.ok(at > 0, "resizeCanvas must use the stable resolver");
  const around = src.slice(Math.max(0, at - 1600), at);
  assert.equal(around.includes("estimateStableElementLayoutExtent("), false,
    "a per-load estimate makes the denominator differ between sessions");
});

test("pinch zoom is limited to the select tool, but panning is not", () => {
  const body = method("canChangeReadingZoom", 600);
  assert.ok(body.includes("this.toolMode !== TOOL_SELECT"));
  // 缩放门槛不能放回 canZoomReadingSurface：平移滚动也走 setReadingZoom，
  // 在那里拦截会让画笔工具下双指上下滑动失效。
  const base = method("canZoomReadingSurface", 260);
  assert.equal(base.includes("toolMode"), false,
    "canZoomReadingSurface must stay tool-agnostic");
});
