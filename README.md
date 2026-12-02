# NoteDraw

NoteDraw is a plugin for editing rendered note text and drawing directly on notes.

It is built as a surface layer: the same drawing and text-edit logic works on Obsidian reading view, source view, embedded note previews, and supported webview surfaces.

## Demo

**Brushes — pen, watercolor and marker.** Stroke width follows your hand speed.

![NoteDraw brushes](gif/brushes.gif)

**Shapes — magnetic rectangles, circles and three-point arrows.**

![NoteDraw shapes](gif/shapes.gif)

**Text — edit rendered Markdown in place, then restyle it.**

![NoteDraw text editing](gif/text-edit.gif)

**Draw without the wand — your ink becomes part of the note.**

![NoteDraw without the magic wand](gif/wand-off.gif)

## Features

- Magic-wand header button for entering NoteDraw mode.
- In-place text editing in reading view.
- Source/edit view overlay using the same command entry.
- The original pen remains the default, with a separate speed-sensitive fountain pen that varies stroke width while keeping opacity stable.
- Reading view adds a note pen that uses fountain-pen dynamics while reserving clean Markdown flow space beneath the stroke.
- The original watercolor brush remains available, with text-aligned and auto-straight variants.
- Stroke selection, multi-select, movement, resize handles, and delete.
- Floating text, magnetic rectangles and circles, and three-point curved arrows.
- Text style toggles for bold, italic, underline, and boxed text.
- Text, rectangles, circles, and arrows are grouped under one Text and links section.
- Text and shape tools can select existing drawing elements before creating new ones.
- Text elements can be double-clicked to edit again, and text-panel style buttons apply to active rendered Markdown text when possible.
- Circular toolbar buttons sized for quick touch or mouse use.
- Palette changes recolor selected elements directly; without a selection, select mode keeps the palette closed.
- Selected elements can be copied and pasted across notes with styles, assets, layering, and bound connectors intact.
- The active tool, brush variant, text preset, zoom, color, width, opacity, and mind-map link choice persist across notes and restarts.
- Active pen and watercolor buttons use their current brush color as the button background.
- The palette has common color swatches plus an advanced color picker entry, and applies color changes to selected elements.
- Toolbar positioning stays below the Obsidian view header while scrolling.
- Lazy drawing-data loading to reduce note-open lag.
- Drawing files are keyed by a hash of the full note path, so notes whose
  names differ only in non-ASCII characters no longer share one drawing file.
- The draw tool keeps the canvas free of selection frames and resize handles;
  a press that misses the selected element releases it and draws in one gesture.
- Viewport-windowed canvas rendering with mobile pixel budgets for stable long-note performance.
- Inactive canvases stay out of the compositor, and stale view controllers are released on mode or file changes.
- Hidden Obsidian embed copies are not mounted, and offscreen embeds pause scroll-driven layout work until they approach the viewport.
- Runaway historical element coordinates are bounded and repaired instead of stretching a note to an unusable height.
- Responsive coordinates follow the Markdown content lane and nearby source lines across reading, source, desktop, and mobile layouts.
- Reading view uses non-reflowing visual zoom: original line breaks stay fixed, enlarged content can overflow horizontally, and two-axis panning keeps every NoteDraw layer aligned.
- Source/edit view keeps layout zoom, so text can reflow to the edited working width.
- Click-to-caret behavior inside active text blocks.
- Configurable drawing storage, with the plugin config folder remaining the default.
- Portable single-file sharing that keeps normal Markdown readable while embedding NoteDraw data and linked resources in a hidden block.
- Public API for scripts, other plugins, and AI agents.
- Drawings made inside embedded note previews are stored against the embedded note path, so opening that note shows the same layer.
- Embedded `![[Markdown notes]]` can be edited in place: direct editing in source view and the floating format toolbar in reading view.
- Webview surfaces get independent drawing files, so annotations do not bleed between pages.
- File-backed Canvas, PDF, image, database, and other workspace views retain their magic wand and drawing layer across internal rerenders.
- Imported images, videos, files, Markdown, and HTML can be placed as floating NoteDraw elements.
- Markdown files can be converted into rendered, editable NoteDraw mind maps with visible embeds, magnetically bound curved connectors, optional source-note updates, and source-note navigation.

