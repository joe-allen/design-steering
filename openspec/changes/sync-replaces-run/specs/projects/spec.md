## MODIFIED Requirements

### Requirement: Update linked projects after a new run
When a new run is saved from "Get comments", "Sync" or an accepted partial export, and its page matches a saved link, the app SHALL replace that page's copy in each linking project's folder with the new run and then show a notice naming the projects updated and those skipped, with the reason. It SHALL skip a copy changed since the app last wrote it and a project whose folder is missing.

#### Scenario: Two projects updated
- **GIVEN** "home" is linked and saved in projects "acme-web" and "acme-mobile"
- **WHEN** "Sync" for "home" succeeds
- **THEN** `critiques/home/` in both folders holds the new run, and a notice says both were updated

#### Scenario: Changed copy skipped
- **GIVEN** someone ticked boxes in `critiques/home/` in "acme-web"
- **WHEN** a new run of "home" is saved
- **THEN** that copy is unchanged, other linking projects are updated, and the notice says "acme-web" was skipped because its copy was changed

#### Scenario: Folder missing
- **GIVEN** the folder of a project linking "home" cannot be found
- **WHEN** a new run of "home" is saved
- **THEN** the other projects are updated and the notice names the skipped project and says its folder was not found

#### Scenario: Unsaved link
- **GIVEN** "home" was linked to a project but not saved
- **WHEN** a new run of "home" is saved
- **THEN** nothing is written to that project's folder, and the project shows as unsaved

#### Scenario: Local only
- **WHEN** linked projects are updated after a run
- **THEN** nothing is sent to Figma, and no run or outbox is changed

#### Scenario: Discarded partial export
- **WHEN** the user discards a partial export of a linked page
- **THEN** no project is updated

### Requirement: Pull a linked page
A project SHALL offer "Sync", labeled with the Figma logo beside the word like the Critique screen action, for each linked page. It SHALL fetch the page URL and run name recorded in the link, under the same rules as "Sync" on the Critique screen: when the app already has a run of that page, the newest such run SHALL be replaced in place, including the confirmation when it has unsent work; when it has none, a new run SHALL be created.

#### Scenario: No run of the page in the app
- **GIVEN** a project folder cloned from a teammate links "home", and the app has no run of it
- **WHEN** the user chooses "Sync" for "home"
- **THEN** a run starts for the recorded page URL and run name, and when it succeeds the project's copy of "home" is updated

#### Scenario: A run of the page exists
- **GIVEN** the app has a run of "home"
- **WHEN** the user chooses "Sync" for "home" and it succeeds
- **THEN** that run is replaced rather than a second run being added, and the project's copy of "home" is updated

#### Scenario: Run already in progress
- **GIVEN** a run is in progress
- **WHEN** the project is shown
- **THEN** "Sync" is unavailable for its pages until the run finishes or fails
