# Tasks

## 1. Print spike

- [x] 1.1 Temporarily call `window.print()` from the PDF branch and run `npm run tauri dev` on macOS; record whether the print sheet opens
- [x] 1.2 If it doesn't, add a Tauri command that calls `Webview::print()` (plus any capability permission) and confirm it opens the print sheet; record the chosen path in design.md

## 2. Move download UI

- [x] 2.1 Move the download button group, `download_label` state, `ButtonGroup`/`Button`/`DropdownMenu` and icon imports from `ProjectView.svelte` to the `CritiqueScreen.svelte` toolbar (replacing the commented-out Download markdown button; MD calls the existing `download()`), keeping `buttonSound`/`linkSound` wiring; verify the menu renders on the critique and is gone from the project view, and `npm test` passes

## 3. PDF export

- [x] 3.1 Wire the download button so PDF triggers the print path chosen in 1.x; add a component test that clicking with PDF selected calls the print function
- [x] 3.2 Add `@media print` styles that hide app chrome and force pins and threads visible; verify manually by saving a real critique as PDF and checking pins, threads and no sidebar
- [x] 3.3 Make choosing a menu item export in that item's format (pass the format explicitly rather than reading the not-yet-updated selection); extend CritiqueScreen.test.js so choosing PDF from the menu prints once and choosing MD does not
