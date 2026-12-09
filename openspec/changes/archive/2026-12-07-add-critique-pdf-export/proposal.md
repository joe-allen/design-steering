# Proposal

## Why

Reviewers want to share a critique outside the app, but there is no way to export one. A download control (MD / PDF) was started in the project view, which doesn't render critiques, so it can't export pins and threads.

## What Changes

- Move the download button group (MD / PDF dropdown, `download_label` state, related imports and sound hooks) from `ProjectView.svelte` to the critique screen toolbar (`CritiqueScreen.svelte`), replacing the old commented-out "Download markdown" button.
- **MD** keeps the existing behavior: choose a folder and save a copy of the run there.
- When **PDF** is selected and the button is clicked, open the system print sheet for the rendered critique, including pins and threads, so the user can save it as a PDF.
- Add print-only styling so only the critique content prints (app chrome hidden, threads expanded).
- Run a spike first to confirm which print path works in the macOS Tauri webview (`window.print()` vs. Rust-side `Webview::print()`).

## Capabilities

### New Capabilities

### Modified Capabilities
- `critique-viewer`: adds exporting the displayed critique to PDF via the print sheet.

## Impact

- `src/screens/CritiqueScreen.svelte`, `src/components/ProjectView.svelte`, print CSS in `src/app.css`, `src-tauri/capabilities/default.json`.
- No new npm dependencies.
