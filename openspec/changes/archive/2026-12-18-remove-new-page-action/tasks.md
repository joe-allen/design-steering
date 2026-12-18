# Tasks

## 1. Remove the toolbar action

- [x] 1.1 Remove the "New page" button from the critique toolbar in `src/screens/CritiqueScreen.svelte`. Verify that no toolbar control labeled "New page" renders (`CritiqueScreen.test.js`).
- [x] 1.2 Rename `startNewPage` to `openCritiqueForm` and `session.newPage` to `session.formOpen` across `src/`. Verify the "toolbar and the critique form" tests in `CritiqueScreen.test.js` and the form tests in `session.test.js` pass.
- [x] 1.3 Change the Sync error for a run with no readable record so it points to "New critique". Verify with the updated `session.test.js` assertion.

## 2. Docs

- [x] 2.1 Remove the "New page" bullet from the `README.md` Use section and describe using **+** with **Back to critique**. Verify `grep -n "New page" README.md` finds nothing.

## 3. Integration check

- [x] 3.1 Run `npm run test:all` and verify it exits 0.
