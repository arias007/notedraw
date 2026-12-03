#!/usr/bin/env python3
"""在 4.1.3 基线上加最小稳定性补丁。每处断言恰好命中一次。

原则：只做「不许自己变」，不动任何坐标数学。
1. 冻结自动投影          —— 位置只由绘制/拖动/缩放决定
2. 冻结文字高亮自动跟随  —— 不再按猜测的行重算几何
3. 禁止自动删除笔迹      —— 文字改动不再悄悄删掉高亮
4. 写盘前拒绝毁坏快照    —— 点数骤减 / 整体挤在左边缘就不落盘
"""
import sys

PATH = "/var/minis/shared/notedraw/src/notedraw-plugin.js"
src = open(PATH, encoding="utf-8").read()

PATCHES = []


def patch(name, old, new):
    PATCHES.append((name, old, new))


# ── 1. 冻结自动投影 ────────────────────────────────────────────────────────
patch(
    "freeze-projection",
    """  initializeAndProjectResponsivePoints(context, signature, options = {}) {
    if (this.viewportZoomProjectionLock && this.responsivePointsInitialized) {""",
    """  initializeAndProjectResponsivePoints(context, signature, options = {}) {
    // ★★★ 冻结几何：任何布局 pass 都不许重算笔迹位置。
    //
    // 笔迹按 `y * canvasHeight()` 绘制，而 y 是画布高度的比例值。只要某一轮
    // 用「还没稳定的测量」重算过 y，画面就会移位、并且被写回磁盘固化下来 ——
    // 这是「重开/换视图后自己变」的唯一来源。
    //
    // 现在只有在用户画、拖、缩放时才会写位置（那些路径不经过这里）。
    this.responsivePointsInitialized = true;
    this.responsiveLayoutSignature = signature;
    this.responsiveProjectionPending = null;
    this.lastProjectedContentWidth = Number(context?.frame?.width) || this.lastProjectedContentWidth;
    return true;
  }
  initializeAndProjectResponsivePointsUnfrozen(context, signature, options = {}) {
    if (this.viewportZoomProjectionLock && this.responsivePointsInitialized) {""",
)

# ── 2. 冻结文字高亮自动跟随 ────────────────────────────────────────────────
patch(
    "freeze-text-highlight-restore",
    """  restoreTextHighlightAnchors() {
    return this.restoreTextHighlightAnchorsForOwners(null);
  }""",
    """  restoreTextHighlightAnchors() {
    // ★ 冻结：高亮保持已存的几何。原先它会按「猜到的行」重算整条笔迹，
    // 猜错就把笔迹压扁或推到左边缘 —— 已完成的涂鸦被自动改坏。
    return false;
  }""",
)

# ── 3. 禁止自动删除笔迹 ────────────────────────────────────────────────────
patch(
    "no-auto-delete",
    """  scheduleDeletedTextHighlightPrune() {
    if (!this.noteFlowMarkdownAnnotationComplete || this.deletedTextHighlightPruneTimer !== null || !this.file) {
      return;
    }""",
    """  scheduleDeletedTextHighlightPrune() {
    // ★ 永不自动删除用户的笔迹。原先当高亮覆盖的文字被改掉时会自动删掉这条
    // 高亮并写盘，造成「涂鸦自己消失」。失去文字的高亮就留在原地，只由用户
    // 手动删除。
    return;
    // eslint-disable-next-line no-unreachable -- kept for reference only
    if (!this.noteFlowMarkdownAnnotationComplete || this.deletedTextHighlightPruneTimer !== null || !this.file) {
      return;
    }""",
)

# ── 4. 写盘前拒绝毁坏快照 ──────────────────────────────────────────────────
patch(
    "reject-wrecked-save",
    """      this.drawingStateCache.set(path, canonical);
      const lastEntry = request.entries[request.entries.length - 1];""",
    """      // ★ 落盘前先验证：点数骤减、或绝大多数笔迹挤在左边缘，说明这份快照
      // 是某次坏测量算出来的。宁可保留上一版，也不把毁掉的图存下来。
      const wrecked = this.describeWreckedDrawing(path, canonical);
      if (wrecked) {
        console.warn(`[${PLUGIN_ID}] refused to save a wrecked drawing (${wrecked})`);
        return;
      }
      this.drawingStateCache.set(path, canonical);
      const lastEntry = request.entries[request.entries.length - 1];""",
)

patch(
    "reject-wrecked-helper",
    """  async flushDrawingSave(path) {""",
    """  // 这份快照相对上一版是否已经毁坏？返回原因字符串表示应当拒绝写入。
  describeWreckedDrawing(storageKey, data) {
    const strokes = Array.isArray(data?.strokes) ? data.strokes : [];
    const pointCount = strokes.reduce((sum, stroke) => sum + (stroke?.points?.length || 0), 0);
    const collapsed = strokes.filter((stroke) => {
      const points = stroke?.points || [];
      if (points.length < 2) {
        return false;
      }
      const xs = points.map((point) => Number(point.x) || 0);
      return Math.max(...xs) - Math.min(...xs) < 0.01 && Math.min(...xs) < 0.05;
    }).length;
    const previous = this.lastSavedDrawingProfile;
    const profile = { forKey: storageKey, pointCount, strokes: strokes.length };
    if (!previous || previous.forKey !== storageKey) {
      this.lastSavedDrawingProfile = profile;
      // 第一次写入没有基线，只做结构性判断。
      if (strokes.length >= 3 && collapsed >= Math.ceil(strokes.length * 0.5)) {
        return `${collapsed}/${strokes.length} strokes collapsed onto the left edge`;
      }
      if (strokes.length >= 3 && pointCount < 50) {
        return `only ${pointCount} points across ${strokes.length} strokes`;
      }
      return "";
    }
    if (previous.pointCount >= 50 && pointCount < previous.pointCount * 0.6) {
      return `point count dropped ${previous.pointCount} -> ${pointCount}`;
    }
    if (strokes.length === previous.strokes && collapsed >= Math.ceil(strokes.length * 0.4)) {
      return `${collapsed}/${strokes.length} strokes collapsed onto the left edge`;
    }
    this.lastSavedDrawingProfile = profile;
    return "";
  }
  async flushDrawingSave(path) {""",
)


for name, old, new in PATCHES:
    count = src.count(old)
    if count != 1:
        print(f"FAIL {name}: matched {count} times, expected 1")
        sys.exit(1)
    src = src.replace(old, new, 1)

open(PATH, "w", encoding="utf-8").write(src)
print("applied %d patches" % len(PATCHES))
