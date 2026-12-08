# Design

## Context

Vite mounts a client-only Svelte app. Settings already uses a Tauri store, an explicit Save action, and a fake store in tests. See [proposal](proposal.md) for scope.

## Goals / Non-Goals

Keep screen state and pending Settings edits intact during language changes. Do not introduce routing, an online translation service, or translation of arbitrary strings returned by scripts.

## Decisions

- Use Wuchale's Svelte SPA loader rather than SvelteKit hooks. Bundle English and reviewed Spanish catalogs; limit extraction to Settings and shell navigation, including their accessible names and status messages. Interpolate dynamic values verbatim rather than extracting completed messages.
- Initialize the locale before displaying the shell. On later switches, update the catalog and document language without remounting the screen. Use stable IDs, not translated labels, for navigation and option values.
- Use a labeled native select with language names in their own language. Write only a dedicated locale key to the existing store on selection rather than invoking the form's Save handler. On persistence failure, report that the selection could not be saved.

## Risks / Trade-offs

- Mixed-language screens during the pilot: translate the navigation consistently on every route; document the limited coverage.
- Dynamic catalog assets missing in the desktop bundle: exercise both languages offline in a production build.
- Missing or unsupported preference: use English. On a catalog load failure, keep the last working language and report the failure rather than displaying a blank app.

## Migration Plan

Existing installations need no migration. An absent preference means English. Rolling back leaves an unused locale key and does not alter run data. Arabic requires a separate catalog, bidirectional text and RTL layout checks before it is offered.
