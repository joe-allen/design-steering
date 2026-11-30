# Proposal

## Why

The app shows frame images with the pin circles already drawn into the PNG by `sharp`, so the pins are only as sharp as the exported pixels and cannot be styled or extended in the viewer. Drawing the pins in the app over a clean image gives crisp circles at any zoom, while the PNGs with pins drawn in stay the right thing to hand out with exported Markdown. The project is not in beta yet, so this is the time to also rename the `_frames/` folder to the clearer `screens/` without keeping the old name working.

## What Changes

- The fetch script saves, for each frame, a clean PNG in `screens/clean/` in addition to the PNG with pins drawn in, and writes `screens/pins.json` with each frame's size and each pin's number and position, using the same size, edge clamping and colour that `sharp` uses.
- The Comments screen shows the clean PNG with the pin circles drawn over it from `pins.json`, in both layouts and in the full-size image viewer. Each circle sits at the same position and size relative to the image as the circle `sharp` draws.
- If `pins.json` is missing, unreadable or has no entry for an image, that image is shown clean, without pins, and the rest of the critique still renders.
- Export ("Download markdown") is unchanged in behaviour: it still copies only the PNGs with pins drawn in, so a downloaded Markdown file shows the pins. The clean images and `pins.json` are not exported.
- **BREAKING**: The run folder's image folder is renamed from `_frames/` to `screens/`, and generated Markdown references `./screens/<n>-<slug>.png`. The scripts and the app no longer read `_frames/`. Runs created before this change will not show their images in the app and should be deleted.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `critique-viewer`: Rendered critique draws the pin circles as an overlay on clean frame images, including in the full-size viewer. Safe rendering covers the run's pin data and the renamed image folder. Download keeps exporting only the images with pins drawn in.
- `critique-runner`: The run folder holds `screens/` (PNGs with pins drawn in, clean PNGs, and `pins.json`) instead of `_frames/`. The generate script looks for `screens/`.

## Impact

- `_1-fetch-figma-comments.mjs`: writes the clean PNGs and `pins.json`; renames the output folder.
- `_2-generate-design-critique.mjs`: reads `screens/` and links `./screens/...` images.
- `src/lib/render.js`, `src/components/Critique.svelte`: draw the pin overlay, accept only `./screens/*.png`, and show the overlay in the full-size viewer.
- `src-tauri/src/runs.rs`: `read_run` returns the validated pin data; the export copies `screens/*.png` but not the `clean/` subfolder or `pins.json`.
- Tests in `tests/`, `src/lib/render.test.js`, `src/screens/Comments.test.js` and `runs.rs`; `README.md`.
- No new dependencies. Runs already saved on development machines lose their images in the app.
