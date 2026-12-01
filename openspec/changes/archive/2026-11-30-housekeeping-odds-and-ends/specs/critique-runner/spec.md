## ADDED Requirements

### Requirement: Frame and thread order
The fetch script SHALL order the commented frames by their lowest pin number, ascending, and number them "1.", "2." and so on in that order. Within a frame, threads SHALL be ordered by pin number ascending, then by creation time.

#### Scenario: Frames read from pin 1 upward
- **GIVEN** one frame holds pins 10, 11 and 12 and another holds pins 1 to 4
- **WHEN** the fetch script writes the comments
- **THEN** the frame with pins 1 to 4 is "1." and the frame with pins 10 to 12 is "2."

#### Scenario: Threads within a frame
- **GIVEN** a frame holds pins 3, 1 and 2
- **WHEN** the fetch script writes the comments
- **THEN** that frame's threads appear as 1, 2, 3

## MODIFIED Requirements

### Requirement: Run source record
The fetch script SHALL write `source.json` in each run folder when the fetch succeeds, holding the page URL, the run name and a title (the run name as given, else the Figma page name), so the run can be synced later and headed. The record SHALL NOT contain the token. The destination SHALL be checked against the snapshot before sending a batch. The generate script SHALL head the critique with the title, or "Design critique" when it is missing.

#### Scenario: Record written
- **GIVEN** a run started with page URL A and run name "checkout"
- **WHEN** the run completes
- **THEN** its folder holds a record with page URL A, run name "checkout" and title "checkout"

#### Scenario: Record without a run name
- **GIVEN** a run started with no run name on a page named "Checkout"
- **WHEN** the run completes
- **THEN** its record holds the page URL, an empty run name and the title "Checkout"

#### Scenario: Heading from the record
- **GIVEN** a run folder whose record has the title "Checkout Flow"
- **WHEN** the critique is generated
- **THEN** its first heading is "Checkout Flow"

#### Scenario: Older run without a title
- **GIVEN** a run folder with no record or no title
- **WHEN** the critique is generated
- **THEN** its first heading is "Design critique"

#### Scenario: Token never recorded
- **GIVEN** a saved token
- **WHEN** a run completes
- **THEN** the token text appears nowhere in the run's record

#### Scenario: Record travels with the run
- **WHEN** the user downloads a run
- **THEN** the copied folder includes the record, and the markdown, JSON and images are unaffected by it

#### Scenario: Record cannot be written
- **WHEN** the record cannot be written after the comments are fetched
- **THEN** the run fails with an error message and does not appear in History

#### Scenario: Source and snapshot do not agree
- **WHEN** a batch is requested for a run with a missing, invalid, or inconsistent source record
- **THEN** no write is made, the queue is preserved, and the app explains that a fresh run is needed