## Storage

By default, new drawing files are stored here:

```text
<vault>/.obsidian/plugins/notedraw/drawings/
```

Drawing files are named after the note path plus a 64-bit hash of that path, for
example `nd-1a2b3c4d5e6f7g.json`. The hash is what keeps one note's ink from
appearing on another note: older builds derived the file name by replacing every
non-ASCII character with `_`, so `生活/身体/舞蹈.md` and `生活/身体/运动.md` both
became `____________.md.json` and shared a single drawing file. Names produced by
those builds are still read, but only when the JSON's own `sourcePath` names the
note being opened, and the data is copied to the new name on first access. The
old files are left in place.

The **NoteDraw data location** setting provides four choices:

- Plugin config folder (default): `<vault>/.obsidian/plugins/notedraw/drawings/`
- Current note folder / `notedraw`: `<note-folder>/notedraw/<note>.notedraw.json`
- Current note folder: `<note-folder>/<note>.notedraw.json`
- Current Markdown file: a hidden, compressed NoteDraw block appended to the note

Changing the setting preserves old data and copies the active note's current drawing into the selected location. NoteDraw can still read existing config-folder, embedded, and legacy data and uses the newest valid copy.

With the default config-folder mode, imported attachments are saved beside the current note. If enabled, NoteDraw appends only their hidden link metadata to the Markdown file so the attachments remain associated with the note. Drawing data and ordinary Markdown links stay out of the note.

**Share NoteDraw file** is available in the note menu and command palette. It creates a uniquely named `<note>.notedraw.md` copy containing the readable Markdown body plus a hidden portable bundle with the drawing layer, NoteDraw attachments, internal linked files, and reachable HTTP/HTTPS resources. NoteDraw opens that copy in Obsidian reading view and waits for its Markdown, resources, and drawing layer to render before opening system sharing. The source note and existing copies are never overwritten. Normal Markdown readers ignore the hidden block; NoteDraw restores it when the file is opened in a compatible Obsidian environment.

## Migration

Version `3.5.7` is the initial NoteDraw experiment and uses plugin id:

```text
notedraw
```

If an older local prototype folder exists, NoteDraw can read its previous drawing JSON files and copy them into the new `notedraw/drawings` folder on first access. The old files are not deleted.

## Manual Install

Download the three files from the latest release:

```text
https://github.com/arias007/notedraw/releases/latest/download/main.js
https://github.com/arias007/notedraw/releases/latest/download/manifest.json
https://github.com/arias007/notedraw/releases/latest/download/styles.css
```

Copy these files into:

```text
<vault>/.obsidian/plugins/notedraw/
```

Required files:

```text
main.js
manifest.json
styles.css
```

Then enable:

```text
Settings -> Community plugins -> Installed plugins -> NoteDraw
```

## Source Build

NoteDraw now keeps source code under `src/` and builds the Obsidian runtime file at the repository root.

```bash
npm install
npm run build
```

Build output:

```text
main.js
```

The release package still uses the standard Obsidian plugin layout:

```text
main.js
manifest.json
styles.css
```

The source tree keeps `extras/` for support-code images used at build time. Release builds embed those images into `main.js`, so the installed plugin does not require separate image files.

## Settings

The settings page currently includes:

- Default pen color, width, opacity.
- Default watercolor color, width, opacity.
- UI language.
- NoteDraw data location.
- Toolbar top offset.
- Long-press delay, tap tolerance, selection hit padding, and selected-element opacity.
- Stroke smoothing, input sampling, save compaction, and auto-save delay.
- Reset buttons for brush defaults and layout/interaction defaults.
- Debug log toggle for troubleshooting text targeting.
- Two fixed support QR codes shown from bundled assets with embedded fallback.

## Extension API

NoteDraw exposes a small API from the plugin instance:

```js
const api = app.plugins.plugins.notedraw.api;
```

For convenience, it is also exposed while the plugin is loaded:

```js
const api = window.NoteDraw;
```

Stable integration API (recommended for Cancip, scripts, and AI plugins):

