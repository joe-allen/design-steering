# Proposal

## Why

"Sync" currently starts a brand-new run next to the one you synced, so every sync adds a near-duplicate to the Critiques list. Users expect a sync to refresh the critique they are looking at, not to fork it.

## What Changes

- The action formerly named "Pull from Figma" is now **"Sync"** with the Figma logo beside the word, everywhere it appears: the Critique screen toolbar, each linked page in a project, the specs, the README and the FAQ.
- A successful complete "Sync" on a displayed run **replaces that run in place**: same run folder and id, new contents. No second entry appears in the Critiques list.
- The replacement is a **safe swap**: the new run is fetched and generated in private staging first, and the old run is only swapped out once that succeeds. A failed or cancelled fetch leaves the old run untouched.
- If the run has unsent replies, unsaved drafts or queued actions, the app **asks before fetching** ("Replace and discard N unsent updates" / "Cancel"). Choosing to proceed discards them when the swap succeeds; cancelling changes nothing.
- A partial fetch (Sync that finds unreadable layers) is still reviewed first and still saves as a **new** run, so a good complete run is never replaced by a less complete one.
- The project "Sync" action replaces the newest run of the linked page instead of adding another; with no existing run it creates one as today.
- **BREAKING**: removes the "Sync keeps earlier runs" behavior and the rule that pending actions stay on the earlier run.

## Capabilities

### New Capabilities

### Modified Capabilities

- `critique-viewer`: "Sync comments" is replaced by "Sync replaces the displayed run", "Keep push and sync separate" no longer keeps pending actions on an earlier run, and a confirmation is required when unsent work would be discarded.
- `critique-runner`: a complete run started for an existing run replaces its folder through a safe swap instead of reserving a new folder.

## Impact

- `src-tauri/src/runner.rs`: `reserve_run_dir` / `publish_and_generate` gain a replace path with backup and rollback; `start_run` takes an optional run id to replace.
- `src/lib/session.svelte.js`: `syncRun`, `pullLinkedPage`, `performRun` pass the target run id and gate on a confirmation.
- `src/screens/CritiqueScreen.svelte` and `src/components/ProjectView.svelte`: confirmation dialog (shadcn `Button` variants: `destructive`, `ghost`).
- Linked project copies (`projects.rs`) must still treat the replaced run as the newest run of its page.
- Tests in `session.test.js`, `CritiqueScreen.test.js`, `ProjectView` tests and the Rust runner tests.
