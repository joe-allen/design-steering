## 1. Frame order

- [x] 1.1 In `_1-fetch-figma-comments.mjs`, track each frame's lowest pin number and sort frames ascending by it; update the step-4 comment and the header comment.
- [x] 1.2 Update the fetch tests and the stub's expected order, and add a case where one frame holds pins 10 to 12 and another 1 to 4.
- [x] 1.3 Update the README line about frame numbering.

## 2. Footer version

- [x] 2.1 Define `__APP_VERSION__` from `package.json` in `vite.config.js`, and declare it as a global for ESLint.
- [x] 2.2 Replace the placeholder in `src/screens/Settings.svelte` with `v{__APP_VERSION__}`.
- [x] 2.3 Add a Settings test that the footer shows the `package.json` version.

## 3. All checks script

- [x] 3.1 Add `test:all` to `package.json` scripts chaining format:check, lint, check, check:config, check:version, test and lint:rust.
- [x] 3.2 Mention `npm run test:all` in the README's development section and run it once to confirm it passes.

## 4. Fold title.txt into source.json

- [x] 4.1 In `_1-fetch-figma-comments.mjs`, write `source.json` with `pageUrl`, `runName` and `title` instead of `title.txt`; update the header comment and the title tests.
- [x] 4.2 In `_2-generate-design-critique.mjs`, read the heading from `source.json`'s `title`, falling back to "Design critique"; update its comments and tests.
- [x] 4.3 In `src-tauri/src/runs.rs` and `runner.rs`, stop writing the record and stop copying `title.txt`; make `RunSource` accept the `title` field; update the Rust tests.
- [x] 4.4 Update the README run-folder description.