```js
const noteDraw = api.v1;

noteDraw.apiVersion;       // "1.0"
noteDraw.capabilities;
noteDraw.listSurfaces();
await noteDraw.getState();
await noteDraw.activate({ tool: "edit-md" });
await noteDraw.toggle();
await noteDraw.setVisibility(true);
noteDraw.setTool("pen");
noteDraw.setTool({ tool: "draw", brush: "pen", variant: "fountain" });
noteDraw.setTool({ tool: "draw", brush: "watercolor", variant: "text-highlight" });
noteDraw.setBrush({ brush: "pen", variant: "fountain", color: "#e53935", width: 4, opacity: 0.9 });
noteDraw.setTextPreset("rectangle");
noteDraw.setZoom(1.25);
await noteDraw.selectElements({ ids: ["element-id"] });
await noteDraw.updateElements({ ids: ["element-id"], patch: { color: "#43a047", locked: true } });
await noteDraw.reorderElements({ ids: ["element-id"], direction: "front" });
await noteDraw.undo();
await noteDraw.readDrawings("Notes/example.md");
const bundle = await noteDraw.drawingData.read("Notes/example.md", {
  includeResources: true,
  includeMarkdownLinks: true
});
const hiddenBlock = await noteDraw.drawingData.serialize(bundle, { format: "block" });
const restoredBundle = await noteDraw.drawingData.parse(hiddenBlock);
await noteDraw.writeDrawings("Notes/example.md", drawingData);
await noteDraw.replaceText({
  path: "Notes/example.md",
  originalText: "old rendered text",
  editedText: "edited **Markdown** text"
});
await noteDraw.insertStroke("Notes/example.md", stroke);
await noteDraw.createElements({
  elements: generatedStrokes,
  surface: { owner: "cancip", id: "workbench" }
});
await noteDraw.highlightRegion({
  surface: { owner: "cancip", id: "workbench" },
  region: { basis: "surface-normalized", x: 0.1, y: 0.2, width: 0.4, height: 0.08 },
  page: 2
});
await noteDraw.insertInk({
  surface: { owner: "noteweb", id: "page" },
  region: { basis: "surface-pixel", x: 80, y: 120, width: 240, height: 90 },
  points: [{ x: 0, y: 0.1 }, { x: 1, y: 0.9 }],
  pointBasis: "region-normalized",
  noteFlow: true
});
await noteDraw.focusRegion({
  surface: { owner: "noteweb", id: "page" },
  region: { x: 0.25, y: 0.55, width: 0.2, height: 0.1 }
});
await noteDraw.updateSurfaceSource({
  owner: "cancip",
  id: "workbench",
  format: "docx",
  mediaType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  path: "Exports/example.docx"
});
const unsubscribe = noteDraw.on("markdown-changed", (event) => console.log(event));
await noteDraw.execute("set-tool", { tool: "select" });
```

`drawingData.read/parse/serialize` is the placement-neutral integration API for temporary exports. It only returns data and does not create, modify, move, or delete Vault files or change NoteDraw's storage setting. The calling plugin decides whether to embed the serialized block in a Markdown copy, save JSON beside a note, use a subfolder, or keep the result in memory. `parse` reads standard bundle objects, JSON, hidden blocks, and complete Markdown containing a hidden block. The older `writeDrawings` method remains available separately for integrations that explicitly intend to change NoteDraw data.

Region editing uses normalized surface coordinates by default. `surface-pixel` regions are converted using the registered surface size; ink points can be `region-normalized` to stay local to the selected region. Optional location fields (`page`, `slide`, `sheet`, `frame`, `layer`, `range`, and `sourceId`) are preserved for external editors. The advertised source formats are `html`, `web`, `pdf`, `docx`, `xlsx`, and `pptx`. `highlightRegion` creates a highlight stroke, `insertInk` creates a freehand or NoteFlow stroke, `focusRegion` delegates to the host viewport when available, and `updateSurfaceSource` changes the source identity without requiring Cancip or NoteWeb to know NoteDraw's storage layout.

Custom views from Cancip, NoteWeb, or another plugin can register their visible surface without copying NoteDraw internals:

