import assert from "node:assert/strict";
import test from "node:test";

import {
  RESPONSIVE_POINT_BASIS,
  constrainWideContentFrame,
  createResponsivePoint,
  mapClientPointToCanvas,
  mapResizeClientDeltaToPoint,
  normalizeResponsiveAnchor,
  projectResponsivePoint
} from "../src/layout-coordinates.mjs";

test("selection resize starts at the real corner and follows bounded client movement", () => {
  const options = {
    startClient: { x: 875, y: 625 },
    corner: { x: 0.8, y: 0.5 },
    geometry: {
      rect: { left: 100, top: 50, width: 800, height: 600 },
      canvasHeight: 2400,
      canvasRenderHeight: 600
    }
  };

  assert.deepEqual(mapResizeClientDeltaToPoint({ clientX: 875, clientY: 625 }, options), {
    x: 0.8,
    y: 0.5
  });
  assert.deepEqual(mapResizeClientDeltaToPoint({ clientX: 795, clientY: 565 }, options), {
    x: 0.7000000000000001,
    y: 0.475
  });
  assert.deepEqual(mapResizeClientDeltaToPoint({ clientX: 795, clientY: 900 }, options), {
    x: 0.7000000000000001,
    y: 0.5104166666666666
  });
});

test("a frozen pointer geometry prevents resize feedback when the live canvas grows", () => {
  const pointer = { clientX: 500, clientY: 650 };
  const initialGeometry = {
    rect: { left: 100, top: 50, width: 800, height: 600 },
    canvasWidth: 800,
    canvasHeight: 2400,
    canvasRenderHeight: 600,
    canvasWindowTop: 400
  };
  const initial = mapClientPointToCanvas(pointer, initialGeometry);
  const remappedWithGrowingCanvas = mapClientPointToCanvas(pointer, {
    ...initialGeometry,
    rect: { ...initialGeometry.rect, height: 900 },
    canvasHeight: 3600,
    canvasRenderHeight: 900
  });
  const remappedWithFrozenGeometry = mapClientPointToCanvas(pointer, initialGeometry);

  assert.deepEqual(initial, {
    canvasX: 400,
    canvasY: 1000,
    canvasWidth: 800,
    canvasHeight: 2400
  });
  assert.notDeepEqual(remappedWithGrowingCanvas, initial);
  assert.notEqual(
    remappedWithGrowingCanvas.canvasY / remappedWithGrowingCanvas.canvasHeight,
    initial.canvasY / initial.canvasHeight
  );
  assert.deepEqual(remappedWithFrozenGeometry, initial);
});

test("selection resize stays inside the frozen visible client bounds", () => {
  const options = {
    startClient: { x: 500, y: 500 },
    corner: { x: 0.5, y: 0.5 },
    geometry: {
      rect: { left: 0, top: 0, width: 1000, height: 2000 },
      canvasHeight: 4000,
      canvasRenderHeight: 2000
    },
    clientBounds: { left: 100, right: 900, top: 100, bottom: 700 }
  };

  assert.deepEqual(mapResizeClientDeltaToPoint({ clientX: 980, clientY: 1600 }, options), {
    x: 0.9,
    y: 0.55
  });
});

test("wide desktop surfaces keep a left-aligned Markdown lane instead of stretching into blank space", () => {
  assert.deepEqual(constrainWideContentFrame({
    surfaceWidth: 1440,
    contentLeft: 32,
    contentWidth: 1376
  }), {
    left: 32,
    width: 860,
    surfaceWidth: 1440
  });

  assert.deepEqual(constrainWideContentFrame({
    surfaceWidth: 1440,
    contentLeft: 360,
    contentWidth: 720
  }), {
    left: 360,
    width: 720,
    surfaceWidth: 1440
  });

  assert.equal(constrainWideContentFrame({
    surfaceWidth: 1440,
    contentLeft: 32,
    contentWidth: 1376
  }, { isMobile: true }).width, 1376);
});

test("content-relative x follows the Markdown lane from desktop to mobile", () => {
  const point = createResponsivePoint({
    canvasX: 540,
    canvasY: 600,
    canvasWidth: 1440,
    canvasHeight: 2400,
    frame: { left: 360, width: 720 },
    sourcePath: "Notes/example.md"
  });

  assert.equal(point.anchor.basis, RESPONSIVE_POINT_BASIS);
  assert.equal(point.anchor.x, 0.25);

  const projected = projectResponsivePoint(point, {
    canvasWidth: 392,
    canvasHeight: 1800,
    frame: { left: 16, width: 360 }
  });

  // Under the frozen contract the stored position is returned untouched: a
  // ratio must never re-derive what the user already placed.
  assert.equal(projected.x, point.x);
  assert.equal(projected.y, point.y);
});

test("Markdown line anchors override incompatible reading and source heights", () => {
  const point = createResponsivePoint({
    canvasX: 200,
    canvasY: 1200,
    canvasWidth: 800,
    canvasHeight: 4000,
    frame: { left: 100, width: 600 },
    sourcePath: "Notes/example.md",
    linePosition: 18.5
  });

  const projected = projectResponsivePoint(point, {
    canvasWidth: 700,
    canvasHeight: 2200,
    frame: { left: 50, width: 600 },
    lineToCanvasY: (path, line) => path === "Notes/example.md" && line === 18.5 ? 480 : NaN
  });

  assert.ok(Math.abs(projected.y * 2200 - 480) < 0.001);
});

