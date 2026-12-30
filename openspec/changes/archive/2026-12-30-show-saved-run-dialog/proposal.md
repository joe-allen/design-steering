# Proposal

## Why

After "Download markdown" copies a run, the Critique screen shows `Saved to <path>` as a muted log line above the critique. That is easy to miss and stays on screen until something else clears it. Other confirmations on this screen, such as "Projects updated" and removals, already use a modal dialog, so the save result should too.

## What Changes

- When a run is saved with "Download markdown", the Critique screen shows a modal dialog titled "Run saved". It names the folder the copy was saved to and has an "Ok" button.
- The dialog closes with "Ok" or Escape and leaves the critique as it was.
- The `Saved to …` output line is no longer shown for a successful save.
- Cancelling the folder chooser still shows nothing, and a failed copy still shows the existing error alert and no dialog.
- Other notices that share the output line are unchanged: "Push finished…" and sync cleanup warnings.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `critique-viewer`: adds a requirement that a successful run download is confirmed in a dismissible dialog naming the saved folder.

## Impact

- `src/screens/CritiqueScreen.svelte`: the `download()` success path and a new `ConfirmDialog` for the saved folder, using the existing component.
- `src/screens/CritiqueScreen.test.js`: the download test asserts on the dialog instead of the output text.
- No API, Rust, dependency or settings changes. PDF export, which uses the system print dialog, is unaffected.
