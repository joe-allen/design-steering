## Context

See proposal.md for motivation. Today `src/App.svelte` renders four flat buttons from a `screens` array and switches on `session.screen` (`comments`, `projects`, `history`, `settings`). `navigateTo(screen)` in `src/lib/session.svelte.js` refuses to move while a partial export awaits a decision and first runs `finishLocalChanges()`. `session.run` holds the displayed run, `openRun(id)` opens one, and `session.projectPath` holds the open project. The History screen reads runs with `listRuns()` (each has `modifiedMs`), and the Projects screen reads `listProjects()` from `projects.json`, which has no timestamp.

## Goals / Non-Goals

**Goals:**
- One shared source of "recent runs" and "recent projects" that the sidebar and the list screens read, so a removal or a new run shows up everywhere at once.
- Every sidebar action goes through the same guard as `navigateTo`, so unsaved work and pending partial exports are handled as they are today.

**Non-Goals:**
- Pagination, sorting controls or filters beyond the search box.
- Any Rust, script, run-folder or `design-steering.json` change.
- Renaming Figma-facing wording (see the proposal).

## Decisions

**Screen ids and files.** The ids become `critique` (viewer and page input form), `critiques` (list), `projects` (list, project view and New project flow) and `settings`. `Comments.svelte` becomes `CritiqueScreen.svelte` and `History.svelte` becomes `Critiques.svelte`, each with its test. The screen is not named `Critique.svelte` because `src/components/Critique.svelte` already renders the markdown and the two would be easy to confuse. Alternative: keep the old ids and change only labels; rejected because the user asked for the rename everywhere in the app, and stale ids would leave `comments` in session state and tests.

**Shared sidebar data.** `session.svelte.js` gets `session.recentRuns` and `session.recentProjects` plus `refreshNavigation()`, called at startup and after a run finishes, a partial export is saved, runs are removed, a project is created, opened, saved, moved or removed. The sidebar shows the first four of each. Alternative: each list loads on mount; rejected because the sidebar is always mounted and would go stale.

**Project recency.** `projects.json` entries gain `usedMs`, set when a project is added or saved by the user (Save or Save As). Opening a project, or the app adopting a changed manifest, leaves it unchanged. A missing value counts as 0, so existing projects keep their stored order until they are used. The list is sorted by `usedMs` descending. Alternatives: folder modified time (misleading, and a missing folder has none) and insertion order (not "latest"). The field lives only in the app's own store, so it never reaches `design-steering.json`.

**Starting a new project from the sidebar.** The Projects screen's `creating` flag moves into `session` as `session.creatingProject`, so [+] can navigate to Projects and open the flow in one step. Leaving the screen clears it, as `backToList` does now.

**Active state.** Derived, not stored: a critique item is active when `session.screen === 'critique'` and its id is `session.run?.id`; a project item when `session.screen === 'projects'` and its path is `session.projectPath`; a heading when its list screen is shown; the gear when Settings is shown. The page input form and the New project flow mark nothing but their group's [+] is not highlighted either.

**Sidebar markup.** Each group is a `nav` region labelled by its heading. The heading is a button that opens the list screen, followed by a [+] button with `aria-label` "New critique" or "New project". Items are buttons with `aria-current="page"` when active. Long labels are cut with an ellipsis and carry the full text as a `title`. The Settings button shows the existing gear icon path and has `aria-label` "Settings". The existing 224px column width and 1rem gap in `App.svelte` stay.

**Search on the Projects list.** Reuse the Critiques list's search input and a `filterProjects(projects, query)` next to `filterRuns`, matching folder name or path, ignoring case.

**Removed History.** `History.svelte`, its sidebar entry and `session.screen === 'history'` handling are deleted. Anything that navigated to History (for example after "Remove all") goes to the Critiques list.

## Risks / Trade-offs

- [Rename touches many files and tests] → do the rename first as a mechanical step with the existing tests passing, then build the sidebar on top.
- [Sidebar lists go stale after an action that does not call `refreshNavigation()`] → keep the calls in the session functions that change runs or projects, not in components, and test the sidebar after each of them.
- [Opening an item while a run is in progress] → items open the Critique screen, which already shows progress and blocks a second run; `navigateTo`'s guards are reused unchanged.
- [Removing the displayed run] → already resets the Critique screen to the form; the sidebar entry disappears through `refreshNavigation()`.

## Open Questions

- Button label: the spec uses "Get critique" and "Back to critique" for the old "Get comments" and "Back to Comments". Change the wording in the spec and tasks if a different label is preferred.
