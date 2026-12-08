## RENAMED Requirements

- FROM: `### Requirement: Comments empty state`
- TO: `### Requirement: Critique empty state`

- FROM: `### Requirement: Run history`
- TO: `### Requirement: Critiques list`

- FROM: `### Requirement: Search history`
- TO: `### Requirement: Search critiques`

## MODIFIED Requirements

### Requirement: Navigation
The app SHALL have a sidebar with a Projects group, a Critiques group and a Settings button, SHALL show the Critique screen on launch, and SHALL mark the current screen and, when one is open, the current item as active. Each group SHALL have a heading that opens its list screen, a [+] button that starts a new item, and up to four of its most recent items, newest first, each opening that item directly. The app SHALL NOT have a History screen.

#### Scenario: Launch
- **WHEN** the app starts
- **THEN** the Critique screen is shown with its page input form, and no sidebar item is marked active

#### Scenario: Recent items
- **GIVEN** six completed runs and three projects exist
- **WHEN** the sidebar is shown
- **THEN** the Critiques group lists the four newest runs, newest first, and the Projects group lists the three projects, most recently used first

#### Scenario: Open an item
- **WHEN** the user selects a critique in the Critiques group
- **THEN** the Critique screen shows that run's rendered critique and that item is marked active

#### Scenario: Open a project from the sidebar
- **WHEN** the user selects a project in the Projects group
- **THEN** the Projects screen shows that project and that item is marked active

#### Scenario: Switch screens
- **WHEN** the user selects the Critiques heading
- **THEN** the Critiques list screen is shown and the heading is marked active

#### Scenario: Open Projects
- **WHEN** the user selects the Projects heading
- **THEN** the Projects list screen is shown and the heading is marked active

#### Scenario: Start a new critique
- **WHEN** the user selects [+] next to Critiques
- **THEN** the Critique screen shows the page input form

#### Scenario: Start a new project
- **WHEN** the user selects [+] next to Projects
- **THEN** the Projects screen shows the New project flow

#### Scenario: Empty group
- **GIVEN** no completed runs exist
- **WHEN** the sidebar is shown
- **THEN** the Critiques group shows its heading and [+] button and no items

#### Scenario: Open Settings
- **WHEN** the user selects the Settings button
- **THEN** the Settings screen is shown and the button is marked active

### Requirement: Critique empty state
With no critique loaded, the Critique screen SHALL show the page input form instead of a bare action: a Figma page URL input, an optional run name input, and a "Get critique" action that starts a run. The URL input SHALL be pre-filled with the last page URL used for a run started from the form, and the run name input SHALL start empty.

#### Scenario: Start a run
- **GIVEN** a token is saved and a page URL is entered
- **WHEN** the user clicks "Get critique"
- **THEN** a run starts and the screen shows that it is in progress

#### Scenario: Form pre-filled
- **GIVEN** a page URL was used for an earlier run
- **WHEN** the Critique screen shows the form
- **THEN** the URL input holds that page URL and the run name input is empty

#### Scenario: First launch
- **GIVEN** no page URL has ever been used
- **WHEN** the app starts
- **THEN** the Critique screen shows the form with an empty URL input and no "Back to critique" control

### Requirement: Rendered critique
When a run finishes or is opened, the Critique screen SHALL show "New page", "Download markdown", and a context-sensitive Sync or Save action above the scrollable critique. It SHALL preserve the headings, paragraphs, checklist items, frame images and numbered pin circles in both modes. New critiques SHALL contain one checklist item per Figma thread, with its pin number linked to the root comment and replies nested below it.

#### Scenario: Show the new run
- **WHEN** a run succeeds
- **THEN** the screen shows the toolbar and the rendered critique of that run, with each frame image above its comments in the default layout

#### Scenario: Resolved comments
- **GIVEN** a comment is resolved in Figma
- **WHEN** the critique is shown
- **THEN** that comment is marked "[Resolved]"

#### Scenario: Checklist reflects the fetched thread
- **GIVEN** a newly fetched thread has several replies and a check-mark reaction on its root
- **WHEN** the critique is generated
- **THEN** its Markdown has one checked item with a link to the root comment, and shows the replies beneath it without separate checkboxes

#### Scenario: Resume tabbing after viewing a frame image
- **GIVEN** the image viewer was opened from a frame image button
- **WHEN** the viewer is dismissed
- **THEN** focus returns to that button, even if opening it did not focus it, and Tab and Shift+Tab continue from there

### Requirement: Critiques list
The Critiques list screen SHALL list every completed run in the app's data folder, newest first, each labelled with its date and run name, and SHALL open a run's rendered critique when it is selected.

#### Scenario: List runs
- **GIVEN** three completed runs exist
- **WHEN** the user opens the Critiques list screen
- **THEN** three entries are listed, newest first, each with its date and run name

#### Scenario: Open a past run
- **WHEN** the user selects an entry
- **THEN** the Critique screen shows that run's rendered critique with the download button available

#### Scenario: No runs yet
- **WHEN** no completed runs exist
- **THEN** the Critiques list screen says there are no runs yet and suggests using "Get critique"

