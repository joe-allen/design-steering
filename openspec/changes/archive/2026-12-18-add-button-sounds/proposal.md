# Proposal

## Why

Button presses currently give no audio feedback, except for the Critique dropdown trigger and its links. The user wants every button in the app to share one press and release sound, with a Settings option to turn it off. The button-sounds library is by Josh Comeau, so the app should credit him in Settings.

## What Changes

- Every button in the app plays the same press and release sound, from one shared global listener instead of per-element attachments.
- The per-element `buttonSound` attachments on Critique buttons are removed, since the global listener covers them.
- The existing selection sound on Critique download menu items is kept, because menu items are not buttons. It follows the same sound setting.
- Settings gets a sound toggle, on by default. The setting is saved with the other Settings values and applied to the running app on Save.
- Settings footer gets a credit line for Josh Comeau, linking to his button-sounds library, next to the existing logo credit.
- The sound dropdown mentioned in the source notes is out of scope. Only an on/off toggle is added.

## Capabilities

### New Capabilities
- `button-sounds`: Audible press and release feedback for every button in the app, and the rule that the sound respects the user's sound setting.

### Modified Capabilities
- `app-settings`: Adds a sound toggle (default on) to the Settings fields and a credit line for the button-sounds library in the Settings footer.

## Impact

- `src/lib/` (new sound module): wraps the `button-sounds` library, owns the global press and release listener, exposes the menu item selection sound, and checks the sound setting before playing.
- `src/main.js`: starts the sound module at startup, replacing the direct `setPath`/`load` calls.
- `src/screens/CritiqueScreen.svelte`: removes the per-element `buttonSound` attachments and routes the menu item `linkSound` through the sound module.
- `src/lib/settings.js`: adds a `sound` key (default `true`) to `DEFAULT_SETTINGS`, which persists it automatically.
- `src/screens/Settings.svelte`: adds the sound toggle and the Josh credit line. Both are wuchale-managed strings, so `src/locales/es.po` gets matching entries.
- No new Rust, Tauri, or script changes. The `button-sounds` npm package is already a dependency.
