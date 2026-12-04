# Proposal

## Why

Critiques tell developers and their agents what was missed, but the rules the work should follow (brand, tokens, tone) live elsewhere, often only in a designer's head. Developers' agents already read markdown in the repo, so the next step is a **project**: a folder holding a `DESIGN.md` (Google's open format for describing a visual identity to coding agents), any `*-STEERING.md` files, and copies of the critiques that apply to it. The agent can then read the rules and the evidence side by side. The app should help create that folder, keep its critiques current, and check `DESIGN.md` against the format, without needing an AI model or an API key.

## What Changes

- A **Projects** screen joins the sidebar. A project is a folder on the user's disk. The app keeps a list of known project folders; removing a project from the list never touches the folder.
- **New project**: the user picks a folder. If it already has a `DESIGN.md`, the project opens with it. If not, the user can **start from scratch** (a short form for name, colors and fonts that writes a valid `DESIGN.md`) or **pick a starter** fetched from GitHub (Google's DESIGN.md examples and VoltAgent's MIT-licensed collection, pinned to a known commit, shown with attribution). An existing `DESIGN.md` is never overwritten during creation.
- The project shows `DESIGN.md` and the top-level `*-STEERING.md` files and opens them in the user's own editor. The app does not edit their content.
- **Check DESIGN.md**: the app runs Google's `@google/design.md` linter through the existing Node runner and shows its errors and warnings. Checking never waits for a Figma run, and works without any AI model or key.
- **Link critiques**: when creating a project or later, the user links critiques. A link points to a Figma page (the page URL and run name in the critique's `source.json`), not to one run, so the project always follows the newest run of that page. Older runs without a readable record cannot be linked. **Unlink** removes the link only.
- **Save** (split button with **Save As…**) writes the links to `design-steering.json` in the project folder and copies the newest run of each linked page into `critiques/<name>/`, using the same files "Download markdown" exports. Copies of critiques that are no longer linked stay until the user removes them. Unsaved link changes are kept by the app across restarts until saved.
- **Save As…** saves the project into another folder and switches the project to it. If that folder already has project files, the user chooses **Replace** or **Keep the files already there**. The old folder is not changed. This also fixes a project whose folder was picked by mistake, moved, or deleted.
- **After any new run of a linked page** (Get comments, Pull from Figma, or an accepted partial export), the app updates that critique's copy in every project that links it and shows a notice. A copy that was changed since the app wrote it, or whose folder is missing, is left alone and listed in the notice. The project offers **Replace with latest** to overwrite a changed copy on purpose, and **Pull from Figma** for a linked page.
- Deleting critiques in History, one or all, does not change any project's links or folder.
- The installer bundles the linter and the starter helper with the scripts, so nothing extra is installed.

## Capabilities

### New Capabilities

- `projects`: Project folders and the app's list of them; creating a project from a folder, from scratch or from a starter; showing and opening its files; checking `DESIGN.md`; linking and unlinking critiques by Figma page; Save and Save As; keeping linked critique copies current after new runs; and the limits on what the app may write in a project folder.

### Modified Capabilities

- `critique-viewer`: Navigation adds Projects to the sidebar.
- `critique-runner`: Run deletion states that deleting one or all runs leaves projects, their links and their folders unchanged.
- `app-packaging`: The bundled runtime dependencies include the DESIGN.md linter and the starter helper, and the installer contents check allows them.

## Impact

- New Svelte screen(s) under `src/screens/` and helpers under `src/lib/`; `src/App.svelte` sidebar; a notice on the Comments screen after a run updates projects.
- New Rust module(s) in `src-tauri/src/` for project folders, the manifest, copying and fingerprinting critique copies, and running the linter and starter helper outside the run lock; new commands in `src-tauri/src/lib.rs`; reuse of the snapshot copy in `src-tauri/src/runs.rs`.
- A new bundled Node helper script for linting and fetching starters; `scripts/stage-scripts.mjs` and the installer contents check; `package.json` gains `@google/design.md` (pure JavaScript, Apache-2.0).
- Tauri capabilities for opening files and folders in the user's apps. The web view's content security policy is unchanged; all network access goes through Node.
- `README.md` and `FAQ.md`: Projects, starters and their licenses, what the app writes in a project folder.
- Network access to GitHub only when the user browses starters. No AI model, API key or new Settings field.
