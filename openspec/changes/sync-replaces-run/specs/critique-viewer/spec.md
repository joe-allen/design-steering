## MODIFIED Requirements

### Requirement: Review and confirm a batch
On an unlocked run, "Save N updates" SHALL replace "Sync" when there are actions ready to send. It SHALL open a review showing the exact changes including reply text, and a notice that the saved token's account will be used, with a "Figma" link to the destination that opens in the system browser. Only "Send to Figma" SHALL dispatch that reviewed batch.

#### Scenario: Open the destination from the review
- **GIVEN** the push review is open
- **WHEN** the user clicks the "Figma" link in its notice
- **THEN** the destination opens in the system browser, the app does not navigate away, and the review stays open

#### Scenario: Review and cancel
- **GIVEN** two actions are queued on the displayed run
- **WHEN** the user opens the push review and cancels it
- **THEN** the same actions remain queued and no writes are sent

#### Scenario: No queue to push
- **WHEN** the displayed run has no actions ready to send
- **THEN** the toolbar shows "Sync" instead of a Save action

#### Scenario: Count actions rather than threads or keystrokes
- **GIVEN** the user drafts a reply and checks Done on the same thread
- **WHEN** they revise the reply
- **THEN** the toolbar still shows "Save 2 updates"; clearing the pending mark changes it to "Save 1 update", and discarding the reply restores "Sync"

### Requirement: Keep push and sync separate
Pushing SHALL NOT start a refresh run or write back into the generated critique. "Sync" SHALL only fetch, and SHALL NOT post anything to Figma.

#### Scenario: Revisit local actions
- **GIVEN** there are queued or sent actions on a run
- **WHEN** the user reopens that run from the Critiques list, including after relaunch
- **THEN** the app shows the recorded actions and statuses for that run

#### Scenario: Fetch while there are still pending actions
- **GIVEN** the user has locked the displayed run with actions still pending
- **WHEN** the user confirms the sync prompt and it succeeds
- **THEN** the replaced run shows no pending actions and nothing is posted

## REMOVED Requirements

### Requirement: Sync comments
**Reason**: Sync no longer starts a separate run that leaves the earlier one in place; it replaces the displayed run.
**Migration**: See "Sync replaces the displayed run".

## ADDED Requirements

### Requirement: Sync replaces the displayed run
The action, labeled "Sync" with the Figma logo beside the word, SHALL fetch the page the displayed critique came from, and on success SHALL replace that run in place and show it. It SHALL NOT add a second entry to the Critiques list. If the fetch is partial, the partial review SHALL apply and accepting it SHALL save a new run rather than replace the displayed one.

#### Scenario: Sync an opened run
- **GIVEN** a run for page A was opened from the Critiques list and the last page entered on the form was page B
- **WHEN** the user clicks "Sync"
- **THEN** page A is fetched, not page B, and the displayed run is replaced by the new contents when it succeeds

#### Scenario: Sync replaces rather than adds
- **WHEN** a sync completes
- **THEN** the Critiques list has the same number of entries as before, the entry is the same run, and its content is the newly fetched critique

#### Scenario: Failed sync keeps the run
- **WHEN** a sync fails
- **THEN** an error is shown and the displayed run is unchanged

#### Scenario: Run record unreadable
- **GIVEN** the displayed run's record is missing or unreadable
- **WHEN** the user clicks "Sync"
- **THEN** no run starts and a message tells the user to use "New page"

#### Scenario: Sync does not change the form
- **GIVEN** a sync ran for a page other than the last-used one
- **WHEN** the user later clicks "New page"
- **THEN** the URL input holds the last page URL entered on the form, not the synced page

### Requirement: Confirm before a sync discards unsent work
Before a sync fetches anything, the app SHALL check the displayed run for unsent replies, unsaved drafts and unsent queued actions. If any exist, it SHALL state how many will be discarded and offer to replace the run or cancel; otherwise the sync SHALL start without a prompt. Unsent work SHALL be discarded only when the replacement succeeds.

#### Scenario: Unsent work prompts
- **GIVEN** the displayed run has two queued replies and an unsaved draft
- **WHEN** the user clicks "Sync"
- **THEN** a prompt states that three unsent updates will be discarded and offers "Replace" and "Cancel", and nothing is fetched yet

#### Scenario: Cancel
- **WHEN** the user chooses "Cancel" in the prompt
- **THEN** no fetch starts and the queued replies and draft are unchanged

#### Scenario: Replace succeeds
- **WHEN** the user chooses "Replace" and the sync succeeds
- **THEN** the run is replaced, it has no queued actions or drafts, and nothing was posted to Figma

#### Scenario: Replace fails
- **WHEN** the user chooses "Replace" and the sync fails
- **THEN** the run, its queued actions and its drafts are still present

#### Scenario: Nothing unsent
- **GIVEN** the displayed run has no unsent replies, drafts or queued actions
- **WHEN** the user clicks "Sync"
- **THEN** the sync starts without a prompt
