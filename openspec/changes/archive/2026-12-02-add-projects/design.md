# Design

## Context

See proposal.md for the motivation and specs/projects/spec.md for the required behavior.

- **Runs** live in `$APPDATA/runs/<name>-design-critique[-n]/`. A run's folder name is reused after deletion (`_1-fetch-figma-comments.mjs` takes the first free suffix), so a folder name cannot identify a critique over time. Each completed run has `source.json` with `pageUrl`, `runName` and `title`. "Pull from Figma" always makes a new run.
- **Exporting** a run uses `copy_snapshot` in `runs.rs`: `<id>.md`, the comments JSON, `source.json`, `partial-report.json`, and the PNGs directly in `screens/` (no clean images, no `pins.json`, no outbox).
- **The run lock** is one `RUNNING` flag in `lib.rs`. Runs, pushes, outbox edits and deletions take it, and other callers get "A run is in progress."
- **Node** is found by `node.rs`. Scripts and their production `node_modules` (only `sharp` today) are staged by `scripts/stage-scripts.mjs` into `resources/scripts/`. In development, `runner::scripts_dir` uses the repo root.
- **The web view** only allows `connect-src ipc:`, so it cannot reach GitHub. Rust has no HTTP client. The Node scripts already use `fetch` to call Figma.
- **Settings** live in `settings.json` through `@tauri-apps/plugin-store`, which `src/lib/settings.js` reads and writes. The sidebar is a fixed array in `src/App.svelte`. Screen state is in `src/lib/session.svelte.js`, and `navigateTo` already waits for unsaved reply drafts to finish (`finishLocalChanges`).
- **`@google/design.md` 0.4.0** (Apache-2.0, format version "alpha") is pure JavaScript, but its linter imports `node:module`, `node:path` and `node:process`, so it cannot be bundled into the web view. Running `design.md lint <file>` under Node prints JSON (`findings[{severity, path, message}]`, `summary{errors, warnings, infos}`) in about 0.1 s, and exits 1 when there are errors. In a spike, the Airbnb and Linear starters from VoltAgent and Google's `atmospheric-glass` example all linted with 0 errors and 30, 10 and 4 warnings.

## Goals / Non-Goals

**Goals:**
- Project folders a coding agent can read as plain files: `DESIGN.md`, `*-STEERING.md`, `design-steering.json`, `critiques/<name>/`.
- Every write into a user's folder goes through one Rust module that enforces the write limits in the spec.
- The project folder is the source of truth for links. The app keeps only a list of folders plus draft links and the last links it saw.
- Checking `DESIGN.md` never touches the run lock.

**Non-Goals:**
- Editing `DESIGN.md` or steering files in the app, or creating steering files.
- Any AI model, API key, or agent handoff prompt. Handing the project to the user's agent comes later.
- Finding steering files below the top level of the folder.
- Matching two different Figma URLs that point at the same page. Links match the recorded page URL and run name exactly.
- Watching the folder continuously. The app re-checks on focus and on request.
- Linking runs that have no readable `source.json`.

## Decisions

### Ownership: JS keeps the list, Rust owns the folders
`src/lib/projects.js` keeps the project list in a separate store file, `projects.json`, so deleting runs and saving Settings never touch it:

```json
{ "version": 1, "projects": [{
  "path": "/Users/me/code/acme-web",
  "draft": [{ "pageUrl": "…", "runName": "home", "title": "Home" }],
  "saved": { "links": [ … ], "manifestDigest": "sha256:…" } }] }
```

`draft` holds the links the user is editing. `saved` holds the links and the manifest digest last read from, or written to, the folder. It is also the "last known links" shown when the folder is missing. A new `src-tauri/src/projects.rs` provides stateless commands that take a folder path. Every read and write of project folders happens there, and every command canonicalizes the folder and checks it is a real directory.

*Alternative:* Rust keeps the list in its own file. That needs a second persistence path next to the store plugin, with no benefit, because the run-completion hook already runs in JS.

