## MODIFIED Requirements

### Requirement: Run sequence
A run SHALL execute the fetch script and then the generate script on the folder the fetch produced, using the saved Settings values together with the page URL and run name given for that run. If the desktop fetch produces a partial candidate, generation and publication SHALL wait for explicit acceptance.

#### Scenario: Successful run
- **GIVEN** a valid token is saved and a page URL is given for the run
- **WHEN** the user clicks "Get critique" or "Sync"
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

### Requirement: Run storage
Each run SHALL be written to its own folder under the app's data folder, using the same naming as the command-line scripts (`<name>-design-critique`, then `-1`, `-2` for repeats), and an existing run folder SHALL NOT be overwritten by a run that is not a replacement. A complete run started to replace an existing run (a sync) SHALL be fetched and generated in private staging, and SHALL replace that run's folder, keeping its folder name and id, only after it has fully succeeded. If replacement fails before installation, the existing run folder SHALL be left exactly as it was and no staged or backup files SHALL remain. Once installed, the new run SHALL be kept even if cleanup fails.

#### Scenario: Repeat run
- **GIVEN** a run folder named `home-design-critique` already exists
- **WHEN** another run for the same page, not started as a replacement, completes
- **THEN** its output is in `home-design-critique-1` and the earlier folder is unchanged

#### Scenario: Replacement succeeds
- **GIVEN** a run folder named `home-design-critique` exists
- **WHEN** a replacement run for it completes
- **THEN** `home-design-critique` holds the new run's files, no `home-design-critique-1` is created, and the folder name and id are unchanged

#### Scenario: Replacement fails
- **GIVEN** a run folder named `home-design-critique` exists
- **WHEN** a replacement run fails during fetch, generation or the swap
- **THEN** `home-design-critique` holds exactly its earlier files, including its outbox, and no staged or backup files remain

#### Scenario: Replacement is partial
- **GIVEN** a replacement run finds unreadable layers
- **WHEN** the user accepts the partial candidate
- **THEN** it is saved as a new run in its own folder and the existing run is unchanged

#### Scenario: Backup cleanup fails after installation
- **WHEN** the new run is in place but the old backup cannot be fully removed
- **THEN** the sync succeeds with a visible cleanup warning, and the app retries cleanup at startup