~~~js
const surface = noteDraw.registerSurface({
  owner: "noteweb",
  id: "tab:" + leaf.id,
  host: webPageContainer,
  source: {
    kind: "url",
    url: currentUrl,
    title: documentTitle
  },
  capabilities: {
    drawing: true,
    textEditing: true,
    elements: true,
    attachments: true
  },
  viewport: {
    getZoom: () => browserZoom,
    setZoom: (zoom) => setBrowserZoom(zoom),
    getScroll: () => ({ left: webPageContainer.scrollLeft, top: webPageContainer.scrollTop }),
    onChange: (callback) => subscribeToViewport(callback)
  }
});

await surface.ready;
await surface.activate("draw");
await surface.execute([
  { op: "set-brush", brush: "watercolor", variant: "text-highlight", color: "#facc15" },
  { op: "insert-elements", elements: generatedStrokes }
]);

surface.destroy();
~~~

Registering the same owner and id again updates its source on the same host. Vault paths, normalized URLs, and virtual keys receive separate persistent drawing storage. The returned handle exposes surface-scoped drawing, text, element, clipboard, history, mind-map, zoom, event, refresh, and lifecycle operations without exposing NoteDraw's internal controller.

The structured methods cover surface state, visibility, tools, brush settings, text presets, element selection and mutation, layers, locking, note flow, history, clipboard, settings, imports, exports, and lifecycle events. `execute(action, options)` accepts a string, one structured action object, or an ordered action array, so Cancip and other agents do not depend on internal controller method names.

Magic-wand actions are maintained on Markdown, Canvas, PDF, image, Base/database, HTML/webview, and other supported main-workspace pages. State-backed plugin pages use a stable NoteDraw storage identity even when they do not expose a Vault file.

Obsidian's built-in global and local graph views remain native interactive surfaces: NoteDraw does not automatically wrap their canvases or input handlers. Plugins can still opt a custom region into NoteDraw explicitly through `api.v1.registerSurface()`.

The original top-level methods remain available for compatibility.

Example: read current note drawings.

```js
const file = app.workspace.getActiveFile();
const drawings = await app.plugins.plugins.notedraw.api.v1.readDrawings(file);
console.log(drawings.strokes.length);
```

Example: insert a stroke.

```js
const file = app.workspace.getActiveFile();
await app.plugins.plugins.notedraw.api.v1.insertStroke(file, {
  brush: "pen",
  color: "#e53935",
  width: 3,
  opacity: 1,
  points: [
    { x: 0.2, y: 0.2 },
    { x: 0.5, y: 0.35 },
    { x: 0.7, y: 0.6 }
  ]
});
```

Example: AI-assisted text replacement.

```js
const file = app.workspace.getActiveFile();
await app.plugins.plugins.notedraw.api.v1.replaceText({
  file,
  originalText: "old rendered text",
  editedText: "edited Markdown text"
});
```

## AI Editing

The API is intentionally plain JSON and string based so local AI agents can:

- Read drawing layers.
- Insert generated marks, highlights, or review strokes.
- Replace selected or matched text.
- Build higher-level commands such as summarize, rewrite, annotate, or highlight.

For safety, AI tools should read first, prepare a small patch, then write only the target note or drawing file.

## Web Surface Direction

NoteDraw is structured around controllers bound to visible note surfaces. That makes future support practical for:

- Obsidian reading view.
- Obsidian source/edit view.
- Obsidian Publish or web-like rendered note pages.
- External AI or browser automation that talks through the public API.

The current package focuses on the local Obsidian plugin runtime. The API and DOM controller split are the extension points for broader web support.

## Version

Current version: `4.3.0`.

### 4.3.0 — the drawing keeps still, and the data stops changing on its own

The previous releases tried to track where ink should go. This one removes the
things that were moving it and the things that were rewriting it.

**Removed: the paragraph anchor.** It was a fourth mechanism writing positions,
and it had its own loop (anchor → shift → new position → anchor), which is what
made free scribbles drift after a reopen. Free ink is now absolute: one source of
truth, no per-pass correction.

**Removed: automatic deletion.** `scheduleDeletedTextHighlightPrune` used to
delete a highlight when the text under it was edited away, which silently
rewrote the drawing file — "my doodles disappear on their own". Ink that loses
its text now stays exactly where it is, and only the user deletes it.

**Added: a save guard.** Geometry may only reach the disk after a real user edit.
Every commit stamps a geometry fingerprint, and a non-user write that would
change it is refused, so a layout pass can never persist a re-projection.

