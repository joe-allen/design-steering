## Why

The sidebar is four flat buttons, so reaching a recent critique or project takes a trip through History or Projects first. The "Comments" name is also wrong for what the screen shows: it holds a critique, and "comments" only describes the Figma input to it. Now that Projects exist, the app needs a navigation that shows recent work and starts new work in one click.

## What Changes

- Replace the flat sidebar with the logo, a **Projects** group, a **Critiques** group and a Settings button.
  - Each group shows up to 4 of the most recent items, newest first, and a **[+]** button next to its heading.
  - Selecting an item opens that critique or project directly.
  - Selecting a heading opens that group's list screen.
  - **[+]** on Critiques opens the page input form to start a new critique. **[+]** on Projects opens the New project flow.
  - The current item or screen is highlighted.
- Add a **Critiques list screen** that replaces History. It keeps run history, search and remove (single and all), and adds nothing else yet.
- Add search to the **Projects list screen**, matching the Critiques list.
- Remove the History screen and its sidebar entry. The two list screens are the only places that list everything.
- Rename "Comments" to "Critique(s)" for the screen, its navigation and its controls: the empty-state form, "Get comments" becomes "Get critique", and "Back to Comments" becomes "Back to critique". Wording that means Figma comments (Pull from Figma, the comments JSON, comment threads, the fetch and push scripts) is unchanged.
- Rename the screen id, component files and tests from `comments` to `critiques` to match.
- Pagination of the list screens is out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `critique-viewer`: new sidebar and navigation; the History screen becomes the Critiques list screen; "Comments" screen wording becomes Critique(s).
- `projects`: the Projects list screen gains search and the sidebar [+] entry; wording that names the Comments screen or History is updated.
- `critique-runner`: wording that names the Comments screen or History is updated; no run behavior changes.
- `app-settings`: wording that names the Comments screen is updated; no settings behavior changes.

## Impact

- `src/App.svelte` (sidebar), `src/lib/session.svelte.js` (screen ids, navigation), `src/screens/Comments.svelte` (renamed, Critique screen), `src/screens/History.svelte` (becomes the Critiques list screen), `src/screens/Projects.svelte` (search), and their tests.
- The recent-items lists read the existing run list (`list_runs`) and projects store (`projects.json`). No Rust or script changes are expected.
- No change to files on disk, the run format, `design-steering.json`, or the Figma scripts.
- Depends on `add-projects`, which is archived.
