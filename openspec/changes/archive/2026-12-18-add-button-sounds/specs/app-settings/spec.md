# Spec Delta

## MODIFIED Requirements

### Requirement: Settings fields
The Settings screen SHALL provide a field for the Figma personal access token, toggles for including frame images (default on), showing the comment author (default off) and playing button sounds (default on), and an optional Node path. It SHALL NOT provide fields for the Figma page URL or the run name, which are entered on the Critique screen.

#### Scenario: First launch defaults
- **GIVEN** the app has never been configured
- **WHEN** the user opens Settings
- **THEN** the token and Node path are empty, the images toggle is on, the author toggle is off and the sound toggle is on

#### Scenario: No page fields
- **WHEN** the user opens Settings
- **THEN** there is no field for the Figma page URL or the run name

## ADDED Requirements

### Requirement: Button sound credit
The Settings screen SHALL credit Josh Comeau as the author of the button sounds, with a link to his button-sounds project, in the footer next to the existing logo credit.

#### Scenario: Credit shown
- **WHEN** the user opens Settings
- **THEN** the footer names Josh Comeau as the author of the button sounds and links to his button-sounds project
