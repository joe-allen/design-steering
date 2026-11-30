# Spec Delta

## ADDED Requirements

### Requirement: Frame image files
When images are on, the fetch script SHALL write a `screens/` folder in the run folder holding, for each frame, a PNG with the numbered pin circles drawn in (the image the Markdown links to), a clean PNG of the same frame and size without circles, and pin data giving each pin's number, its position and the circle size relative to that frame. A pin left out of one SHALL be left out of the others.

#### Scenario: Images on
- **GIVEN** a page with two commented frames
- **WHEN** the fetch script runs with images on
- **THEN** `screens/` holds both frames' PNGs with pins drawn in, a clean PNG of each frame, and pin data with an entry for each image listing its pins

#### Scenario: Pin without a position
- **GIVEN** a thread whose position in the frame cannot be determined
- **WHEN** the fetch script runs
- **THEN** that pin is in neither the PNG with pins drawn in nor the pin data, and the other pins are in both

#### Scenario: Images off
- **WHEN** the fetch script runs with images off
- **THEN** the run folder has no `screens/` folder, clean PNGs or pin data

## MODIFIED Requirements

### Requirement: Generate without images
The generate script SHALL succeed when the run folder has no `screens` folder, listing every comment under "General comments".

#### Scenario: Run fetched without images
- **GIVEN** a run folder created with images turned off
- **WHEN** the generate script runs on it
- **THEN** it writes the markdown with all comments under "General comments" and exits successfully
