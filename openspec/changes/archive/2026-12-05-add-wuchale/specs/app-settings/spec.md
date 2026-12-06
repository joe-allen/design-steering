# Spec Delta

## ADDED Requirements

### Requirement: Interface language preference
Settings SHALL offer a labeled, keyboard-accessible picker with English and Español. Selection SHALL immediately update app-authored Settings and navigation text, including accessible labels, and the document language without resetting the screen or unsaved edits.

#### Scenario: Switch without saving the form
- **GIVEN** Settings is open with an unsaved Node path
- **WHEN** the user selects Español
- **THEN** Settings and navigation use Spanish, the document language is `es`, and the Node path remains edited but unsaved
- **AND** selecting English restores English text and the document language `en`

#### Scenario: Restore offline
- **WHEN** the user selects Español and relaunches offline
- **THEN** the app restores Spanish navigation and Settings without requiring a network connection

#### Scenario: Default language
- **WHEN** there is no stored preference or the stored language is unsupported
- **THEN** the app starts in English with the language picker usable

### Requirement: Language selection preserves source content
Changing the interface language SHALL NOT translate or rewrite critiques, comments, replies, project names or exported content.

#### Scenario: Read a critique after switching
- **WHEN** a user selects Español and reopens a critique containing comments in multiple languages
- **THEN** the critique and each comment retain their original text

## MODIFIED Requirements

### Requirement: Settings map to script options
Each run option SHALL correspond to its existing script option: page URL and run name from Comments, and token, images toggle and author toggle from Settings. The interface language SHALL NOT be passed to the scripts.

#### Scenario: Run name used as folder name
- **WHEN** the run name "checkout" is entered on the Comments screen
- **THEN** the run folder is named `checkout-design-critique` (or its next free numbered form)

#### Scenario: Images off
- **GIVEN** the images toggle is off
- **WHEN** a run completes
- **THEN** no frame images are exported, the run still succeeds, and the preview lists every comment under "General comments" without images

#### Scenario: Author shown
- **GIVEN** the author toggle is on
- **WHEN** a run completes
- **THEN** each comment in the generated markdown is followed by its author's handle in parentheses