### Requirement: Search critiques
The Critiques list screen SHALL provide a search box that filters the list to entries whose date or name contains the typed text, ignoring case.

#### Scenario: Filter by name
- **GIVEN** entries named "checkout" and "home"
- **WHEN** the user types "check"
- **THEN** only the "checkout" entry is listed

#### Scenario: No matches
- **WHEN** the typed text matches no entry
- **THEN** the list is empty and says no runs match

### Requirement: New page
The "New page" action SHALL show the page input form in place of the critique and its toolbar, with a "Back to critique" control that returns to the critique that was displayed. A run started from the form SHALL replace the displayed critique when it succeeds.

#### Scenario: Open the form
- **GIVEN** a critique is displayed
- **WHEN** the user clicks "New page"
- **THEN** the page input form is shown with a "Back to critique" control in place of the toolbar

#### Scenario: Back to Comments
- **GIVEN** the form was opened with "New page"
- **WHEN** the user clicks "Back to critique"
- **THEN** the previously displayed critique and its toolbar are shown again and nothing was fetched

#### Scenario: New page run replaces the critique
- **GIVEN** the form was opened with "New page" and a page URL and run name are entered
- **WHEN** the user clicks "Get critique" and the run succeeds
- **THEN** the new run's critique is displayed

#### Scenario: Failed run keeps the form
- **GIVEN** the form was opened with "New page"
- **WHEN** a run started from it fails
- **THEN** the error is shown, the form keeps what the user entered, and "Back to critique" still returns to the earlier critique

### Requirement: Sync comments
The "Pull from Figma" action SHALL start a new run for the page the displayed critique came from, using that run's recorded page URL and run name, and SHALL show the new run when it succeeds. If the displayed run has no readable record, it SHALL not start a run and SHALL tell the user to use "New page".

#### Scenario: Sync an opened run
- **GIVEN** a run for page A was opened from the Critiques list and the last page entered on the form was page B
- **WHEN** the user clicks "Pull from Figma"
- **THEN** a run starts for page A, not page B, and the new run is displayed when it succeeds

#### Scenario: Sync keeps earlier runs
- **WHEN** a sync completes
- **THEN** the new run is in its own folder, the earlier run is unchanged, and both appear in the Critiques list

#### Scenario: Run record unreadable
- **GIVEN** the displayed run's record is missing or unreadable
- **WHEN** the user clicks "Pull from Figma"
- **THEN** no run starts and a message tells the user to use "New page"

#### Scenario: Sync does not change the form
- **GIVEN** a sync ran for a page other than the last-used one
- **WHEN** the user later clicks "New page"
- **THEN** the URL input holds the last page URL entered on the form, not the synced page

### Requirement: Review a partial export before saving
The desktop app SHALL offer **Save partial export** and **Discard** for a pending partial fetch or Sync. It SHALL show the number of confirmed threads, the known unreadable layer paths and IDs, and a notice that additional comments might be missing. Neither action SHALL modify Figma.

#### Scenario: Decision pending
- **WHEN** a partial candidate is ready
- **THEN** both actions are available, the incomplete candidate is not in the Critiques list, and a second fetch, sync, or push cannot start before a decision

#### Scenario: Save the confirmed matches
- **WHEN** the user selects **Save partial export** and generation succeeds
- **THEN** the new partial critique opens and appears once in the Critiques list; the previous run and any queued actions remain unchanged

#### Scenario: Discard from the form or from Sync
- **WHEN** the user selects **Discard**
- **THEN** no new critique is saved, the form or previously displayed run is restored as appropriate, and no prior run or outbox is deleted

#### Scenario: Close without accepting
- **WHEN** the user closes the app with a partial candidate awaiting a decision and reopens it
- **THEN** the unaccepted candidate is not published or offered as a saved run

### Requirement: Carry the incomplete-scan warning with the critique
An accepted partial run SHALL be labeled **Partial export** in the Critiques list, its opened critique, and its downloaded Markdown. The warning in the critique and Markdown SHALL identify the unreadable layer paths and IDs, displayed as text, and SHALL distinguish confirmed matches from potentially missing comments.

#### Scenario: Reopen or share a partial run
- **WHEN** the user reopens the app, opens the partial run in either layout, or downloads it and reads the Markdown outside the app
- **THEN** the corresponding partial label remains visible, the confirmed threads remain available, and no local outbox content is exported

#### Scenario: Retry after repairing a layer
- **WHEN** a user selects **Sync comments** on a saved partial run and the new scan completes
- **THEN** the new run is not labeled partial and the original partial run retains its warning

#### Scenario: Legacy or complete run
- **WHEN** a user opens a complete run or a run saved before partial exports were supported
- **THEN** no partial label appears solely because the new metadata is absent

### Requirement: Remove runs
The Critiques list screen SHALL let the user remove a single run and SHALL let the user remove all runs at once. Each removal SHALL ask for confirmation before anything is deleted, and SHALL be unavailable while a run is in progress. Removing a run SHALL delete everything about it, as specified for run deletion, and the run SHALL disappear from the list, from search results and from the sidebar.