### Link identity and the manifest
A link is `(pageUrl, runName)`, compared exactly as recorded in `source.json`. The newest run of a page is the completed run with the latest `<id>.md` modification time whose source matches. That is the same ordering History uses.

`design-steering.json` in the project folder:

```json
{ "version": 1, "critiques": [
  { "pageUrl": "https://www.figma.com/design/…", "runName": "home", "title": "Home",
    "folder": "home", "digest": "sha256:…" } ] }
```

`digest` is what the app last wrote into `critiques/<folder>/`. The manifest holds no run folder names, because those only exist on one machine. Whether the copy is current is decided by comparing digests, so a teammate's clone with no local runs still works. The file is written with 2-space JSON and a trailing newline, to a temporary file that is then renamed into place.

*Alternative:* links to run IDs, stored in the app. Rejected in exploration: deleting a run would have to edit projects, a reused folder name could point a link at the wrong critique, and pulls would need relinking.

### Digest of a critique copy
SHA-256 over the copy's files: the relative paths sorted, then each path, its length and its bytes. Before hashing `.md` and `.json` files, CRLF is converted to LF, so Git's line-ending conversion on Windows does not make a copy look edited. The same function hashes a run's exportable files, using the `copy_snapshot` file set. So:

- `run digest == manifest digest`: the copy is current.
- `folder digest == manifest digest`: the copy is unchanged since the app wrote it.
- `folder digest != manifest digest`: the copy was changed, so it is skipped and reported.
- Folder missing while the link has a digest: the copy is written again.

The `sha2` crate is added. *Alternative:* sizes and modification times. Git checkouts reset modification times, so every clone would look changed.

### Copy folder names
On a link's first save, its folder name is a slug of its title, or else its run name, or else `critique`: lowercase ASCII letters, digits and dashes, at most 60 characters. If another link uses that name, or a directory with that name exists that this link did not write, `-2`, `-3` and so on are added. The name is stored in the manifest and never changes.

Every folder name read from a manifest is re-validated against `^[a-z0-9][a-z0-9-]{0,63}$`. The app refuses to write if `critiques/` or `critiques/<folder>` is a symlink (checked with `symlink_metadata`) or resolves outside the project. These checks cover the "Tampered manifest" scenario.

### Writing and replacing a copy
`write_copy(project, folder, run)` copies the run into `critiques/.<folder>.tmp-<random>/` using the snapshot file set, computes its digest, then does the following:

1. Checks the existing folder's digest once more.
2. Renames the existing folder to `.<folder>.old-<random>`.
3. Renames the new folder into place.
4. Removes the old folder.

On any failure it restores the old folder and removes the temporary ones. Only folders whose digest matched, or that the user chose to replace, are ever renamed or removed.

`copy_snapshot` is shared by moving it to a function both `runs.rs` and `projects.rs` use. Its file set does not change.

### Save
`save_project(path, links)`:

1. Reads the manifest. If it exists but cannot be parsed, or its `version` is unknown, the command returns an error and writes nothing.
2. For each link, reuses the existing entry with the same page, or allocates a folder name for a new one.
3. Applies the digest rules above against the newest local run. If there is no local run, the copy and digest are kept, and the link is reported as "pull from Figma".
4. Writes the manifest last, with the new digests. Entries for unlinked pages are dropped from the manifest, and their folders are left alone.

It returns an outcome per link (`copied`, `replaced`, `current`, `changed`, `no-run`, `error`) and the new manifest digest. JS then sets `saved` to `draft`.

### Unsaved state
`read_project(path)` returns:

- the manifest links and the manifest's digest;
- per link: its folder name, whether the copy exists, whether it is unchanged, and whether a newer local run exists;
- the list of files;
- whether `DESIGN.md` exists.

JS marks the project unsaved when `draft ≠ saved.links`, or when some link has a newer run and an unchanged copy.

On open, if the manifest digest differs from `saved.manifestDigest`, the file was changed outside the app:
- With no draft changes, JS adopts the folder's links.
- Otherwise it asks which set of links to keep.

