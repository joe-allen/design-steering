## MODIFIED Requirements

### Requirement: Rendered critique
When a run finishes or is opened, the Critique screen SHALL show "Download markdown" and a context-sensitive Sync or Save action above the scrollable critique. It SHALL preserve the headings, paragraphs, checklist items, frame images and numbered pin circles in both modes. New critiques SHALL contain one checklist item per Figma thread, with its pin number linked to the root comment and replies nested below it.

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

### Requirement: Sync replaces the displayed run
The action, labeled "Sync" with the Figma logo beside the word, SHALL fetch the page the displayed critique came from, and on success SHALL replace that run in place and show it. It SHALL NOT add a second entry to the Critiques list. If the fetch is partial, the partial review SHALL apply and accepting it SHALL save a new run rather than replace the displayed one.

#### Scenario: Sync an opened run
- **GIVEN** a run for page A was opened from the Critiques list and the last page entered on the form was page B
- **WHEN** the user clicks "Sync"
- **THEN** page A is fetched, not page B, and the displayed run is replaced by the new contents when it succeeds

#### Scenario: Sync replaces rather than adds
- **WHEN** a sync completes
- **THEN** the Critiques list has the same number of entries as before, the entry is the same run, and its content is the newly fetched critique

#### Scenario: Failed sync keeps the run
- **WHEN** a sync fails
- **THEN** an error is shown and the displayed run is unchanged

#### Scenario: Run record unreadable
- **GIVEN** the displayed run's record is missing or unreadable
- **WHEN** the user clicks "Sync"
- **THEN** no run starts and a message tells the user to use "New critique"

#### Scenario: Sync does not change the form
- **GIVEN** a sync ran for a page other than the last-used one
- **WHEN** the user later clicks "New critique"
- **THEN** the URL input holds the last page URL entered on the form, not the synced page

## REMOVED Requirements

### Requirement: New page
**Reason**: The toolbar "New page" button duplicated "New critique" (the + beside Critiques), which already opens the page input form over the displayed critique.
**Migration**: Use "New critique". The form, "Back to critique" and replace-on-success behavior are unchanged; see "Critique form over a displayed critique".

## ADDED Requirements

### Requirement: Critique form over a displayed critique
The "New critique" action (the + beside Critiques in the sidebar) SHALL show the page input form in place of the displayed critique and its toolbar, with a "Back to critique" control that returns to the critique that was displayed. A run started from the form SHALL replace the displayed critique when it succeeds.

#### Scenario: Open the form
- **GIVEN** a critique is displayed
- **WHEN** the user clicks "New critique"
- **THEN** the page input form is shown with a "Back to critique" control in place of the toolbar

#### Scenario: Back to Comments
- **GIVEN** the form was opened with "New critique" over a displayed critique
- **WHEN** the user clicks "Back to critique"
- **THEN** the previously displayed critique and its toolbar are shown again and nothing was fetched

#### Scenario: Run from the form replaces the critique
- **GIVEN** the form was opened with "New critique" over a displayed critique and a page URL and run name are entered
- **WHEN** the user clicks "Get critique" and the run succeeds
- **THEN** the new run's critique is displayed

#### Scenario: Failed run keeps the form
- **GIVEN** the form was opened with "New critique" over a displayed critique
- **WHEN** a run started from it fails
- **THEN** the error is shown, the form keeps what the user entered, and "Back to critique" still returns to the earlier critique
