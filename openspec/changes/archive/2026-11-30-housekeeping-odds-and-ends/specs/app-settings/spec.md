## MODIFIED Requirements

### Requirement: App version shown
The Settings screen SHALL show the version of the running app in its footer, as "v" followed by the version number from the app's `package.json`. It SHALL NOT show a placeholder.

#### Scenario: Installed release
- **GIVEN** the 0.1.0 release is installed
- **WHEN** the user opens Settings
- **THEN** the footer shows "v0.1.0"

#### Scenario: After upgrading
- **GIVEN** a user upgrades from 0.1.0 to 0.2.0 by installing the newer build
- **WHEN** they open Settings
- **THEN** the footer shows "v0.2.0"
