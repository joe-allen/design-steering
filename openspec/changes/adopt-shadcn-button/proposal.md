# Proposal

## Why

The app has ~95 hand-styled `<button>` elements, each relying on global `button` rules in `app.css` and per-component classes (`.action`, `.danger`, `.small`, `.link`). The shadcn Button is already installed in `src/lib/components/ui/button/` but nothing uses it. Two parallel button systems make the UI inconsistent and hard to restyle.

## What Changes

- Replace every plain `<button>` in the app with the shadcn `Button` component, mapped to its variants and sizes:
  - Primary actions (`.action`) use `variant="default"`.
  - Destructive confirms (`.danger`) use `variant="destructive"`.
  - Cancel buttons use `variant="ghost"`.
  - Link-style buttons (`.link`) use `variant="link"`.
  - Compact buttons (`.small`) use `size="sm"`.
  - Icon-only buttons (Settings gear, `+` add buttons, unlink and similar) use `size="icon"`.
- `variant="outline"` is not used anywhere.
- The sidebar PROJECTS and CRITIQUES `.heading` elements stay look-alike links and do not need to be `Button`.
- After all call sites are converted, remove the now-unused button CSS (global `button` rules, `.action`, `.danger`, `.small`, `.link`).
- Work happens on a new branch off `main`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Visible behavior, labels, accessible names and keyboard handling are unchanged; this is a presentation-only refactor (`skip_specs: true`).

## Impact

- Svelte files: `App.svelte`, `screens/{Settings,CritiqueScreen,Critiques,Projects}.svelte`, `lib/components/{LinkPages,NewProject,ProjectView,ThreadActions}.svelte`.
- `src/app.css` and per-component `<style>` blocks (cleanup after conversion).
- Existing tests that query buttons by role/name should keep passing; no new dependencies.
