# Design

## Context

Critiques are rendered by `Critique.svelte` via `renderCritique` (`src/lib/render.js`). The download UI currently lives in `ProjectView.svelte`, which only lists linked pages, and its button has no click handler. The app runs in a Tauri 2 webview (WKWebView on macOS), where `window.print()` has historically been a no-op.

## Goals / Non-Goals

**Goals:**
- One click on **PDF** opens the print sheet for the current critique, with pins and threads visible.
- Keep the critique's on-screen styling in the output.

**Non-Goals:**
- Writing a PDF file directly without a print sheet.
- Combining several pages' critiques into one PDF.
- Implementing the **MD** download (separate work).

## Decisions

- **Print via the webview, not a PDF library.** It reuses the rendered DOM and CSS with no new dependency. Alternatives: jsPDF/html2pdf (loses fidelity or rasterizes), Rust-side rendering (much more effort).
- **Download UI lives in the critique screen toolbar.** It sits with the other run actions (New page, layout toggle) and replaces the old "Download markdown" button. MD reuses that button's run-folder copy. Alternative: inside `Critique.svelte`, rejected because that component is about rendering, and the run copy needs screen-level state.
- **Print path: `window.print()` plus the `core:webview:allow-print` permission.** The spike showed that Tauri 2 already routes `window.print()` to its built-in `webview.print` command, which only needs this permission in the default capability. No custom Rust command is required.
- **`@media print` rules** hide the app chrome and force threads and pin labels to show, so hover-only or collapsed content still prints.

## Risks / Trade-offs

- [Users see a print dialog rather than an instant download] → accepted for now; revisit a direct-file approach later.
- [Interactive pins or threads print badly] → print-specific CSS; check manually with a real critique.
