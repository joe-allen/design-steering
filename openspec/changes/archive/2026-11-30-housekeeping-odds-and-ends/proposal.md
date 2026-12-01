## Why

Three small rough edges: frames in a critique run from the highest pin number to the lowest, so readers start at pin 12 and end at pin 1; the Settings footer still shows the placeholder `v [insert_version]`; and contributors must remember four separate commands to run every check.

## What Changes

- Order frames by their lowest pin number, ascending, so a critique reads pin 1 to the last pin. Frame numbers ("1. ...") follow that order. Threads within a frame stay ascending.
- Show the real app version in the Settings footer, read from `package.json` at build time.
- Add `npm run test:all`, which runs every check CI and the pre-commit flow rely on, stopping at the first failure.
- Fold `title.txt` into `source.json`: the fetch script writes `source.json` (`pageUrl`, `runName`, `title`) and stops writing `title.txt`; the generate script takes the heading from `title`; the app stops writing `source.json`. **BREAKING** for old runs, which lose their custom heading.
- Not a spec change: the Node scripts' own docs and README wording about order are updated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `critique-runner`: adds a requirement for frame and thread order in the fetched output, and changes "Run source record" so fetch writes the record, including the heading.
- `app-settings`: "App version shown" now specifies the footer text.

## Impact

- `_1-fetch-figma-comments.mjs` (sort, header comment, `source.json`), `_2-generate-design-critique.mjs` (heading), `src-tauri/src/runs.rs` and `runner.rs` (no longer write the record or copy `title.txt`), `README.md`, the fetch, generate and Rust tests.
- `vite.config.js` (define the version), `src/screens/Settings.svelte` and its test.
- `package.json` (new script), `README.md`.
- Existing runs keep their stored order and, with no `title` in their record, get the heading "Design critique"; only new fetches change. The project is pre-beta, so no migration.
