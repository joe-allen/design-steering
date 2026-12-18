# Design

## Context

Button presses have no sound except the Critique dropdown trigger, which uses per-element `wireUp` attachments in `CritiqueScreen.svelte`, and the menu item selection sound, which calls `release` directly. `main.js` calls `setPath` and `load('hi75-soft')` at startup. Settings persists through `src/lib/settings.js`, where `saveSettings` writes every key in `DEFAULT_SETTINGS`. The `button-sounds` library (MIT, Josh Comeau) has no mute option, so the on/off gate must live in our code. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- One place that plays the press and release sound for every button, including buttons added later.
- A single gate that controls every button sound and the menu item sound.
- A sound toggle in Settings, on by default, applied on Save.
- A visible credit to Josh Comeau in the Settings footer.

**Non-Goals:**
- Sound options or a sound picker (the dropdown from the notes).
- Sound for non-button elements, other than the existing menu item selection sound.
- Changing the sound parameters (volume, lofi, pitch) of the current sound.

## Decisions

**Global delegated listener instead of per-element attachments.** A single capture-phase listener on `document` for `pointerdown` and `pointerup` checks `closest('button')` and calls `press` or `release`. This covers every button in the app, including the raw `<button>` elements in `App.svelte` and `Projects.svelte`, without wiring each one. Alternative considered: a Svelte action applied to every `Button`. Rejected because it misses raw buttons and needs every new button to opt in.

**Keyboard activation plays the press sound.** `pointerdown` does not fire for Enter or Space, so the listener also handles `keydown` for Enter and Space on a focused button, ignoring `event.repeat`. Keyboard users then get the same feedback as pointer users. Alternative: pointer only. Rejected because the spec says every button plays the sound.

**Gate in one module.** A new module, `src/lib/button-sounds.js`, owns the listener, the `enabled` flag, and the menu item sound helper. Exports: `initButtonSounds()`, `setButtonSoundsEnabled(on)`, `playMenuSelectSound()`. `initButtonSounds` calls `setPath`, `load('hi75-soft')`, reads the saved `sound` setting, and attaches the listeners. The flag starts `false` until settings load, so a user who saved sound off never hears a sound at startup. Settings loads quickly, so the default-on case is not noticeably delayed.

**Settings key and save path.** Add `sound: true` to `DEFAULT_SETTINGS` in `src/lib/settings.js`. `saveSettings` then persists it with no other change. `Settings.svelte` binds a new `role="switch"` checkbox to `settings.sound`, like the existing toggles, and calls `setButtonSoundsEnabled` after `saveSettings` succeeds. This applies the change on Save, not on toggle, which matches the other settings and the form's save model.

**Credit line.** A `<p>` in the footer next to the existing logo credit, with a plain `<a target="_blank">` to the button-sounds project, the same pattern as `Settings.svelte:135`.

**Menu item sound.** `CritiqueScreen.svelte` keeps the existing `linkSound` behavior for the MD and PDF menu items, but calls `playMenuSelectSound()` so it respects the gate.

**Strings.** New Settings strings are wuchale-managed, so they need `es.po` entries alongside the English source.

## Risks / Trade-offs

- **Double sound on the dropdown trigger.** Removing the per-element attachment avoids playing twice, since the global listener would also match it. → Remove `{@attach buttonSound}` and its helper in the same change.
- **Startup timing.** The flag starts `false`, so a press before settings load is silent. → Acceptable; the window is short and the spec's default-on scenario still holds after load.
- **Audio failures.** `press` and `release` may reject if the file fails to load. → Wrap calls in a try/catch that swallows errors, so sound never blocks the action (spec: Sound never blocks actions).
- **Spec drift on the `links` toggle.** `Settings.svelte:110` has a `links` toggle that the existing "Settings fields" requirement does not list. → Out of scope here. The MODIFIED block keeps the existing text and adds only the sound toggle, so the drift is unchanged. Raise it separately.
