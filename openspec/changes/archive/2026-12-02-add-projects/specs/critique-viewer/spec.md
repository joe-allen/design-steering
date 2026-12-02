# Spec Delta

## MODIFIED Requirements

### Requirement: Navigation
The app SHALL have a sidebar with Comments, Projects, History and Settings, SHALL show the Comments screen on launch, and SHALL mark the current screen as active.

#### Scenario: Launch
- **WHEN** the app starts
- **THEN** the Comments screen is shown and its sidebar item is marked active

#### Scenario: Switch screens
- **WHEN** the user selects History in the sidebar
- **THEN** the History screen is shown and its sidebar item is marked active

#### Scenario: Open Projects
- **WHEN** the user selects Projects in the sidebar
- **THEN** the Projects screen is shown and its sidebar item is marked active