test("legacy points remain valid when no responsive anchor exists", () => {
  const projected = projectResponsivePoint({ x: 0.4, y: 0.6, t: 1 }, {
    canvasWidth: 400,
    canvasHeight: 800,
    frame: { left: 20, width: 360 }
  });

  assert.deepEqual(projected, { x: 0.4, y: 0.6, t: 1 });
});

test("malformed anchors are normalized without escaping the supported lane", () => {
  assert.deepEqual(normalizeResponsiveAnchor({
    basis: RESPONSIVE_POINT_BASIS,
    x: 9,
    y: -2,
    path: 12,
    line: -1
  }), {
    v: 1,
    basis: RESPONSIVE_POINT_BASIS,
    x: 2,
    y: 0,
    path: "",
    line: null,
    lineConfidence: null,
    offsetY: 0,
    docX: null,
    docY: null,
    docWidth: null
  });
});

test("line-relative pixel offsets keep note-flow drawings stable when Markdown gains space", () => {
  const point = createResponsivePoint({
    canvasX: 220,
    canvasY: 760,
    canvasWidth: 800,
    canvasHeight: 2400,
    frame: { left: 100, width: 600 },
    sourcePath: "Notes/example.md",
    linePosition: 12.999999,
    lineConfidence: 1,
    lineOffsetY: 84
  });

  const projected = projectResponsivePoint(point, {
    canvasWidth: 800,
    canvasHeight: 2800,
    frame: { left: 100, width: 600 },
    lineToCanvasY: () => 676
  });

  assert.ok(Math.abs(projected.y * 2800 - 760) < 0.001);
});

test("missing line anchors remain null instead of becoming line zero", () => {
  const point = createResponsivePoint({
    canvasX: 200,
    canvasY: 600,
    canvasWidth: 400,
    canvasHeight: 1000,
    frame: { left: 20, width: 360 },
    sourcePath: "Notes/example.md",
    linePosition: null
  });

  assert.equal(point.anchor.line, null);
  assert.equal(normalizeResponsiveAnchor(point.anchor).line, null);

  const projected = projectResponsivePoint(point, {
    canvasWidth: 400,
    canvasHeight: 1000,
    frame: { left: 20, width: 360 },
    lineToCanvasY: () => 20
  });

  assert.equal(projected.y, 0.6);
});

test("legacy false line-zero anchors do not jump from the middle to the top", () => {
  const projected = projectResponsivePoint({
    x: 0.5,
    y: 0.6,
    anchor: {
      basis: RESPONSIVE_POINT_BASIS,
      x: 0.5,
      y: 0.6,
      path: "Notes/example.md",
      line: 0
    }
  }, {
    canvasWidth: 400,
    canvasHeight: 1000,
    frame: { left: 20, width: 360 },
    lineToCanvasY: () => 20
  });

  assert.equal(projected.y, 0.6);
});

test("legacy false line-zero anchors stay relative even when a short view makes line zero look nearby", () => {
  const projected = projectResponsivePoint({
    x: 0.5,
    y: 0.18,
    anchor: {
      basis: RESPONSIVE_POINT_BASIS,
      x: 0.5,
      y: 0.18,
      path: "Notes/example.md",
      line: 0
    }
  }, {
    canvasWidth: 400,
    canvasHeight: 1000,
    frame: { left: 20, width: 360 },
    lineToCanvasY: () => 175
  });

  assert.equal(projected.y, 0.18);
});

test("real first-line anchors still follow the first rendered line", () => {
  const projected = projectResponsivePoint({
    x: 0.5,
    y: 0.03,
    anchor: {
      basis: RESPONSIVE_POINT_BASIS,
      x: 0.5,
      y: 0.03,
      path: "Notes/example.md",
      line: 0
    }
  }, {
    canvasWidth: 400,
    canvasHeight: 1000,
    frame: { left: 20, width: 360 },
    lineToCanvasY: () => 20
  });

  assert.equal(projected.y, 0.02);
});

test("legacy fractional first-line anchors cannot pull middle-page elements together", () => {
  const projected = projectResponsivePoint({
    x: 0.5,
    y: 0.45,
    anchor: {
      basis: RESPONSIVE_POINT_BASIS,
      x: 0.5,
      y: 0.45,
      path: "Notes/example.md",
      line: 0.999999
    }
  }, {
    canvasWidth: 400,
    canvasHeight: 3000,
    frame: { left: 20, width: 360 },
    lineToCanvasY: () => 1700
  });

  assert.equal(projected.y, 0.45);
});

test("real Markdown line anchors may move farther than document-relative height across views", () => {
  const projected = projectResponsivePoint({
    x: 0.5,
    y: 0.42,
    anchor: {
      basis: RESPONSIVE_POINT_BASIS,
      x: 0.5,
      y: 0.42,
      path: "Notes/example.md",
      line: 42.4
    }
  }, {
    canvasWidth: 400,
    canvasHeight: 3000,
    frame: { left: 20, width: 360 },
    lineToCanvasY: () => 2050
  });

  assert.equal(projected.y, 2050 / 3000);
});

test("high-confidence captured line anchors can use end-clamped fractional lines", () => {
  const projected = projectResponsivePoint({
    x: 0.5,
    y: 0.42,
    anchor: {
      basis: RESPONSIVE_POINT_BASIS,
      x: 0.5,
      y: 0.42,
      path: "Notes/example.md",
      line: 42.999999,
      lineConfidence: 1
    }
  }, {
    canvasWidth: 400,
    canvasHeight: 3000,
    frame: { left: 20, width: 360 },
    lineToCanvasY: () => 2050
  });

  assert.equal(projected.y, 2050 / 3000);
});
