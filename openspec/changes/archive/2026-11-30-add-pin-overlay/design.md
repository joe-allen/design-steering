# Design

## Context

The fetch script works out each pin's position in its top-level frame and then `drawPins` uses `sharp` to composite an SVG of the circles onto the PNG Figma returns. Only that PNG is saved, in `_frames/<n>-<slug>.png`, and the positions are thrown away. The generate script links those files from the Markdown. In the app, `render.js` sanitizes the Markdown with DOMPurify, keeps only `<img>` tags pointing at `./_frames/*.png`, and rewrites them to asset URLs under the run folder. Images become `button.image-zoom`, and `Critique.svelte` opens the full-size viewer from the button's `<img>`. `copy_snapshot` in `runs.rs` exports only the regular `.png` files directly inside `_frames/`. The asset protocol already allows `$APPDATA/runs/**`. The CSP allows `asset:` images but not `asset:` fetches.

## Goals / Non-Goals

**Goals:**
- Circles in the app that match the `sharp` output exactly, coming from one calculation shared by both, except where they are enlarged to stay legible.
- Pin data that is validated before it reaches the DOM and can never insert markup.
- No change to how exports are copied beyond the folder rename.

**Non-Goals:**
- Making pins clickable, showing done state on them, or styling them differently from the exported circles.
- Reading `_frames/` or showing runs made before this change.
- Drawing the pins at export time instead of during the fetch.

## Decisions

### File layout
`screens/<n>-<slug>.png` is the PNG with pins drawn in (linked from the Markdown, exported). The clean PNG is `screens/clean/<n>-<slug>.png`, and all overlay data is in `screens/pins.json`. `copy_snapshot` already skips subfolders and non-PNG files, so the export leaves out the overlay files with no new rules. *Alternative:* a separate `.overlay/` folder at the top of the run. That would also be skipped, but it spreads one frame's files across two places for no gain.

### Pin data in image pixels, with the final geometry
`drawPins` is split so that one function computes each circle's final geometry in PNG pixels: centre after edge clamping, radius, outline width, font size and text baseline. That output is used both to build the `sharp` SVG and to write `pins.json`:

```json
{ "version": 1, "images": { "1-home.png": { "width": 2880, "height": 2048,
  "pins": [{ "number": "1", "cx": 120, "cy": 96, "r": 27, "stroke": 2, "fontSize": 26.9, "textY": 105.4 }] } } }
```

The app sets its SVG `viewBox` to `0 0 width height` and draws from these values, so the overlay is the same geometry as the PNG with pins drawn in at any size. *Alternative:* store raw design-unit positions and redo the clamping and sizing in JS. That duplicates the maths, and rounding in Figma's export size can shift circles by a fraction of a pixel.

### Validate in Rust, deliver with `read_run`
`read_run_in` reads `screens/pins.json` (size-capped, e.g. 1 MB) into typed serde structs and returns `pins: Option<PinData>` on `RunContent`. Any read or parse error gives `None`, never an error for the run. Pins whose number is not a positive whole number, or whose values are not finite and positive (`cx`/`cy` non-negative), are dropped. Image keys must match the same filename pattern as `FRAME_SRC`. *Alternative:* fetch `pins.json` from the frontend over the asset protocol. That needs a CSP `connect-src` change, and untyped JSON would reach the renderer.

### Overlay built with DOM APIs after sanitizing
`sanitize` rewrites each allowed image to `screens/clean/<file>` and records its filename (it already has an `onFrame` hook). After sanitizing, `zoomableImages` wraps each image in `span.frame-image`, which is relatively positioned and sized to the image. When `pins.images[file]` exists, it appends an `<svg aria-hidden="true">` built with `createElementNS` and `textContent`, placed absolutely over the image. Pin data never passes through `innerHTML` or DOMPurify. SVG stays out of DOMPurify's allowed tags, so the Markdown still cannot contain SVG. The colour (`#2EA5F7`), white outline and font stack match the script's. *Alternative:* absolutely positioned `div`s with percentage offsets. That needs container-query units for the font size and is harder to make exact.

### Minimum on-screen pin size
On large frames scaled down to fit, the exported circle can be too small to read. Each pin is a `g.pin` holding its exported geometry in `data-pin`. `fitPins` scales a pin's radius, outline, font size and baseline so it is at least 32px across at the wrapper's current width, then clamps the centre inside the image as the script does. `watchPins` (a `ResizeObserver` plus a `MutationObserver` for re-rendered blocks) runs it for the critique and the viewer. It works from `data-pin` each time, so sizes never compound. *Alternative:* per-pin `style` with `max(32px, …%)`. The production CSP (`style-src 'self'`) blocks style attributes in rendered HTML, so it would work in dev and fail in the installed app. Setting SVG attributes from script is not affected by the CSP.

### Full-size viewer reuses the overlay
`handleCritiqueClick` passes the opener's `span.frame-image` markup (its image and overlay) instead of just `src`/`alt`. The dialog renders that markup, which the app built itself, so the viewer shows the same circles. The viewer's size limits move from the `img` to the wrapper so the SVG keeps covering the image box exactly.

### Rename
`_frames` becomes `screens` in both scripts, `FRAME_SRC`, `copy_snapshot`, the README, the `critique-runner` spec, and the tests. There is no fallback to the old name.

## Risks / Trade-offs

- [The WebView's text rendering differs slightly from librsvg's, so numbers can look a little different from the exported PNG] → Use the same font stack, weight and size. Circle position and size are identical.
- [Every run stores each frame twice] → Accepted. The clean PNGs are about the same size as the pinned ones, and deleting a run removes both.
- [Older runs on development machines lose their images in the app] → Accepted because the app is pre-beta. Delete them from History.
- [If the clean image fails to load, circles show over an empty box] → The existing broken-image behaviour is acceptable here. The overlay is decorative (`aria-hidden`).
