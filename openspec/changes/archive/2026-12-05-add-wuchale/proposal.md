# Proposal

## Why

Spanish-speaking users should be able to find their way around the desktop app and configure it without changing the language of the work they review.

## What Changes

- Offer English and Spanish in Settings; switch navigation and Settings immediately and remember the choice offline.
- Introduce Wuchale catalogs for app-owned text only. Other screens stay in English during the pilot; Arabic and right-to-left layout are follow-up work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `app-settings`: Add an interface language preference and distinguish it from settings passed to scripts.

## Impact

Touches the Vite build, Svelte app shell, Settings, local preference storage and UI tests. No change to CLI arguments, Figma data, generated critiques or stored projects.