**Fixed: element projection read ratios.** `projectElementPoints` derived the
source position from `anchor.y * documentHeight` — the same closed loop, in a
second place. It now uses the measured `docX` / `docY`.

Together with 4.2.2's idempotent capture and 4.2.1's monotone canvas height, the
invariant is now: **projecting, re-capturing and reopening are all fixed points.**

### 4.2.2 — the real reason a finished drawing drifts

This one has been present since long before 4.2.0 and is the actual cause of
"reopen the note and everything moves":

```js
captureResponsivePoint(point) {
  const canvasY = point.y * this.canvasHeight();   // rendered value
  return createResponsivePoint({ canvasY });        // writes it back as docY
}
```

`point.y` is produced *by* the projection, from `docY` and the canvas height.
Writing it back makes the position depend on how many layout passes have run:

```
docY → projection → point.y → recapture → docY → ...
```

Every reopen and every view switch runs several passes, so the ink crept a little
each time until the strokes collapsed at the top of the note and overlapped.

The round trip is now a fixed point in **three** places, because the same shape
existed three times:

| Where | What it used to do | Now |
|---|---|---|
| `captureResponsivePoint` | re-derived `docY` from the rendered `y` | keeps an existing absolute row untouched |
| `captureElementLayoutForStroke` | re-derived the element box from its own projection | layout-driven passes keep the stored box |
| `captureBlockAnchorsForIndexes` | re-derived the paragraph anchor every pass | an existing anchor is left alone |

Only a **user edit** (draw, drag, resize, commit text) may rewrite geometry, and
those call sites now say so explicitly with `userOperation: true`. A real content
lane change still re-baselines, because the absolute row no longer describes the
same text.

`tests/capture-idempotent.test.mjs` pins it: the round trip, a reopen, and seven
view switches in a row must all return the exact same document row.

### 4.2.1 — the drawing no longer flickers in and out

4.2.0 stored absolute coordinates but left a closed loop around them:

```
docY  →  canvas height  →  rendered y  →  docY
```

The canvas height was estimated from every stroke's layout box, and the absolute
coordinate was written back from the rendered `y`. Each pass could change the
numbers, so ink flipped in and out of the canvas window — "sometimes there,
sometimes gone" — and drifted over time.

Three changes break the loop:

- **The canvas height never comes from the drawing data.** It is the DOM height,
  extended by a monotone high-water mark so ink below the last paragraph still
  has room. Monotone means it can only grow, so it cannot oscillate. The mark is
  reset when the file changes.
- **Absolute coordinates are only written from real measurements.** A DOM rect
  may become the new truth; a rendered `y` may not. The ratio write-back
  (`docY = point.y * canvasHeight`) is gone.
- **Projection is idempotent.** Feeding a rendered point back in produces the
  same output for any height — asserted across 1600/2400/3000/6000 px, so a
  repeated layout pass cannot nudge the ink even by a pixel.

Also: scaling in `preserveAbsoluteStrokePlacement` now skips points that already
carry absolute coordinates, so a rotation cannot convert absolute → ratio →
absolute and lose precision.

### 4.2.0 — ink is stored in document coordinates

Every bug in this area had one cause: a stroke point was stored as a **ratio**
of the canvas height and the content lane width. Those two numbers are exactly
what changes when you rotate, switch view, open the keyboard or split the pane,
so the same stored value landed somewhere else and the drawing appeared to move
or shrink. The anchors added in 4.1.x were compensations for a wrong model.

Points now carry their **absolute document position** (`anchor.docX`,
`anchor.docY`) and that position is the source of truth:

- Same content lane → the ink is rendered at that absolute position, full stop.
  A taller or shorter document, a view switch, the keyboard and a split pane
  only change the normalisation denominator, so nothing moves. This is asserted
  for every height and width in `tests/absolute-coordinates.test.mjs`.
- Content lane really changed (the Markdown reflowed) → the ratio takes over,
  because the absolute row no longer describes the same text.
- Note text itself changed → the text / paragraph anchors reposition the ink,
  then the new absolute position is written back. Anchors are now only a
  *correction*, never the primary placement.
- Strokes with an element layout keep using it, but its scale already follows
  the content width only, so a taller document cannot resize them.

