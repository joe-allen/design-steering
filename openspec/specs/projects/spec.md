# projects Specification

## Purpose
Defines projects: folders on the user's disk that hold a `DESIGN.md`, any `*-STEERING.md` files and copies of linked critiques, so a developer's coding agent can read a design's rules next to the critiques that test them. Covers creating projects, checking `DESIGN.md`, linking critiques, saving, and keeping linked copies current.

## Requirements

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

### Requirement: Create a project from a folder
Creating a project SHALL start with choosing a folder, and the project SHALL be named after that folder. If the folder has a `DESIGN.md` at its top level, the project SHALL use it. Otherwise the user SHALL choose to start from scratch or from a starter. Creating a project SHALL NOT overwrite or change any file already in the folder.

#### Scenario: Folder with a DESIGN.md
- **GIVEN** the chosen folder has a `DESIGN.md`
- **WHEN** the user creates the project
- **THEN** the project is created and opened, and the existing `DESIGN.md` is unchanged

#### Scenario: Folder without a DESIGN.md
- **GIVEN** the chosen folder has no `DESIGN.md`
- **WHEN** the user creates the project
- **THEN** the app offers "Start from scratch" and "Use a starter", and writes nothing until one is completed

#### Scenario: Folder chooser cancelled
- **WHEN** the user cancels the folder chooser
- **THEN** no project is created and no error is shown

#### Scenario: Folder is already a project
- **GIVEN** the chosen folder is already in the projects list
- **WHEN** the user creates a project from it
- **THEN** the existing project opens and no second entry is added

### Requirement: Start from scratch
Starting from scratch SHALL ask for a design name, a primary color, optional secondary, tertiary and neutral colors, and a heading font and a body font, and SHALL write a `DESIGN.md` holding these as tokens followed by the format's sections in order, each with a short prompt to fill in. The written file SHALL pass the DESIGN.md check with no errors.

#### Scenario: Minimal answers
- **GIVEN** the user enters only a design name and a primary color
- **WHEN** the user creates the file
- **THEN** a `DESIGN.md` is written with those values and default fonts, and checking it reports no errors

#### Scenario: Required values missing
- **WHEN** the design name or primary color is empty
- **THEN** the file is not written and the form says which value is missing

### Requirement: Start from a starter
Picking a starter SHALL list the DESIGN.md files from Google's DESIGN.md examples and VoltAgent's awesome-design-md collection at a fixed commit of each, and SHALL download the chosen file from GitHub at that commit and write it unchanged as the project's `DESIGN.md`. Each starter SHALL show its source and license, and a starter based on a brand SHALL be labelled as inspired by that brand.

#### Scenario: Use a starter
- **WHEN** the user picks the "airbnb" starter
- **THEN** its `DESIGN.md` is written to the project folder byte for byte, and the list showed it as inspired by Airbnb from VoltAgent's collection under the MIT license

#### Scenario: GitHub unreachable
- **GIVEN** the computer is offline or GitHub does not respond
- **WHEN** the user picks a starter
- **THEN** the app says the starter could not be downloaded, writes nothing, and the user can pick again or start from scratch

#### Scenario: Unusable download
- **WHEN** a starter download fails, is not text, or is larger than the app accepts
- **THEN** no `DESIGN.md` is written and the app says the starter could not be used

### Requirement: Project files
A project SHALL show its `DESIGN.md` and each file at the top level of its folder whose name ends in `-STEERING.md`, ignoring case, and SHALL open a file, or the folder itself, in the user's default app. The app SHALL NOT edit the content of these files.

#### Scenario: Files listed
- **GIVEN** the folder has `DESIGN.md`, `UX-STEERING.md`, `brand-steering.md` and `notes.md`
- **WHEN** the project is shown
- **THEN** `DESIGN.md`, `UX-STEERING.md` and `brand-steering.md` are listed and `notes.md` is not

#### Scenario: Open in the user's editor
- **WHEN** the user opens `UX-STEERING.md` from the project
- **THEN** it opens in the default app for markdown files and the app does not change it

### Requirement: Check DESIGN.md
The app SHALL check the project's `DESIGN.md` with the bundled DESIGN.md linter when the project opens, after Save or Save As, when the app window regains focus, and on request. It SHALL show the number of errors, warnings and notes, and each finding's location and message as plain text. Checking SHALL NOT need an AI model or an API key.

#### Scenario: Findings shown
- **GIVEN** `DESIGN.md` has a button whose text and background contrast is 3.52:1
- **WHEN** the project opens
- **THEN** the check shows a warning naming that component and its contrast ratio

#### Scenario: Edited outside the app
- **GIVEN** the project is open and the user fixes an error in `DESIGN.md` in their editor
- **WHEN** the user returns to the app
- **THEN** the check runs again and the error is gone

#### Scenario: Untrusted findings
- **GIVEN** `DESIGN.md` contains HTML in a token name that appears in a finding
- **WHEN** the findings are shown
- **THEN** the HTML is shown as text and no markup from it is inserted

#### Scenario: No DESIGN.md
- **GIVEN** the project folder no longer has a `DESIGN.md`
- **WHEN** the check runs
- **THEN** it says `DESIGN.md` is missing instead of showing findings

### Requirement: Checking runs alongside Figma runs
Checking `DESIGN.md` SHALL NOT wait for, block, or be blocked by a Figma run in progress. If no suitable Node is found, the project SHALL still open and work, and the check SHALL show the same Node requirement message as a run does.

