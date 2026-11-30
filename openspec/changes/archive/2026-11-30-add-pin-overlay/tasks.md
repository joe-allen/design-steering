# Tasks

## 1. Rename `_frames/` to `screens/`

- [x] 1.1 Rename the image folder in `_1-fetch-figma-comments.mjs` and `_2-generate-design-critique.mjs` (folder lookup, `<a>`/`<img>` links and header comments), update `tests/generate-options.test.mjs`, and verify `npm run test:scripts` passes with generated Markdown linking `./screens/1-frame-a.png`
- [x] 1.2 Change `FRAME_SRC` and the rewritten asset path in `src/lib/render.js` to `screens/`, update `src/lib/render.test.js` and `src/screens/Comments.test.js`, and verify `npm run test:app` passes, including a check that `./_frames/x.png` is removed
- [x] 1.3 Change `copy_snapshot` and its tests in `src-tauri/src/runs.rs` to `screens`, update `README.md`, and verify `npm run test:rust` passes and `grep -rn "_frames" --exclude-dir={node_modules,target,resources,archive} .` lists only `openspec/specs/critique-runner/spec.md` (updated when the change is archived)

## 2. Clean images and pin data from the fetch script

- [x] 2.1 Split `drawPins` so one function returns each pin's final pixel geometry (`cx`, `cy`, `r`, `stroke`, `fontSize`, `textY`) and is used to build the `sharp` SVG, and verify the output PNG is pixel-identical to before for a fixture frame
- [x] 2.2 Write each clean PNG to `screens/clean/<n>-<slug>.png` and `screens/pins.json` (`version: 1`, `images` keyed by filename with `width`, `height` and `pins`), and leave out pins without a position from both
- [x] 2.3 Extend `tests/stub-figma.mjs` to serve `/images` and a generated PNG, add a fetch test with images on, and verify `npm run test:scripts` covers: both PNGs exist with equal sizes, `pins.json` matches the pinned PNG's circles (including an edge-clamped pin), a pin without a position is absent from both, and images off writes no `screens/`

## 3. Validated pin data in `read_run` and export

- [x] 3.1 Add typed `PinData` structs and a size-capped reader in `src-tauri/src/runs.rs`. Return `pins: Option<PinData>` on `RunContent`, map read and parse errors to `None`, and drop invalid pins and image keys. Verify Rust tests pass for valid data, missing file, malformed JSON, oversized file, a non-numeric pin number, a non-finite coordinate and a key with `..`
- [x] 3.2 Add a `copy_run_to` test with `screens/clean/` and `screens/pins.json` present, and verify `npm run test:rust` shows only the top-level pinned PNGs in the download's `screens/`

## 4. Pin overlay in the critique

- [x] 4.1 In `src/lib/render.js`, point each allowed image at `screens/clean/<file>`, wrap it in `span.frame-image`, and append an `aria-hidden` SVG built with `createElementNS`/`textContent` from `options.pins.images[file]` (viewBox `0 0 width height`, `#2EA5F7` fill, white outline, the script's font stack). Pass `session.run.pins` through `Comments.svelte`, `Critique.svelte` and `prepareThreadCritique`
- [x] 4.2 Style `.frame-image` and its SVG in `Critique.svelte` so the overlay covers the image exactly in both layouts, and verify the existing grid and sticky behaviour still holds by toggling layouts in `npm run tauri dev`
- [x] 4.3 Add `render.test.js` cases and verify `npm run test:app` passes for: circles with the given geometry and numbers; an image without an entry shown clean with no SVG; `pins` absent; pin text containing markup inserted as text only; and Markdown containing `<svg>` still stripped

## 5. Full-size viewer

- [x] 5.1 Make `handleCritiqueClick` pass the opener's `span.frame-image` markup and render it in the `Critique.svelte` dialog, moving the viewer's size limits to the wrapper, and verify a `Comments.test.js` case finds the numbered circles in the open viewer while the existing focus-return test still passes

## 5a. Minimum pin size

- [x] 5a.1 Group each pin in `g.pin` with its exported geometry in `data-pin`, add `fitPins`/`watchPins` in `src/lib/render.js` and attach `watchPins` to the critique and the viewer in `Critique.svelte`, and verify a `render.test.js` case shows a pin enlarged to 32px at a small width (centre kept, corner pin pulled inside) and back to its exported size at full width

## 6. Integration

- [x] 6.1 Run `npm test`, `npm run lint`, `npm run check` and `npm run lint:rust`, and verify all pass
- [x] 6.2 In `npm run tauri dev`, fetch a real page and verify the overlay circles line up with the pinned PNG (open both side by side at full size), the viewer shows the circles, and "Download markdown" produces a folder whose Markdown shows the pinned images with no `clean/` or `pins.json`

## Workflow follow-up

- Delete runs made before this change from History.
- Archive the change after review.
