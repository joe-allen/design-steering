## MODIFIED Requirements

### Requirement: Run sequence
A run SHALL execute the fetch script and then the generate script on the folder the fetch produced, using the saved Settings values together with the page URL and run name given for that run. If the desktop fetch produces a partial candidate, generation and publication SHALL wait for explicit acceptance.

#### Scenario: Successful run
- **GIVEN** a valid token is saved and a page URL is given for the run
- **WHEN** the user clicks "Get critique" or "Pull from Figma"
- **THEN** a run folder containing the comments JSON, the frame images and the generated markdown exists, and the app shows its rendered markdown

#### Scenario: Fetch fails
- **WHEN** the fetch script exits with an error (for example Figma returns 403)
- **THEN** the generate script is not run, no new entry appears in the Critiques list, and the app shows the script's error message

#### Scenario: Generate fails
- **GIVEN** the fetch script succeeded but the generate script exits with an error
- **WHEN** the run ends
- **THEN** the app shows the error and the run does not appear in the Critiques list

#### Scenario: Partial candidate is not a completed run
- **WHEN** a desktop fetch has confirmed threads and an incomplete layer scan
- **THEN** the runner retains the candidate privately until a decision, without publishing a run; accepting generates a new critique from those same matches without refetching, and discarding does not generate one

### Requirement: Progress and single run
While a run is in progress the app SHALL show the scripts' output as it arrives and SHALL NOT allow a second run to start.

#### Scenario: Live output
- **WHEN** a run is in progress
- **THEN** progress lines from the scripts (such as the resolved page name and the number of PNGs saved) appear in the app as they are printed

#### Scenario: Button disabled during run
- **WHEN** a run is in progress
- **THEN** the Critique screen shows a loading indicator and the current step in place of the page input form and the toolbar, so "Get critique", "Pull from Figma" and "New page" are unavailable until the run finishes or fails

### Requirement: Run source record
The fetch script SHALL write `source.json` in each run folder when the fetch succeeds, holding the page URL, the run name and a title (the run name as given, else the Figma page name), so the run can be synced later and headed. The record SHALL NOT contain the token. The destination SHALL be checked against the snapshot before sending a batch. The generate script SHALL head the critique with the title, or "Design critique" when it is missing.

#### Scenario: Record written
- **GIVEN** a run started with page URL A and run name "checkout"
- **WHEN** the run completes
- **THEN** its folder holds a record with page URL A, run name "checkout" and title "checkout"

#### Scenario: Record without a run name
- **GIVEN** a run started with no run name on a page named "Checkout"
- **WHEN** the run completes
- **THEN** its record holds the page URL, an empty run name and the title "Checkout"

#### Scenario: Heading from the record
- **GIVEN** a run folder whose record has the title "Checkout Flow"
- **WHEN** the critique is generated
- **THEN** its first heading is "Checkout Flow"

#### Scenario: Older run without a title
- **GIVEN** a run folder with no record or no title
- **WHEN** the critique is generated
- **THEN** its first heading is "Design critique"

#### Scenario: Token never recorded
- **GIVEN** a saved token
- **WHEN** a run completes
- **THEN** the token text appears nowhere in the run's record

#### Scenario: Record travels with the run
- **WHEN** the user downloads a run
- **THEN** the copied folder includes the record, and the markdown, JSON and images are unaffected by it

#### Scenario: Record cannot be written
- **WHEN** the record cannot be written after the comments are fetched
- **THEN** the run fails with an error message and does not appear in the Critiques list

#### Scenario: Source and snapshot do not agree
- **WHEN** a batch is requested for a run with a missing, invalid, or inconsistent source record
- **THEN** no write is made, the queue is preserved, and the app explains that a fresh run is needed

### Requirement: Run deletion removes everything
Deleting a run SHALL remove its whole folder from the app's data folder, including the markdown, the comments JSON, the frame images and the source record, and SHALL leave no index, cache, trash copy or other trace of that run in the app's data. Deleting all runs SHALL also forget the remembered page URL. Deleting SHALL only ever affect run folders in the app's runs folder (and, for delete all, the remembered page URL), and SHALL NOT touch copies the user downloaded elsewhere. Deleting SHALL NOT change any project, its links, or the critique copies in its folder.

#### Scenario: Run deleted completely
- **GIVEN** a completed run with images and a source record
- **WHEN** the run is deleted
- **THEN** its folder and everything in it no longer exist, and no other file in the runs folder refers to it

#### Scenario: Delete all
- **GIVEN** several completed runs
- **WHEN** all runs are deleted
- **THEN** every run folder is gone, the runs folder holds no run content, and the remembered page URL is forgotten

#### Scenario: Other data untouched
- **WHEN** a single run is deleted
- **THEN** other runs, the settings file and any downloaded copies are unchanged

#### Scenario: Delete all leaves other settings
- **WHEN** all runs are deleted
- **THEN** the token, toggles and Node path in the settings file are unchanged, and downloaded copies are untouched

#### Scenario: Linked projects unchanged
- **GIVEN** the page "home" is linked to a saved project and its copy is in the project's `critiques/home/`
- **WHEN** one run of "home", or all runs, are deleted
- **THEN** the project is still listed, still links "home", and `critiques/home/` and `design-steering.json` in its folder are unchanged

#### Scenario: Only run folders can be deleted
- **WHEN** a deletion is requested for a name that is not a run folder in the runs folder (for example a path with `..`, an absolute path, or a link pointing outside)
- **THEN** nothing is deleted and an error is returned

#### Scenario: Incomplete runs are included
- **GIVEN** a run folder left by a failed run, which the Critiques list does not show
- **WHEN** all runs are deleted
- **THEN** that folder is deleted too

#### Scenario: Partial failure
- **GIVEN** one run folder cannot be deleted
- **WHEN** all runs are deleted
- **THEN** the other run folders are still deleted, the error names the run that remains, and the remembered page URL is kept

### Requirement: Keep the outbox private and run-local
The app SHALL persist queued actions and delivery results in the corresponding run folder separately from the fetched snapshot. The outbox SHALL NOT contain the Figma token. The app SHALL not export or copy the outbox to a new run, and removing the run SHALL remove its outbox without changing anything in Figma.

#### Scenario: Reopen a run after relaunch
- **GIVEN** an action has been queued or delivered
- **WHEN** the app is closed, reopened, and that run is selected from the Critiques list
- **THEN** its outbox retains the action and status and is not merged into any other run

#### Scenario: Run removed
- **GIVEN** a run has both pending and delivered actions
- **WHEN** the user removes the run, individually or through "Remove all"
- **THEN** its outbox and any temporary copies are removed and no request is sent to Figma
