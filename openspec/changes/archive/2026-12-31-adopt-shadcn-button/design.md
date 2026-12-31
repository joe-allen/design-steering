# Design

## Context

See proposal.md for motivation. The shadcn Button (`$lib/components/ui/button`, style "maia") is installed and exported from `src/lib/components/index.js`. It renders `<button type="button">` by default (or `<a>` when given `href`), forwards extra props (`onclick`, `aria-*`, `disabled`), and accepts `class`. Meanwhile `app.css` styles every `button` globally (min height, `::after` shadow, press animation), except elements with `.e-nav__item--link`.

## Goals / Non-Goals

**Goals:**
- Every plain button renders through `Button`, with no behavior, label or accessible-name change.
- Remove the old button CSS only once no call site depends on it.

**Non-Goals:**
- Sidebar nav items (`.e-nav__item`) and the PROJECTS / CRITIQUES `.heading` items stay native elements styled as links. They are navigation, not actions.
- No new variants, theme changes or new dependencies.
- No `outline` variant.

## Decisions

- **Variant mapping**: `.action` -> `default`; `.danger` -> `destructive`; plain Cancel -> `ghost`; `.link` -> `link`; `.small` -> `size="sm"`; icon-only (gear, `+`, unlink) -> `size="icon"` with the existing `aria-label`. Alternative: `outline`/`secondary` for secondary actions, rejected by the user (no `outline`); `secondary` is left available but not planned.
- **Submit buttons** pass `type="submit"` explicitly, since Button defaults to `type="button"`.
- **Whole-row "open" buttons** (`.open` in Projects/Critiques lists) become `Button variant="secondary"` (keeps the card-like background) with layout passed as Tailwind classes via `class`. Scoped styles cannot reach a child component's elements, so remaining CSS hooks use `:global()`. Note: the theme maps `--color-muted` to `--muted-foreground`, so `bg-muted` is dark; the `ghost` variant and the active gear use `bg-secondary` (the light `--muted`) instead.
- **Two-phase approach**: convert call sites first (while the global CSS still applies), then delete the old CSS in a separate pass. Reason: the global `button` rules affect any leftover native button and would mask a missed one.
- **Imports** use the existing `$lib/components` alias, matching `components.json`.

## Risks / Trade-offs

- [Global `button` rules bleed into Button (min-height 48px, `::after` shadow)] -> remove them in the cleanup phase and visually check each screen.
- [Layout shifts from different heights/padding] -> pass layout-only classes via `class` and review every screen in the running app.
- [Tests relying on class names] -> run the full suite after each file group; prefer role/name queries.
- [Missed native buttons] -> final `grep -rn "<button" src` should only show `ui/button/button.svelte` and the intentional nav items and headings.
