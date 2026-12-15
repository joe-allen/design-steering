# Design

## Context

Every run, including Sync, goes through `startRun` (frontend `performRun`) to `execute_run` in `runner.rs`. It fetches into a private staging folder, then `publish_and_generate` calls `reserve_run_dir`, which creates a fresh `<name>-design-critique[-N]` folder, moves the staged files in and runs the generate script. A failure deletes the new folder.

The outbox (`outbox.json`) lives inside the run folder and its actions must reference threads present in that run's comments snapshot, so a swapped-in run cannot keep an old outbox without validation. Runs are listed by the modified time of their markdown file, and linked projects find "the newest run of a page" through the recorded page URL and run name, so a replaced run stays newest. The frontend already flushes drafts into the outbox before a sync (`finishLocalChanges`), and `readyUpdateCount` counts unsent replies, drafts and queued done-marks.

## Goals / Non-Goals

**Goals:**
- A complete sync leaves one run, at the same id, with new content.
- No state where the old run is lost and the new one is not in place.
- The user decides before any unsent work could be lost.

**Non-Goals:**
- Merging unsent replies into the refreshed run (thread ids may have disappeared in Figma).
- Replacing a run with a partial export; partials keep today's review-and-save-as-new flow.
- Keeping a history of earlier syncs.

## Decisions

- **Replace target is passed from the caller.** `RunSettings` gains an optional `replaceRunId`. `syncRun` sends the displayed run's id. `pullLinkedPage` resolves the newest run whose source matches the link's page URL and run name and sends that id, or none if there is no such run. Alternative: infer the target in Rust by matching page URL; rejected because two runs of one page with different names are legitimately separate.
- **Safe swap in `publish_and_generate`.** When `replaceRunId` is set, generate into a new sibling folder in the runs directory (`.replacing-<id>-<rand>`, ignored by the run listing), then under the app lock rename the old folder to `.backup-<id>-<rand>`, rename the new folder to `<id>`, and delete the backup. If either rename fails, rename the backup back and remove the new folder. Leftover `.replacing-*` and `.backup-*` folders from a crash are removed at startup. The generated markdown inside is named after the id, so the folder is generated under the final name via a staging subfolder named `<id>`. The generate script receives that path, as it already does for reserved folders.
- **The outbox is dropped by the swap, not by the UI.** The new folder has no `outbox.json`, so a successful swap discards queued actions and the frontend clears drafts after `openRun`. A failed fetch never reaches the swap, so unsent work survives, matching the spec. The existing app lock is held during the rename step so a push cannot be sending from the folder being swapped; a sync is not started while a push is in progress (existing `queueBusy` gate).
- **Confirmation happens before the fetch.** `syncRun` and the project pull compute `readyUpdateCount` after flushing drafts. When it is above zero, the session exposes a `syncPrompt` with the count; the Critique screen shows a dialog with "Replace" (`destructive`) and "Cancel" (`ghost`), using the existing review-dialog styling. "Replace" calls the run; "Cancel" clears the prompt. For the project pull, the count comes from the outbox of the run that will be replaced; if the run is not the displayed one, its outbox is read before prompting.
- **Partial candidates still save as new runs.** `save_partial_export` is unchanged. The summary notes that it was found during a sync and that the current run was kept.
- **No special case for linked projects.** `updateProjects(runId)` already runs after every completed run with that id, and the replaced run is the newest by markdown modified time, so copies update as before.

## Risks / Trade-offs

- **Losing sent-action history:** the replaced run no longer shows what was already sent. Accepted by the "replace" choice; the prompt only counts unsent work, so this is called out in the dialog text ("sent history is cleared too" only when the outbox has sent actions).
- **Crash during the swap:** between the two renames the run id briefly has no folder. Startup recovery restores a `.backup-*` folder if its target is missing, and removes it otherwise.
- **Backup cleanup after installation:** installing the new folder commits the sync. If backup cleanup fails, keep the installed run, show a cleanup warning, and retry cleanup at startup. Never roll back from a potentially half-deleted backup.
- **Same-name collisions:** a user-visible id stays the same even if the Figma page was renamed, so the folder name can drift from the page title. Accepted; the title is read from `source.json`.
- **Behavior change:** users who relied on keeping earlier syncs lose that; the spec change is marked breaking in the proposal.
