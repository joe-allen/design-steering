## MODIFIED Requirements

### Requirement: Progress and single run
While a run is in progress the app SHALL show the scripts' output as it arrives and SHALL NOT allow a second run to start.

#### Scenario: Live output
- **WHEN** a run is in progress
- **THEN** progress lines from the scripts (such as the resolved page name and the number of PNGs saved) appear in the app as they are printed

#### Scenario: Button disabled during run
- **WHEN** a run is in progress
- **THEN** the Critique screen shows a loading indicator and the current step in place of the page input form and the toolbar, so "Get critique" and "Pull from Figma" are unavailable until the run finishes or fails
