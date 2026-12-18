# button-sounds Specification

## Purpose

Gives every button in the app the same press and release sound, and lets the user turn that sound off in Settings.

## Requirements

### Requirement: Shared button sound
Every button in the app SHALL play the same press sound when it is pressed and the same release sound when it is released. The sound SHALL apply to buttons added later without each button configuring its own sound.

#### Scenario: Press and release a button
- **WHEN** the user presses and then releases any button in the app
- **THEN** the press sound plays on press and the release sound plays on release

#### Scenario: Keyboard activation
- **WHEN** the user activates a focused button with Enter or Space
- **THEN** the press sound plays

#### Scenario: Newly added button
- **GIVEN** a button is added to any screen without sound code
- **WHEN** the user presses it
- **THEN** it plays the same press and release sounds as every other button

### Requirement: Menu item selection sound
Selecting an item in the Critique download menu SHALL play the existing selection sound. The selection sound SHALL follow the sound setting in the same way as button sounds.

#### Scenario: Select a menu item
- **WHEN** the user selects MD or PDF in the Critique download menu
- **THEN** the selection sound plays, unless the sound setting is off

### Requirement: Sound setting controls button sounds
The app SHALL play button sounds only while the sound setting is on. The sound setting SHALL be on by default, SHALL be saved with the other Settings values, and SHALL take effect in the running app when Settings is saved without restarting.

#### Scenario: Default on
- **GIVEN** the app has never been configured
- **WHEN** the user presses a button
- **THEN** the press and release sounds play

#### Scenario: Sound off
- **GIVEN** the sound setting is off
- **WHEN** the user presses or releases any button
- **THEN** no button sound plays

#### Scenario: Toggle applies on save
- **GIVEN** the user turns the sound setting off in Settings
- **WHEN** the user saves
- **THEN** button presses are silent immediately, and remain silent after the app is closed and reopened

### Requirement: Sound never blocks actions
A button's sound SHALL NOT delay, prevent, or change the button's action. If the sound cannot load or play, the app SHALL NOT show an error to the user and the button SHALL still perform its action.

#### Scenario: Audio unavailable
- **GIVEN** the sound file cannot be loaded or played
- **WHEN** the user presses a button
- **THEN** the button performs its action and no error message is shown