Drafts persist in `projects.json`, so there is no prompt when the app closes and nothing is lost.

### Save As
`save_project_as(from, to, links, mode)` runs in two steps:

1. With `mode: "check"` it lists conflicts in `to`: `DESIGN.md`, top-level `*-STEERING.md` files with the same names, and critique folders claimed by `to`'s own manifest for the same pages.
2. The UI asks once, then calls again with `"replace"` or `"keep"`.

The second call does the following:

- **Files:** copies `DESIGN.md` and the steering files from `from`, if it still exists. Existing files in `to` are skipped under `keep` and overwritten under `replace`.
- **Manifest:** merges with `to`'s manifest by page. A page `to` already has keeps its folder and digest there, which is how a moved folder is recognized as the same project.
- **Critique copies:** under `keep`, only missing copies are written, taken from the newest local run or else copied from `from`'s copy along with its digest. Under `replace`, copies for the project's links are rewritten even if they were changed.
- **Never touched:** folders in `to` not claimed for these pages, and anything in `from`.

JS then replaces the project's path with `to`, removing a duplicate entry for `to` if there was one.

### After a run: update linked projects
In `session.svelte.js`, after `performRun` succeeds and after `savePartialExport` succeeds (not on discard), JS calls `update_linked_projects(runId, paths)` with every known project path. Rust reads the run's source. For each path whose manifest has a matching link, it applies the Save rules to that one link and rewrites only that entry's digest in the manifest. Draft links are ignored, so a project with an unsaved link only shows as unsaved.

The result lists each project's outcome: `updated`, `changed`, `missing-folder`, `unreadable-manifest` or `error`. The Comments screen shows it as a dismissible notice under the toolbar. If the app quits before this call, nothing is lost: the project shows as unsaved, and the next Save brings the copy up to date. The call does not take the run lock. A deletion racing the copy makes the copy fail, and the failure is reported.

### Pull from a project
The project's "Pull from Figma" calls a new `session` export that navigates to Comments and runs `performRun({ pageUrl, runName }, { remember: false })`. That is the same path as the existing "Pull from Figma", so progress, partial exports, the single-run rule and the update above all behave the same.

### Checking DESIGN.md
`lint_design(path, nodePath)` in Rust runs on a blocking thread and never touches `RUNNING`:

1. Finds Node the same way `detect_node` does.
2. Runs `node <scripts_dir>/node_modules/@google/design.md/dist/index.js lint <path>/DESIGN.md` with the project folder as the working directory, a 30 s timeout, and stdout capped at 2 MB.
3. Accepts exit 0 or 1 with JSON on stdout, and parses the result into typed structs.

A Node error returns the existing requirement message. The UI shows the counts and each finding as text nodes, never through `innerHTML`.

Projects re-checks on open, after Save and Save As, on a "Check again" button, and on window focus using `getCurrentWindow().onFocusChanged`, debounced to 500 ms and only while a project is shown.

*Alternative:* shim the Node built-ins and bundle the linter into the web view. That is fragile against an alpha package, and the `broken-ref` rule needs to read files from disk anyway.

### Starters
A new bundled helper, `design-md-starters.mjs`, sits next to the existing scripts:

- **`list`** prints a catalog written into the script: Google's three `examples/*/DESIGN.md` files (Apache-2.0) and VoltAgent's `design-md/*/DESIGN.md` files (MIT), each pinned to one commit SHA, with a label such as "Inspired by Airbnb" and the source repository and license. The list needs no network, so it works offline and avoids GitHub's limit on unauthenticated API requests.
- **`get <id>`** fetches `https://raw.githubusercontent.com/<owner>/<repo>/<sha>/<path>` with a 15 s timeout. It rejects anything that is not HTTP 200, is larger than 512 KB, or is not UTF-8, and prints the bytes to stdout.

A small development script regenerates the catalog from the GitHub tree API when the pinned commit is bumped.

