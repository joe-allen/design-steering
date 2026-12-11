# Tasks

## 1. Branch and baseline

- [x] 1.1 Create a new branch off `main` (e.g. `feat/shadcn-buttons`) and verify with `git branch --show-current`
- [x] 1.2 Run `npm test` and the lint command to record a passing baseline

## 2. Convert call sites

- [x] 2.1 Convert `Settings.svelte`, `Critiques.svelte`, `Projects.svelte` and `LinkPages.svelte` to `Button` (mapping per design.md; no `outline`; Cancel is `ghost`) and verify their tests pass
- [x] 2.2 Convert `NewProject.svelte` (keep `type="submit"` on the submit button) and verify its tests pass
- [x] 2.3 Convert `ProjectView.svelte` and `ThreadActions.svelte` (`.small` -> `size="sm"`, icon-only -> `size="icon"`) and verify their tests pass
- [x] 2.4 Convert `CritiqueScreen.svelte` and verify `CritiqueScreen.test.js` passes
- [x] 2.5 Convert the `App.svelte` Settings gear and `+` add buttons to `size="icon"` (keep `aria-label`, `aria-current`); keep PROJECTS/CRITIQUES headings and sidebar items as link-styled native elements; verify `App.test.js` passes

## 3. Remove old button styling

- [x] 3.1 Confirm `grep -rn "<button" src --include=*.svelte` only shows `ui/button/button.svelte` and the intentional nav items and headings
- [x] 3.2 Delete the global `button` rules and `.action`, `.danger`, `.small`, `.link` styles from `app.css` and component `<style>` blocks; verify no references remain with `grep`
- [x] 3.3 Run `npm test` and lint; verify all pass

## 4. Visual check

- [x] 4.1 Run the app and review every screen (Critique, Critiques, Projects, ProjectView, NewProject, Settings, sidebar) for layout and state regressions (disabled, active, focus); fix any class overrides needed
