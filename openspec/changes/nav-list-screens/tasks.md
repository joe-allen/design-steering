# Tasks

## 1. Rename Comments to Critique(s)

- [x] 1.1 Rename screen id `comments` to `critique` in `session.svelte.js`, `App.svelte` and tests, rename `src/screens/Comments.svelte` and `Comments.test.js` to `CritiqueScreen.svelte` and `CritiqueScreen.test.js`, and change the UI wording to "Critique screen", "Get critique" and "Back to critique" while leaving Figma comment wording (Pull from Figma, comment threads, the comments JSON, scripts and Rust) unchanged. Verify `npm run test:app`, `npm run lint` and `npm run check` pass and `grep -ri "comments" src --include=*.svelte` shows only Figma-comment wording
- [x] 1.2 Update the Comments and History wording in `README.md` and `FAQ.md` to the Critique screen and the Critiques list, and verify `npm run format:check` passes

## 2. Critiques list screen (replaces History)

- [x] 2.1 Rename `src/screens/History.svelte` and `History.test.js` to `Critiques.svelte` and `Critiques.test.js`, use screen id `critiques`, and change its heading, empty state ("Use "Get critique" to create the first one") and messages to match the spec. Verify the renamed tests cover the Critiques list, Search critiques and Remove runs scenarios
- [x] 2.2 Remove the History sidebar entry and every `history` screen reference, sending any navigation that went to History (for example after "Remove all") to the Critiques list, and verify `grep -rn "'history'" src` finds nothing and `App.test.js` shows no History item

## 3. Recent items data

- [x] 3.1 In `src/lib/projects.js`, add `usedMs` to project entries (set when added or saved by the user, missing counts as 0), return the list most recently used first, and add `filterProjects(projects, query)` next to `filterRuns`. Verify `projects.test.js` covers ordering, an entry without `usedMs`, that `settings.json` and `design-steering.json` are never touched, and filtering by name, by path and with no matches
- [x] 3.2 In `session.svelte.js`, add `session.recentRuns`, `session.recentProjects`, `session.creatingProject` and `refreshNavigation()`, and call the refresh at startup and after a run or accepted partial export, after runs are removed, and after a project is created, opened, saved, moved or removed. Verify `session.test.js` cases for each trigger and that a failed list read leaves the previous lists in place

## 4. Sidebar

- [x] 4.1 Rebuild `src/App.svelte` as the logo, a Projects group, a Critiques group and a Settings gear button, keeping the 224px column and 1rem gap. Each group has a heading button that opens its list screen, a [+] button labelled "New project" or "New critique", and up to four items (label cut with an ellipsis and full text in `title`). Verify `App.test.js` covers the Recent items, Empty group, Open Settings and Switch screens and Open Projects scenarios
- [x] 4.2 Route every sidebar action through `navigateTo`'s guards, make items open the run (`openRun`) or project (`session.projectPath`) directly, make [+] on Critiques show the page input form and [+] on Projects set `session.creatingProject`, and move the Projects screen's `creating` flag to the session. Verify `App.test.js` and `Projects.test.js` cover the Open an item, Open a project from the sidebar, Start a new critique and Start a new project scenarios, and that nothing moves while a partial export awaits a decision
- [x] 4.3 Mark the active heading, item or gear with `aria-current="page"` and the active style, derived from `session.screen`, `session.run?.id` and `session.projectPath`. Verify `App.test.js` covers the Launch (nothing active) and active-item scenarios, and that removing the displayed run drops it from the sidebar

## 5. Projects list screen

- [x] 5.1 Add the search box to the Projects list screen using `filterProjects`, with a "no projects match" message, and list projects most recently used first. Verify `Projects.test.js` covers the Most recently used first, Filter by name, No matches and Remove a project from the list scenarios

## 6. Integration

- [x] 6.1 Run `npm run test:all` and verify it passes
- [ ] 6.2 In `npm run tauri dev`, check each sidebar scenario by hand: recent items with more than four runs and projects, heading links, both [+] buttons, opening items, the active highlight, long labels, removing a displayed run, a run in progress, and a pending partial export. Verify each matches the specs

## Workflow follow-up

- Update the `critique-viewer` Purpose line, which still names the Comments and History screens, when the change is archived.
- Archive the change after review and verify the main specs.