#### Scenario: Remove one run
- **GIVEN** three runs are listed
- **WHEN** the user chooses to remove one and confirms
- **THEN** that run is deleted, two runs remain listed, and the others are unchanged

#### Scenario: Remove all runs
- **GIVEN** three runs are listed and a page URL is remembered
- **WHEN** the user chooses "Remove all" and confirms
- **THEN** all three runs are deleted, the Critiques list screen says there are no runs yet, and the Critique form no longer has a pre-filled URL

#### Scenario: Cancelled
- **WHEN** the user cancels the confirmation
- **THEN** nothing is deleted and the list is unchanged

#### Scenario: Removing the displayed run
- **GIVEN** a run is displayed on the Critique screen
- **WHEN** that run is removed from the Critiques list, individually or with "Remove all"
- **THEN** the Critique screen no longer shows it and shows the page input form

#### Scenario: Removed from the sidebar
- **GIVEN** a run is listed in the sidebar's Critiques group
- **WHEN** that run is removed
- **THEN** it is no longer listed in the sidebar

#### Scenario: Removal while running
- **WHEN** a run is in progress
- **THEN** the remove actions are disabled until the run finishes or fails

#### Scenario: Removal fails
- **GIVEN** a run's folder cannot be deleted
- **WHEN** the user confirms removal
- **THEN** the app shows an error naming the run that could not be removed, keeps it listed, and does not report success

### Requirement: Display delivery results
The Critique screen SHALL show push progress and retain action-level results on the original run. It SHALL distinguish confirmed, definitely rejected, and uncertain outcomes. It SHALL offer recovery for unsent actions without resending confirmed ones or silently retrying an uncertain action.

#### Scenario: Push partially succeeds
- **GIVEN** two queued replies are sent and only one succeeds
- **WHEN** the batch ends
- **THEN** the app shows which reply was sent and which failed, and only the definitely rejected reply is offered in the next push review

#### Scenario: Figma might have received a reply
- **WHEN** a reply attempt is interrupted without a definitive response
- **THEN** the action is marked as needing verification in Figma and is excluded from normal retries until the user explicitly acknowledges that they checked and wants to retry it

#### Scenario: Token lacks access
- **WHEN** the push is blocked by a missing token or Figma denies access
- **THEN** the app explains the relevant token or file access requirement, offers a way to open Settings, and keeps unsent actions

#### Scenario: Push is in progress
- **WHEN** a confirmed batch is being sent
- **THEN** the app shows push progress and prevents concurrent pushes, fetches, edits of the outbox, or deletion of the runs

### Requirement: Keep push and sync separate
Pushing SHALL NOT start a refresh run or write back into the generated critique. "Pull from Figma" SHALL only fetch and SHALL leave the original run and its outbox intact.

#### Scenario: Revisit local actions
- **GIVEN** there are queued or sent actions on a run
- **WHEN** the user reopens that run from the Critiques list, including after relaunch
- **THEN** the app shows the recorded actions and statuses for that run

#### Scenario: Fetch while there are still pending actions
- **GIVEN** the user has locked the displayed run with actions still pending
- **WHEN** the user uses "Pull from Figma" and it succeeds
- **THEN** a fresh run is shown with no copied pending actions, nothing is posted, and the pending actions remain available on the earlier run in the Critiques list

### Requirement: Pin overlay on frame images
The Critique screen SHALL show each frame image as the run's clean PNG with its numbered pin circles drawn over it from the run's pin data. Each circle SHALL have the same colour, white outline, number and centre as the circle in the image with pins drawn in, and the same size relative to the image, except that it SHALL never be shown smaller than 32px across (outline included). The full-size image viewer SHALL show the same circles.

#### Scenario: Pins match the image with pins drawn in
- **GIVEN** a run whose frame has pins 1 and 2, including one near the frame's edge
- **WHEN** the critique is shown
- **THEN** the clean image is displayed with circles numbered 1 and 2, each centred where the image with pins drawn in has that circle and kept inside the frame in the same way

#### Scenario: Image shown at a different size
- **WHEN** the window is resized or the layout switches between one and two columns
- **THEN** the circles scale with the image and stay over the same points of the design

#### Scenario: Large frame shown small
- **GIVEN** a frame whose exported circles would be shown less than 32px across at the current display size
- **WHEN** the critique or the full-size viewer is shown
- **THEN** each circle and its number are enlarged to 32px across on screen, centred on the same point and kept inside the image, while the exported PNGs are unchanged

#### Scenario: Full-size viewer
- **WHEN** the user opens a frame image in the full-size viewer
- **THEN** the viewer shows the clean image with the same numbered circles over it

#### Scenario: Pin data missing or unreadable
- **GIVEN** the run's pin data is missing, cannot be parsed, or has no entry for an image
- **WHEN** the critique is shown
- **THEN** that image is shown clean without circles, and the rest of the critique and its thread actions work as usual

#### Scenario: Untrusted pin data
- **GIVEN** the run's pin data contains a pin whose number is not a positive whole number or whose position is not a finite number
- **WHEN** the critique is shown
- **THEN** that pin is not drawn, no markup from the pin data is inserted, and the other pins are drawn
