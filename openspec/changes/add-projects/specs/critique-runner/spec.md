# Spec Delta

## MODIFIED Requirements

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
- **GIVEN** a run folder left by a failed run, which History does not list
- **WHEN** all runs are deleted
- **THEN** that folder is deleted too

#### Scenario: Partial failure
- **GIVEN** one run folder cannot be deleted
- **WHEN** all runs are deleted
- **THEN** the other run folders are still deleted, the error names the run that remains, and the remembered page URL is kept
