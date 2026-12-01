## Context

Frames are sorted in `_1-fetch-figma-comments.mjs` by `maxThread` descending; the "N. " label is assigned from that order. The Settings footer in `src/screens/Settings.svelte` holds a literal placeholder. `check:version` already guarantees `package.json`, `tauri.conf.json` and Cargo agree, and `tauri.conf.json` points at `../package.json`.

## Goals / Non-Goals

**Goals:** ascending frame order; the real version in the footer; one command that runs all checks.
**Non-Goals:** reordering existing runs, brand color.

## Decisions

- **Order by lowest pin, not highest.** Track `minThread` beside `maxThread` and sort ascending. Sorting by the highest pin ascending would also work, but a frame with pins 1 and 20 should lead, because the reader meets pin 1 first. Frame numbers and `screens/` file names follow the new order.
- **Version via Vite `define`.** Read `package.json` in `vite.config.js` and define `__APP_VERSION__`. This needs no Tauri permission or IPC call and works in Vitest. The alternative, `getVersion()` from `@tauri-apps/api/app`, reads the same value at runtime but must be mocked in tests. Vitest needs the same `define`, which it takes from the Vite config. ESLint needs the global declared.
- **`test:all` runs sequentially with `&&`:** `format:check`, `lint`, `check`, `check:config`, `check:version`, `test` (scripts, app, Rust) and `lint:rust`. This is the union of what CI and the pre-commit hook cover, so one command matches CI. Named `test:all` to sit beside `test:scripts`, `test:app` and `test:rust`.

- **`source.json` becomes fetch-owned.** Fetch writes `{ pageUrl, runName, title }` after a successful run, using the URL and `--name` exactly as given; `title` is the name as given, else the page name, else "Design critique". `runName` stays separate from `title` because sync checks the typed name, which may be empty. Generate reads `title` and falls back to "Design critique" when the file or field is missing. The app drops `write_source` from the runner and no longer special-cases `title.txt` in `copy_snapshot`; `RunSource` gains an optional `title` that is ignored by sync and kept when reading. CLI runs now also get a `source.json`. The token is never written.
- **Failure behavior:** if fetch cannot write `source.json`, fetch fails and the run does not appear in History, as before.

## Risks / Trade-offs

- Existing run folders keep the old numbering, and runs with a `title.txt` but no `title` in `source.json` lose their custom heading. Accepted: pre-beta.
- A long chain slows the first failure feedback only if an early check is slow; cheap checks go first.
