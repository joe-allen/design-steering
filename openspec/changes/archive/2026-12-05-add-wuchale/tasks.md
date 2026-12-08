# Tasks

## 1. Bundle the pilot catalogs

- [x] 1.1 Integrate Wuchale's SPA adapter with Vite and scope extraction to Settings and navigation. Verify extraction excludes tests and user content and a production build emits both locale catalogs.
- [x] 1.2 Supply and review the Spanish translations, including accessible labels and status messages. Verify the pilot catalog has no untranslated messages.

## 2. Remember the interface language

- [x] 2.1 Add locale-only persistence and startup restoration. Use the fake store to test English defaults, unsupported locales, restoring Spanish, and preserving unrelated settings.
- [x] 2.2 Update the active catalog and document language without remounting the app. Test switching both ways and handling a failed load without blanking the screen.

## 3. Connect Settings and navigation

- [x] 3.1 Add the keyboard-accessible native picker and connect translated labels. Extend Settings and shell tests to verify live updates, unchanged unsaved fields, and an explicit notification on persistence failure.
- [x] 3.2 Verify a named project and multilingual critique retain their original text under Spanish navigation; assert the locale is absent from run options.
- [x] 3.3 Document the picker, pilot coverage, and catalog update steps in the README; verify the documented extraction procedure against the shipped Spanish catalog.

## 4. Verify the desktop pilot

- [x] 4.1 Run `npm run test:all` and exercise a packaged build offline: change language using the keyboard, relaunch, check Spanish labels for clipping, and switch back to English.
