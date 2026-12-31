# Spec Delta

## ADDED Requirements

### Requirement: Saved run confirmation
After "Download markdown" copies a run, the Critique screen SHALL confirm it in a modal dialog that names the folder the copy was saved to. The dialog SHALL close with its "Ok" button or Escape and leave the critique unchanged. The saved folder SHALL NOT also be shown in the output area. Cancelling the folder chooser or a failed copy SHALL NOT open the dialog.

#### Scenario: Successful download is confirmed in a dialog
- **GIVEN** a critique is displayed
- **WHEN** the user exports it as MD and chooses a destination folder, and the copy succeeds
- **THEN** a "Run saved" dialog opens and shows the full path of the folder that was created
- **AND** no "Saved to" output line is shown on the Critique screen

#### Scenario: Dismissing the dialog
- **GIVEN** the "Run saved" dialog is open
- **WHEN** the user clicks "Ok" or presses Escape
- **THEN** the dialog closes and the same critique is still displayed

#### Scenario: Cancelled chooser shows no dialog
- **WHEN** the user cancels the folder chooser
- **THEN** no dialog opens, nothing is copied and no error is shown

#### Scenario: Failed copy shows the error, not the dialog
- **WHEN** the copy fails
- **THEN** the "Could not save the run" error is shown and no "Run saved" dialog opens