Rust runs the helper outside the run lock and writes the result with `create_new`, so an existing `DESIGN.md` is never overwritten. The starter's file is not modified: an attribution comment would come before the YAML front matter and break it. Attribution is shown in the UI instead.

*Alternative:* add an HTTP client to Rust, such as `tauri-plugin-http`. That brings a new dependency and permissions, when Node already does network work in this app.

### Start from scratch
`src/lib/design-template.js` builds the file in JS. The front matter has:

- `version: alpha` and `name`;
- `colors`: primary, plus whichever optional colors were given;
- `typography`: `h1` and `body-md`, defaulting to "Avenir Next";
- `rounded` and `spacing`;
- one `button-primary` component that references `{colors.primary}`, with a text color of `#FFFFFF` or `#111111`, whichever contrasts more.

After the front matter come the ten canonical `##` sections, in order, each with a one-line prompt. Strings are written with `JSON.stringify`, which also produces valid YAML double-quoted scalars, so names cannot break the YAML. Rust's `create_design_md` writes it with `create_new`. A Node test runs the real linter on generated output and asserts 0 errors.

### Opening files
`open_project_item(path, name)` accepts only `DESIGN.md`, a top-level `*-steering.md` (case-insensitive), a linked copy's folder, or the project folder itself. It canonicalizes the path, checks it is inside the project, and calls `tauri-plugin-opener`'s Rust `open_path`. No `opener:allow-open-path` scope is added to the web view's capabilities.

### Packaging
- `@google/design.md` is pinned to exactly `0.4.0` in `package.json` `dependencies`.
- `stage-scripts.mjs` adds it and `design-md-starters.mjs` to the staged scripts and production `package.json`, and its contents check requires it. The OpenSpec, Tauri, Svelte and Vite exclusions stay.

### UI
- The sidebar becomes Comments, Projects, History, Settings.
- `src/screens/Projects.svelte` shows the list, or one project's view:
  - a header with the name, path and the Save split button (Save | Save As…);
  - Files, with the check results;
  - Critiques, where each linked page shows its title, newest run date, status, Open, "Pull from Figma", "Replace with latest" when it was changed, and Unlink;
  - "Link critiques".
- New project is a short flow: choose a folder, then scratch or starter if there is no `DESIGN.md`, then link critiques (optional, can be skipped), then the first Save.
- Removing a project and "Replace with latest" use the existing confirm modal in `src/lib/modal.js`.

## Risks / Trade-offs

- [The DESIGN.md format and CLI are alpha and may change] → The version is pinned exactly and the JSON is parsed defensively (unknown fields ignored, missing fields shown as "could not check"). Upgrades are deliberate.
- [VoltAgent's collection says details are moving to getdesign.md] → Files are fetched from a pinned commit, which stays available while the repository exists. If it disappears, downloads fail cleanly and scratch still works.
- [Brand-based starters] → Labelled "Inspired by …", with source and license shown. The README notes they are not affiliated with the brands.
- [`design-steering.json` committed to a public repository exposes Figma page URLs] → It holds no token and the URLs need access to open. The README calls this out.
- [Hashing large images on every project open] → A run is typically a few MB, and SHA-256 handles hundreds of MB per second. The run-side digest can be cached in memory by run folder and modification time if needed.
- [An edit could land between the digest check and the swap] → The window is a few milliseconds. Accepted.
- [The same page linked through two different URLs counts as two pages] → Accepted. Pulls reuse the recorded URL, so the normal flow always matches.
- [Updates make Git working trees dirty in several repositories at once] → This is the intended effect. The notice lists every folder that changed.

## Migration Plan

No migration is needed. The feature adds a new store file and new files only in folders the user chooses. Rolling back the app leaves project folders as plain files: `DESIGN.md`, `*-STEERING.md`, `design-steering.json` and `critiques/`, each still useful without the app.

## Open Questions

- Which pinned commits to use for the two starter repositories. Take the latest at implementation time.
- The sidebar icon for Projects. It follows the existing icon style.