Also in this release: an orientation flip (>1.6x aspect change) preserves
absolute geometry and re-captures the basis once instead of projecting, and
display math (`.math-block` / katex / MathJax) is bindable as its own content
kind, matched by the formula text itself.

### 4.1.7 — switching view keeps the ink in place

Reading and source views mount a different surface with a different document
height, so the same normalised `y` lands on a different absolute row. Anchored
ink skipped projection entirely, so every view switch shifted it.

- Anchored strokes now project through their **recorded document row** while
  the content lane is unchanged, so a taller or shorter document cannot move
  them. The anchor restore still refines the position from the DOM afterwards.
- After a restore moves a stroke, its per-point document rows are refreshed.
  Without that the next pass would map the ink back to the pre-restore row and
  repeated switches would drift it.
- A real lane-width change still reflows the row ratio, because that is a
  genuine text reflow rather than the same text in a different window.

### 4.1.6 — rotating the device no longer shrinks the drawing

Rotating the screen is not a text reflow: the note got a different window, not
different content. It used to run the normal projection path, which scaled every
stroke by the old-to-new lane ratio, and anchored ink was scaled a second time —
so the drawing came back visibly smaller and parts of it drifted off the canvas.

- An orientation flip (aspect ratio change > 1.6x) now takes a dedicated path:
  absolute geometry is preserved, projection is held for the settle window
  (900 ms), and the anchor basis is re-captured once from the settled layout.
  Split panes, sidebars and the keyboard are smaller aspect changes and keep the
  normal projection path, because those really are lane changes.
- Anchored ink is no longer rescaled by the resolver at all. Text and math
  anchors recompute geometry from the DOM and the paragraph anchor translates to
  an absolute target, so both self-correct; scaling as well applied the resize
  twice.
- Character anchors no longer require a source line number. Mobile reading view
  often ships paragraphs without `data-line`, which silently downgraded every
  highlight to the fragile layout path — the reason the strokes in a plain note
  like this one had no text anchor at all.

### 4.1.5 — formulas and indented text

- **Display math can be highlighted.** `.math-block` / `.katex-display` /
  `mjx-container[display]` render into SVG or MathML with no usable text nodes,
  so the text scanner never saw them and the text watercolor refused to bind.
  A formula is now its own line kind, anchored by **the formula text itself**
  (assistive MathML / TeX annotation) and aimed at the middle of its box, not a
  text baseline. If the formula is deleted the ink freezes rather than snapping
  to a neighbouring line; math anchors rank as high as character anchors, so
  layout projection stands down for them too.
- **Ink over an indent no longer sinks inward.** The character ratio `u` was
  clamped to `0..1`, so a stroke that started over a bullet, a quote bar or the
  indent margin was squeezed back into the text box on every restore — the
  "sinks into the recess" symptom around indented lines. The ratio now keeps
  `-1.5..2.5` and the horizontal position is no longer clamped to the line when
  snapping, so only the row follows the text.

### 4.1.4 — ink belongs to the note, not to the pixel grid

Everything drawn used to be placed by its pixel row and a horizontal ratio, so
every reflow, image arriving, heading collapsing or view switch could slide it —
and the moved position was then saved as the new truth, so drift accumulated.
Two of the strokes here additionally had no anchor at all.

**Anchor priority — exactly one mechanism owns a stroke, highest first:**

| # | Anchor | Decides | Used for |
|---|---|---|---|
| 1 | text (characters) | which characters, then their boxes | text watercolor |
| 2 | paragraph (+ line grid) | which paragraph, then which line | pen, shapes, text boxes |
| 3 | element layout | width ratio only | everything not 1/2 |
| 4 | absolute pixels | nothing else available | legacy unanchored ink |

Layout projection stands down whenever an anchor of priority 1 or 2 exists, so
two systems can never trade the same stroke back and forth.

- A text watercolor stroke is bound to the **characters it covers**
  (`textAnchor.charStart/charEnd` plus the words). Reflow, font loading, image
  arrival, heading collapse, split panes, view switches and zoom leave it on its
  words; deleting those words freezes it instead of re-attaching it elsewhere; a
  split paragraph is found again by the words themselves.
