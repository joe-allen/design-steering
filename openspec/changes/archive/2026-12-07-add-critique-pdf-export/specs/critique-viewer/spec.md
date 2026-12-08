# Spec Delta

## ADDED Requirements

### Requirement: Critique download control
The critique screen toolbar SHALL offer a download control with MD and PDF formats. Exporting as MD SHALL ask for a folder and save a copy of the run there. Choosing a format from its menu SHALL select that format and immediately export in it, and clicking the download button SHALL export in the currently selected format.

#### Scenario: Print a critique to PDF
- **GIVEN** a critique is displayed and PDF is selected in the download menu
- **WHEN** the user clicks the download button
- **THEN** the system print sheet opens for the critique

#### Scenario: Choose PDF from the menu
- **GIVEN** a critique is displayed and MD is selected
- **WHEN** the user chooses PDF from the download menu
- **THEN** PDF becomes the selected format and the system print sheet opens for the critique

### Requirement: Export critique to PDF
Exporting as PDF SHALL open the system print sheet for the displayed critique so the user can save it as a PDF. The printed output SHALL include the critique content with its pins and threads, and SHALL exclude app chrome such as the sidebar and controls.

#### Scenario: Pins and threads are printed
- **GIVEN** a critique with pins and comment threads
- **WHEN** it is printed
- **THEN** the output shows the pins and every thread's content, including any that are collapsed or hover-only on screen

#### Scenario: App chrome is hidden
- **WHEN** a critique is printed
- **THEN** the sidebar, toolbar and download controls do not appear in the output
