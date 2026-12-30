# Tasks

## 1. Saved run dialog

- [x] 1.1 In `src/screens/CritiqueScreen.svelte`, keep the saved folder in local `$state` (for example `savedPath`) instead of `session.notice`. Set it after a successful `copyRun` and clear it before each new download. Keep `session.error = null` on success and the existing error branch. Verify that cancelling the chooser leaves `savedPath` unset.
- [x] 1.2 Render a `ConfirmDialog` titled "Run saved" while `savedPath` is set:
  - the body names the folder, for example "Saved to" followed by the path in a `<code>` element so long paths wrap;
  - an "Ok" button and Escape (via `oncancel`) both clear it.
  Verify with `npx @sveltejs/mcp svelte-autofixer src/screens/CritiqueScreen.svelte --svelte-version 5.57.3`, which should report no issues.
- [x] 1.3 Update the download test in `src/screens/CritiqueScreen.test.js`:
  - a successful copy opens `dialog` "Run saved" containing the saved path;
  - no `Output` region shows "Saved to";
  - "Ok" closes the dialog;
  - a cancelled chooser opens no dialog.
  Add an Escape case and assert that the failed-copy test shows no "Run saved" dialog. Verify with `npx vitest run src/screens/CritiqueScreen.test.js`.

## 2. Integration check

- [x] 2.1 Run `npm run test:all` and verify it exits 0. Then open a run in the app, use Download → MD and confirm that the "Run saved" dialog appears, names the folder, and closes with either "Ok" or Escape.
