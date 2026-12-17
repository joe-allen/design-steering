# Tasks

## 1. Sound module

- [ ] 1.1 Create `src/lib/button-sounds.js` exporting `initButtonSounds`, `setButtonSoundsEnabled` and `playMenuSelectSound`, with the `enabled` flag starting `false` and the hi75-soft sound loaded in `initButtonSounds`. Verify the file exists and exports those three names.
- [ ] 1.2 Add the capture-phase `pointerdown`/`pointerup` listeners on `document` that call `press`/`release` for the closest `button`, skipping disabled buttons, and the Enter/Space `keydown` path that ignores `event.repeat`. Verify with a vitest case that a pointer press on a button calls `press` once and a Space keydown on a button calls `press` once.
- [ ] 1.3 Wrap every library call in try/catch so a sound failure never throws into the app. Verify with a vitest case where `press` rejects and the click handler still runs.
- [ ] 1.4 Add vitest coverage in one focused file next to the module for the gate: no sound while disabled, sound after `setButtonSoundsEnabled(true)`. Verify with `npm run test:app`.

## 2. Settings sound state

- [ ] 2.1 Add `sound: true` to `DEFAULT_SETTINGS` in `src/lib/settings.js`. Verify a fresh `loadSettings()` returns `sound: true` and that `saveSettings` persists it, using an existing settings test if one covers defaults.
- [ ] 2.2 Call `initButtonSounds()` from `src/main.js` in place of the direct `setPath` and `load` calls, and have it read the saved `sound` value to set the flag. Verify the app starts and a saved `sound: false` leaves the flag off.

## 3. Settings UI

- [ ] 3.1 Add a sound `role="switch"` toggle bound to `settings.sound` in `src/screens/Settings.svelte`, next to the images and author toggles, and call `setButtonSoundsEnabled` after a successful `saveSettings`. Verify with a Settings test that toggling off and saving calls `setButtonSoundsEnabled(false)`.
- [ ] 3.2 Add the Josh Comeau credit to the footer next to the logo credit, with `target="_blank"` linking to the button-sounds project. Verify the footer renders the credit link with the expected href.
- [ ] 3.3 Add `es.po` entries for the new Settings strings and run the wuchale extraction (see `package.json` scripts), then verify the new strings have Spanish text and no untranslated entries are left for them.

## 4. Remove per-element sounds

- [ ] 4.1 Remove the `{@attach buttonSound}` attachments and the `buttonSound` helper from `src/screens/CritiqueScreen.svelte`, and update the `linkSound` helper to call `playMenuSelectSound()`. Verify the existing `CritiqueScreen.test.js` still passes with `npm run test:app`.
- [ ] 4.2 Verify the raw `<button>` elements in `src/App.svelte` and `src/screens/Projects.svelte` play the press sound through the global listener, without adding any per-element code. Verify manually in the running app.

## 5. Integration check

- [ ] 5.1 Run `npm run check`, `npm run lint` and `npm run test:app`, and verify all three pass.
- [ ] 5.2 Verify in the running app that a button press plays sound by default, that turning sound off and saving silences presses, and that the credit link opens.
