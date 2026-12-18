## Why

The critique toolbar had a "New page" button that opened the page input form over the displayed critique. The **+** beside Critiques in the sidebar ("New critique") already does the same thing, so the toolbar button was a duplicate taking up toolbar space. The button has been removed from the UI. The specs, tests, README and code names still described it, which would make it look like missing behavior to anyone reading them.

## What Changes

- Remove "New page" from the critique toolbar. "New critique" (the **+** beside Critiques) is now the only way to open the page input form over a displayed critique. It keeps the "Back to critique" control, and a successful run from the form still replaces the displayed critique.
- The Sync error for a run with no readable record now tells the user to use "New critique" instead of "New page".
- The "Get critique" and "Pull from Figma" controls are still unavailable during a run. "New page" is no longer listed with them because it no longer exists.
- Not a spec change:
  - In code, `startNewPage` is renamed to `openCritiqueForm` and `session.newPage` to `session.formOpen`.
  - The README and the tests no longer mention "New page".
  - The toolbar now shows the run title.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `critique-viewer`:
  - "Rendered critique" no longer lists "New page" in the toolbar.
  - The "New page" requirement is removed and replaced by "Critique form over a displayed critique", which "New critique" opens. The behavior is the same, and the scenarios are reworded.
  - In "Sync replaces the displayed run", the scenarios refer to "New critique".
- `critique-runner`: "Progress and single run" no longer lists "New page" among the actions unavailable during a run.

## Impact

- **Code:** `src/screens/CritiqueScreen.svelte`, `src/lib/session.svelte.js` and `src/App.svelte`.
- **Tests:** `CritiqueScreen.test.js`, `session.test.js` and `App.test.js`.
- **Docs:** the `README.md` Use section.
- **Specs:** `critique-viewer` and `critique-runner`.
- **Data:** no effect on run data or settings.
