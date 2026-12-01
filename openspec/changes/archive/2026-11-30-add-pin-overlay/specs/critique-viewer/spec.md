# Spec Delta

## ADDED Requirements

### Requirement: Pin overlay on frame images
The Comments screen SHALL show each frame image as the run's clean PNG with its numbered pin circles drawn over it from the run's pin data. Each circle SHALL have the same colour, white outline, number and centre as the circle in the image with pins drawn in, and the same size relative to the image, except that it SHALL never be shown smaller than 32px across (outline included). The full-size image viewer SHALL show the same circles.

#### Scenario: Pins match the image with pins drawn in
- **GIVEN** a run whose frame has pins 1 and 2, including one near the frame's edge
- **WHEN** the critique is shown
- **THEN** the clean image is displayed with circles numbered 1 and 2, each centred where the image with pins drawn in has that circle and kept inside the frame in the same way

#### Scenario: Image shown at a different size
- **WHEN** the window is resized or the layout switches between one and two columns
- **THEN** the circles scale with the image and stay over the same points of the design

#### Scenario: Large frame shown small
- **GIVEN** a frame whose exported circles would be shown less than 32px across at the current display size
- **WHEN** the critique or the full-size viewer is shown
- **THEN** each circle and its number are enlarged to 32px across on screen, centred on the same point and kept inside the image, while the exported PNGs are unchanged

#### Scenario: Full-size viewer
- **WHEN** the user opens a frame image in the full-size viewer
- **THEN** the viewer shows the clean image with the same numbered circles over it

#### Scenario: Pin data missing or unreadable
- **GIVEN** the run's pin data is missing, cannot be parsed, or has no entry for an image
- **WHEN** the critique is shown
- **THEN** that image is shown clean without circles, and the rest of the critique and its thread actions work as usual

#### Scenario: Untrusted pin data
- **GIVEN** the run's pin data contains a pin whose number is not a positive whole number or whose position is not a finite number
- **WHEN** the critique is shown
- **THEN** that pin is not drawn, no markup from the pin data is inserted, and the other pins are drawn

## MODIFIED Requirements

### Requirement: Download a run
The "Download markdown" action SHALL copy the fetched snapshot and its supporting files (Markdown, comments JSON, frame images with pins drawn in, title if present, and source record if present) into a folder the user chooses, so the relative image links keep working. It SHALL NOT overwrite an existing folder or copy any outbox, local reply, or local delivery state, and SHALL NOT copy the clean frame images or the pin data that the app uses for its overlay.

#### Scenario: Successful download
- **WHEN** the user clicks "Download markdown" and chooses a destination folder
- **THEN** a copy of the snapshot and its supporting files is created inside it, and opening its markdown file shows the images with their numbered pins

#### Scenario: Overlay files are not exported
- **GIVEN** the run has clean frame images and pin data
- **WHEN** the user downloads the run
- **THEN** the download's `screens/` folder holds only the images with pins drawn in, and contains no clean images or pin data

#### Scenario: Local changes are not exported
- **GIVEN** the run has queued replies and confirmed delivery results
- **WHEN** the user downloads the run without fetching a fresh snapshot
- **THEN** the outbox and its contents are absent from the download, and the exported Markdown and comments JSON reflect the original fetch

#### Scenario: Name already taken
- **GIVEN** the chosen destination already contains a folder with the run's name
- **WHEN** the copy is made
- **THEN** it is placed in a new folder with the next free numeric suffix and the existing folder is unchanged

#### Scenario: Cancelled
- **WHEN** the user cancels the folder chooser
- **THEN** nothing is copied and no error is shown
