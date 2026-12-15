## 1. Runner: safe replacement

- [x] 1.1 Add optional `replaceRunId` to `RunSettings` (Rust and the `startRun` API wrapper) and validate it is an existing run id in the runs folder
- [x] 1.2 In `publish_and_generate`, generate into a sibling `.replacing-*` folder when replacing, then swap under the app lock (old to `.backup-*`, new to the id, delete backup); roll back before installation, and report a cleanup warning rather than reversing an installed replacement
- [x] 1.3 Exclude `.replacing-*` and `.backup-*` from run listing and clean up or restore them at startup
- [x] 1.4 Add Rust tests: replacement keeps the id and adds no suffixed folder, a failed generate or swap leaves the old run and its outbox intact, no leftovers remain, a partial candidate still saves as a new run

## 2. Session: sync and pull flow

- [x] 2.1 Pass the displayed run's id as `replaceRunId` from `syncRun`; resolve the newest matching run for `pullLinkedPage` (none means create)
- [x] 2.2 Add `syncPrompt` state: after flushing drafts, if unsent updates exist expose their count instead of fetching; add confirm and cancel actions
- [x] 2.3 After a successful replacement, reload the run and clear its drafts and outbox state; on failure keep them
- [x] 2.4 Update `session.test.js` for replace, no-prompt, cancel, replace-then-fail and the project pull cases

## 3. UI: confirmation dialog

- [x] 3.1 Add the "Replace" / "Cancel" dialog to the Critique screen using the shadcn `Button` (`destructive` and `ghost`), with the unsent count text
- [x] 3.2 Show the same prompt when "Sync" on a project would replace a run with unsent work
- [x] 3.3 Update `CritiqueScreen.test.js` and the project view tests for the dialog and for the unchanged Critiques list length after a sync

## 4. Rename and docs

- [x] 4.1 Label every "Pull from Figma" action "Sync" with the Figma logo SVG beside the word (Critique toolbar and project pages), keep an accessible name of "Sync", and update the tests that look for "Pull from Figma"
- [x] 4.2 Replace "Pull from Figma" in `README.md` and `FAQ.md` with "Sync", and describe replace-in-place and the unsent-work prompt

## 5. Verification

- [x] 5.1 Run `npm test`, `npm run lint` and `npm run check`
- [x] 5.2 Manually sync a run with and without unsent replies, confirm the Critiques list does not grow, and confirm a linked project's copy updates
