## MODIFIED Requirements

### Requirement: Projects list
The Projects list screen SHALL list the projects the app knows about, most recently used first, each by its folder name and path, and SHALL let the user start a new project or open an existing one. A project counts as used when it is created or saved; opening it does not change its place. It SHALL provide a search box that filters the list to projects whose folder name or path contains the typed text, ignoring case. Removing a project from the list SHALL forget it in the app only and SHALL NOT change anything in its folder.

#### Scenario: List projects
- **GIVEN** the app knows two project folders, `~/code/acme-web` and `~/code/acme-mobile`
- **WHEN** the user opens the Projects list screen
- **THEN** both are listed as "acme-web" and "acme-mobile" with their paths

#### Scenario: Most recently used first
- **GIVEN** `acme-web` was saved yesterday and `acme-mobile` was saved today
- **WHEN** the Projects list screen or the sidebar's Projects group is shown
- **THEN** "acme-mobile" is listed before "acme-web"

#### Scenario: Opening does not reorder
- **GIVEN** `acme-mobile` was saved today and `acme-web` yesterday
- **WHEN** the user opens `acme-web` without saving
- **THEN** "acme-mobile" is still listed before "acme-web"

#### Scenario: No projects yet
- **WHEN** the app knows no projects
- **THEN** the Projects list screen says there are no projects yet and offers "New project"

#### Scenario: Filter by name
- **GIVEN** projects "acme-web" and "acme-mobile"
- **WHEN** the user types "web"
- **THEN** only "acme-web" is listed

#### Scenario: No matches
- **WHEN** the typed text matches no project
- **THEN** the list is empty and says no projects match

#### Scenario: Remove a project from the list
- **WHEN** the user removes a project from the list and confirms
- **THEN** it is no longer listed, including in the sidebar, and its folder and every file in it are unchanged

### Requirement: Link critiques by page
The user SHALL be able to link critiques to a project when creating it and later. A link SHALL identify a Figma page by the page URL and run name recorded with a critique, so all runs of that page count as one link. Only critiques with a readable record SHALL be linkable. The choices SHALL show each page once, with its title and newest run date, and mark partial exports.

#### Scenario: Several runs of one page
- **GIVEN** the Critiques list holds `home-design-critique` and `home-design-critique-1`, both for the same page URL and run name
- **WHEN** the user links critiques
- **THEN** that page is offered once, dated by the newer run

#### Scenario: Older run without a record
- **GIVEN** a run has no readable source record
- **WHEN** the user links critiques
- **THEN** that run is not offered as a link

#### Scenario: Link while creating
- **WHEN** the user creates a project and selects two pages to link
- **THEN** the new project holds both links and saving it copies both critiques

#### Scenario: Already linked
- **GIVEN** a page is already linked to the project
- **WHEN** the user links critiques again
- **THEN** that page is shown as linked and cannot be added twice

### Requirement: Unlink a critique
Unlinking a critique SHALL remove only the link. It SHALL NOT delete any run, and SHALL NOT delete or change the critique's copy in the project folder.

#### Scenario: Unlink and save
- **GIVEN** the page "home" is linked and its copy is in `critiques/home/`
- **WHEN** the user unlinks it and saves
- **THEN** the link is gone from `design-steering.json`, `critiques/home/` is unchanged, and the run is still in the Critiques list

### Requirement: Save a project
Save SHALL write the project's links to `design-steering.json` in its folder, and SHALL make `critiques/<name>/` hold a copy of the newest run of each linked page with the files "Download markdown" exports. A page's `<name>` SHALL stay the same across saves and be unique in the project. A copy changed since the app last wrote it SHALL be left as it is and reported.

#### Scenario: First save
- **GIVEN** a project links the pages "home" and "checkout" and has never been saved
- **WHEN** the user saves
- **THEN** `design-steering.json` lists both links, and `critiques/home/` and `critiques/checkout/` hold each page's newest run with its markdown, comments JSON, images with pins drawn in and source record, and no outbox, clean images or pin data

#### Scenario: Newer run since the last save
- **GIVEN** `critiques/home/` is unchanged since the app wrote it and a newer run of "home" exists
- **WHEN** the user saves
- **THEN** `critiques/home/` is replaced by the newer run

#### Scenario: Copy changed in the folder
- **GIVEN** someone ticked a box in the markdown in `critiques/home/`
- **WHEN** the user saves
- **THEN** `critiques/home/` is left as it is and the app says it was not updated because it was changed

#### Scenario: Nothing new
- **GIVEN** every copy matches the newest run of its page
- **WHEN** the user saves
- **THEN** no critique copy is rewritten

#### Scenario: No run of a linked page in the app
- **GIVEN** every run of a linked page was deleted from the Critiques list
- **WHEN** the user saves
- **THEN** that page's copy in the folder is kept and the project offers to pull the page from Figma

#### Scenario: Two pages with the same title
- **GIVEN** two linked pages are both titled "Home"
- **WHEN** the project is saved
- **THEN** their copies are in two different folders under `critiques/`

#### Scenario: Folder name already used
- **GIVEN** `critiques/home/` already exists and was not written by the app for this link
- **WHEN** the page "home" is saved for the first time
- **THEN** its copy goes into a different, unused folder under `critiques/` and `critiques/home/` is unchanged

### Requirement: Pull a linked page
A project SHALL offer "Pull from Figma" for each linked page. It SHALL start a run for the page URL and run name recorded in the link, under the same rules as "Pull from Figma" on the Critique screen.

#### Scenario: No run of the page in the app
- **GIVEN** a project folder cloned from a teammate links "home", and the app has no run of it
- **WHEN** the user chooses "Pull from Figma" for "home"
- **THEN** a run starts for the recorded page URL and run name, and when it succeeds the project's copy of "home" is updated

#### Scenario: Run already in progress
- **GIVEN** a run is in progress
- **WHEN** the project is shown
- **THEN** "Pull from Figma" is unavailable for its pages until the run finishes or fails