#### Scenario: Check during a run
- **GIVEN** a Figma run is in progress
- **WHEN** the user opens a project
- **THEN** its `DESIGN.md` is checked and the run continues

#### Scenario: Node missing
- **GIVEN** no Node 22.9 or later can be found
- **WHEN** the user opens a project
- **THEN** its files and links are shown, and the check says Node 22.9 or later is required and how to proceed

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

### Requirement: Unsaved changes
Link changes that are not saved SHALL be shown as unsaved, SHALL be kept by the app across navigation and restarts, and SHALL NOT be written to the project folder before Save. The project SHALL also show as unsaved while the newest run of a linked page has not been copied into the folder, unless its copy was changed.

#### Scenario: Pending link survives a restart
- **GIVEN** the user linked a page and did not save
- **WHEN** the app is closed and reopened
- **THEN** the project still shows the link as unsaved, and `design-steering.json` in the folder does not include it

#### Scenario: Saved
- **WHEN** the user saves a project with unsaved changes
- **THEN** it no longer shows as unsaved

### Requirement: Save As
Save As SHALL let the user choose another folder, save the project there (its `DESIGN.md`, `*-STEERING.md` files, links and linked critique copies), and switch the project to that folder. If the folder already holds any of these files, the user SHALL choose once to replace them or keep the files already there. The previous folder SHALL NOT be changed.

#### Scenario: Save As into an empty folder
- **WHEN** the user chooses Save As and an empty folder
- **THEN** the project's files, `design-steering.json` and critique copies are written there, the project is named after and points to the new folder, and the previous folder is unchanged

#### Scenario: Keep the files already there
- **GIVEN** the chosen folder already has its own `DESIGN.md`
- **WHEN** the user chooses "Keep the files already there"
- **THEN** that `DESIGN.md` is unchanged, the links and missing critique copies are saved there, and the project points to that folder

#### Scenario: Replace
- **GIVEN** the chosen folder already has a `DESIGN.md`
- **WHEN** the user chooses "Replace"
- **THEN** it is replaced by the project's `DESIGN.md`

#### Scenario: Cancelled
- **WHEN** the user cancels the folder chooser or the replace question
- **THEN** nothing is written and the project still points to its previous folder

### Requirement: Missing project folder
If a project's folder cannot be found, the project SHALL say so, SHALL still show its last known links, and SHALL offer Save As and removal from the list.

#### Scenario: Folder moved
- **GIVEN** the user moved a project's folder in their file manager
- **WHEN** they open the project
- **THEN** the app says the folder was not found, shows the last known links, and Save As to the moved folder with "Keep the files already there" makes the project work again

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

### Requirement: Replace with latest
For a linked page whose copy was left as it is because it was changed, the project SHALL offer "Replace with latest", which after confirmation SHALL replace the copy with the newest run of that page.

#### Scenario: Replace a changed copy
- **GIVEN** `critiques/home/` was changed and a newer run of "home" exists
- **WHEN** the user chooses "Replace with latest" and confirms
- **THEN** `critiques/home/` holds the newest run and the hand-made changes are gone

#### Scenario: Not confirmed
- **WHEN** the user cancels the confirmation
- **THEN** the copy is unchanged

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

### Requirement: Project manifest
`design-steering.json` SHALL record, for each link, the page URL, run name, title, the copy's folder name under `critiques/`, and what the app last wrote there. It SHALL NOT contain the Figma token or anything from a run's outbox. If it cannot be read, the project SHALL say so and Save SHALL NOT overwrite it.

#### Scenario: No secrets
- **GIVEN** a token is saved in Settings
- **WHEN** a project is saved
- **THEN** the token text appears nowhere in `design-steering.json` or under `critiques/`

#### Scenario: Unreadable manifest
- **GIVEN** `design-steering.json` in the folder is not valid
- **WHEN** the project is opened and the user saves
- **THEN** the app says the file cannot be read, the file is unchanged, and nothing else is written

#### Scenario: Changed outside the app
- **GIVEN** `design-steering.json` was changed outside the app, for example by pulling from git, and the project has no unsaved changes
- **WHEN** the project is opened
- **THEN** the project shows the links from the folder's file

#### Scenario: Changed outside the app with unsaved changes
- **GIVEN** `design-steering.json` was changed outside the app and the project also has unsaved link changes
- **WHEN** the project is opened
- **THEN** the app asks whether to keep the folder's links or the unsaved ones, and changes nothing until the user chooses

### Requirement: Limits on writing in a project folder
In a project folder, the app SHALL only: create `DESIGN.md` when creating the project; write `design-steering.json`; create or replace the critique copies it wrote under `critiques/` that are unchanged or that the user chose to replace; and in Save As, copy the project's files into the chosen folder, replacing existing files only if the user chose to. It SHALL NOT delete or change any other file, and SHALL NOT write outside the folder.

#### Scenario: Other files untouched
- **GIVEN** the folder holds source code, a copy of an unlinked critique, and a `critiques/notes.md` the user wrote
- **WHEN** the project is saved or updated after a run
- **THEN** none of those files are changed

#### Scenario: Tampered manifest
- **GIVEN** `design-steering.json` names a copy folder such as `../outside` or an absolute path, or `critiques/` is a link to another place
- **WHEN** the project is saved or updated
- **THEN** nothing is written for that link and the app says the link's folder name is not allowed