- Wrapped highlights are drawn as one band per visual line joined at the line
  break, not one stretched band cutting across the second line.
- Free ink records which paragraph it sits in plus where inside it, as a **line
  offset** with the pixel ratio only as fallback. A paragraph that gains a
  wrapped line keeps the ink on the same line; a real font change falls back to
  the ratio.
- Corrections are translation-only and hard-limited: a stale anchor can never
  teleport a stroke, and anything under 0.75 px is ignored so ink never twitches.
- Restoring never fights a gesture (drawing, dragging, resizing) and never moves
  a stroke whose paragraph is scrolled out of view — it waits for the block to
  be measured again.
- Older drawings are bound once, on a settled frame, and persisted; the position
  the user last saw becomes the reference.
- An earlier capture in this same version could write a degenerate `0..0`
  character range, which pinned ink to the first character of a paragraph. Such
  anchors are now rejected on load, so they behave as "no character anchor".

### 4.1.3 — reported issues and a smaller, faster bundle

- Floating controls (toolbar, palette, brush/text panels, selection menu) are
  hosted on `document.body` for note surfaces. Obsidian ships
  `.workspace-leaf { contain: strict !important }`, which makes each leaf the
  containing block for `position: fixed` children, so window-based coordinates
  were shifted by the leaf offset and the toolbar rendered off-screen whenever a
  sidebar or split was open (issue #6).
- edit-md can drag to select: a press places the caret and every following move
  extends the CodeMirror selection instead of being swallowed (issue #7).
- The floating format bar no longer sits over the block being edited; it prefers
  the free margin beside the note lane, then above, then below (issue #7).
- The rule that lifts note content above the drawing layers no longer applies to
  CodeMirror internals, which keeps its cursor layers intact (issue #5).
- `main.js` is 34% smaller (1.31 MB → 0.86 MB): the bundled donation images were
  re-encoded at the size they are actually displayed (256 px, 8/4 colours, QR
  payload verified byte-identical by zbar).

### 4.1.2 — elements stop moving on their own

Everything drawn floats in the note document, but the projection that maps saved
geometry onto the current canvas treated it like text: it re-anchored elements to
the nearest Markdown line and it scaled their height with the document and the
viewport. So editing one element, opening a side pane, or the note simply getting
taller moved ink that nobody touched.

- Floating elements now project in absolute document coordinates: the Markdown
  line map is ignored and their size follows the content-lane width only.
- Text anchoring still runs — exactly once — when the note's own text changed or
  the content lane really reflowed, then the result is captured as the new
  absolute position. NoteFlow ink keeps its line anchors, since it genuinely
  reserves space inside the Markdown flow.
- "Text changed" is decided by hashing the note's text, not by file mtime/size:
  NoteDraw writes hidden blocks into notes, so stats change without any edit.
- A layout repair or geometry capture on a transient frame (mid view switch,
  split pane, keyboard) is skipped instead of baking that frame into the drawing.
- Element points additionally store their absolute document row (`docY`) next to
  the relative anchor, so same-lane height changes cannot scale them.

### 4.1.1 — restore tools after 4.1.0

- Fixes a regression in 4.1.0 that made every pointer press throw: the new
  `selectionFrameVisible` helper was placed on the plugin class while the
  drawing controller — the only caller — had it undefined, so pen, select and
  text tools all stopped responding. A new test (`controller-scope.test.mjs`)
  fails the build if the controller ever calls a helper that lives on the plugin.

### 4.1.0 — drawing identity and draw-tool selection

- Drawing files are now named with a path hash. Before this, every note whose
  name had the same number of non-ASCII characters shared one drawing file, so
  ink drawn on one note appeared on unrelated notes and the last writer won.
  Existing files are still read when their `sourcePath` matches, then copied to
  the new name. Renaming or moving a note now carries its ink along.
- The previous revision of a drawing file is kept beside it as `*.json.bak`, so
  a half-finished write no longer reads back as an empty note.
- The draw tool no longer paints the dashed element frame or its resize handles;
  they belong to the select tool. Dragging a selected element still shows the
  frame for feedback.
- With an element selected, a press that misses it releases the selection and
  keeps drawing in the same gesture. A plain tap on empty space simply
  deselects, and with nothing selected every press inks as before.

