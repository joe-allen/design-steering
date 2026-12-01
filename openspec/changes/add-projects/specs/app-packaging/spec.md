# Spec Delta

## MODIFIED Requirements

### Requirement: Scripts and runtime dependencies are bundled
The installed app SHALL include the fetch, generate, and push scripts, the project helper that checks `DESIGN.md` and fetches starters, and every runtime dependency they need, including the DESIGN.md linter, so that the user never runs `npm install`.

#### Scenario: Run with no install step
- **GIVEN** a machine with Node installed and no copy of the repository
- **WHEN** the user installs the app and runs the critique
- **THEN** the scripts start and draw the pin circles without any additional download or install

#### Scenario: Push with no install step
- **GIVEN** the user has installed the app and Node, but has no copy of the repository
- **WHEN** the user confirms a push with a valid write-scoped token
- **THEN** the app runs the bundled push script without requiring an additional install or the source checkout

#### Scenario: Check DESIGN.md with no install step
- **GIVEN** the user has installed the app and Node, but has no copy of the repository and has never installed the DESIGN.md linter
- **WHEN** the user opens a project
- **THEN** its `DESIGN.md` is checked by the bundled linter without any additional download or install

### Requirement: Development tooling is not shipped
The installer SHALL contain only the dependencies the scripts need at runtime, and SHALL NOT contain OpenSpec or other development tooling.

#### Scenario: Installer contents
- **WHEN** the bundled dependency folder is inspected
- **THEN** it contains the image library, the DESIGN.md linter and their own dependencies, and does not contain OpenSpec
