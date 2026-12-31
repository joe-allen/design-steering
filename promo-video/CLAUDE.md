# CLAUDE.md: Design Steering 30-second pitch reel

Items marked TODO are not decided yet. Ask before inventing an answer.

## 1. Project brief

**Product:** Design Steering keeps designers in a fast, non-deterministic development cycle. It turns design critique into something developers, product owners and LLMs can act on quickly.

**Problem:** Developers and agents ship faster than design reviews happen. Figma alone is not enough, reviews get skipped under deadlines, and speaking up in someone else's demo is awkward.

**Belief:** User experience is the first requirement of customer software. People do not use or recommend what feels bad to use.

**How it works today (Phase 1):** Import screenshots or use existing Figma screens with their comments, mark what was missed, then export:

- Markdown for developers and agents (best with vision-capable models)
- PDF for product owners and customers

**Next (Phase 2 - In progress):** Design projects: Markdown files and images that steer the agent, with at least one skill file, an optional `design.md`, screenshots and Design Steering critiques.
TODO: Is Phase 2 built [almost]?

**Audience:** UX/UI designers first, then developers and product owners.
**Takeaway:** Design Steering keeps design in the loop at the speed of development.

## 2. Deliverables

| Cut                 | Size      | Sound                               |
| ------------------- | --------- | ----------------------------------- |
| Live pitch (master) | 1920×1080 | Voiceover, music, effects           |
| Social feed         | 1080×1350 | Must work muted, captions burned in |

- Exactly 30.0 s at 30 fps (900 frames). MP4, H.264, AAC.
- Both cuts share one timeline and script. Reframe the layout for social; do not just crop.

## 3. Build

- HTML/CSS/JS for UI, type and 2D motion. Blender for depth and camera moves.
- The timeline must be seekable: `seek(seconds)` draws the same frame every time. No `Date.now()`, unseeded randomness or timers driving animation.
- Render frame by frame (headless browser), then assemble and mux with ffmpeg. Never screen-record.
- Blender: render PNG sequences with alpha. Set the view transform to Standard so brand colors are not shifted.
- Keep scene timings in one config file.

## 4. Story and timing

Storyboard: https://claude.ai/artifact/2usDeBBWBMbF7qfotKR7QY

| Time      | Beat     | Picture                                    | On-screen text                                                                                                                | Voiceover                                                                                                               |
| --------- | -------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 0–8 s     | Speed    | Screens stack faster; one slips out at 6 s | 0–3 s: 2.4× more merged pull requests¹ / 3–6 s: Accessibility errors up 10%² / 6–8 s: Things are slipping through the cracks. | "Code is merging faster than ever. Accessibility errors on home pages went up. Things are slipping through the cracks." |
| 8–10.5 s  | Tension  | Stack freezes                              | How can designers help?                                                                                                       | "So, where do designers fit in?"                                                                                        |
| 10.5–13 s | Reveal   | Stack settles into one clean screen        | Design Steering                                                                                                               | "Design Steering."                                                                                                      |
| 13–19.5 s | Critique | Screen imports, comment pins land          | Mark what was missed.                                                                                                         | "Bring in screenshots or Figma screens. Pin what was missed."                                                           |
| 19.5–26 s | Handoff  | Comments fan into two files                | Markdown for agents. PDF for people.                                                                                          | "Export Markdown for your developer or agent, or a PDF for product owners and customers."                               |
| 26–30 s   | Close    | Logo and tagline, held still               | Keep design in the loop.                                                                                                      | "Keep design in the loop."                                                                                              |

Sources, shown as small on-screen footnotes and not read aloud:

1. GitHub Octoverse 2026: 1.3 billion merged pull requests, up from 538 million. https://github.blog/news-insights/octoverse/octoverse-commits-pushes-reach-new-highs-in-2026-as-developers-build-with-agents/
2. WebAIM Million 2026: 56.1 detected errors per home page, up 10.1%. https://webaim.org/projects/million/

Show the two facts side by side. Do not claim that one caused the other.

## 5. Copy and tone

- Voice: a designer talking to teammates. Direct, calm, confident.
- Collaborative: never blame developers or agents. Design is joining them, not policing them.
- One idea per scene. On-screen text is 6 words or fewer and stays up at least 1.5 s.
- Voiceover stays under 65 words.
- Sentence case. No exclamation marks.
- Avoid: revolutionary, seamless, game-changing, supercharge, unleash, 10x.
- No invented metrics, quotes, customers or features.

## 6. Color and type

- `color.css` is the source of truth. Use `var(--token)`; no new color values.

| Role                    | Token                                 |
| ----------------------- | ------------------------------------- |
| Background              | `--background`                        |
| Text                    | `--foreground`                        |
| Muted text              | `--muted-foreground`                  |
| Quiet surface           | `--muted`, `--secondary`              |
| Lines                   | `--border`                            |
| Pins, highlights, paths | `--accent` with `--accent-foreground` |

- `--primary` is white, so do not use it for emphasis. Use `--accent`.
- `--destructive` is only for real errors, never for design comments.
- The one dark beat (8–10.5 s) inverts `--foreground` and `--background`.
- Text contrast at least 4.5:1. `--muted-foreground` is for large or secondary text only.
- Type: Geist Sans, from the `geist` package. No other families.

```css
@font-face {
  font-family: "Geist Sans";
  src: url("../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2")
    format("woff2");
  font-weight: 100 900;
  font-display: swap;
}
```

- The `url()` is relative to the stylesheet, so keep this rule in a file one folder below the project root (for example `styles/fonts.css`).
- Run `npm install geist` first. Wait for `document.fonts.ready` before rendering any frame.
- Minimum text size at 1080 px wide: 36 px.
- Blender materials use the same token values, converted from OKLCH.

## 6a. Assets

- Logo: `logo/logo.svg`. Black strokes on a near-black (`#1a1a1a`) square, so remove the square and place it on a light background.
- Logo motion: `logo/logo-motion.svelte`. In the reel, draw both strokes together over 2 s and hold. Do not retract or loop. Drive it from `seek()`, not CSS animation.
- TODO: confirm the logo's license (an earlier layer name suggested The Noun Project).
- UI screenshots: `ui-examples/`. Crop out the sidebar (client and project names) before use.
- TODO: confirm `screen-1.png` and its critique may be shown publicly.

## 7. Graphic design

- 8 px spacing grid, generous negative space, one focal point per frame.
- Safe area: 5% on the master, 8% on social.
- Use real product UI. No mockups of features that do not exist.
- No customer data, real names or internal URLs in screenshots.
- Comment pins are the signature visual: numbered circles, same size and numbering everywhere.
- Refer to Figma by name only; do not imply endorsement.

## 8. Motion design

- Idea: chaos to direction. Fast and crowded at the start, ordered after the reveal.
- Enter: 300–450 ms, `cubic-bezier(0.16, 1, 0.3, 1)`.
- Exit: 200–250 ms, `cubic-bezier(0.7, 0, 0.84, 0)`.
- Camera or layout moves: 600–900 ms, `cubic-bezier(0.65, 0, 0.35, 1)`.
- Stagger groups by 60 ms. Pins may overshoot once, by 8% at most.
- Animate transform and opacity. Text is never rotated, skewed or placed in perspective while being read.
- No flashing more than 3 times a second. Hold the final frame for 2 s.

## 9. Audio design

- Music: minimal electronic pulse, about 100 BPM, licensed for commercial use. Record the source and license.
- Arc: busy to 8 s, drops out at 8–10.5 s, resolves at the reveal.
- Effects: soft click per pin, short whoosh on big transitions, one tone on export. No effect on every movement.
- Voiceover: natural, unhurried. Duck music about 10 dB under it.
- Loudness: -14 LUFS integrated, true peak -1 dB.
- Picture must make sense with sound off.

## 10. Review checklist

- [ ] 900 frames, both sizes exported
- [ ] Story is clear with sound off
- [ ] Voiceover fits its beats without rushing
- [ ] All text readable on a phone and inside safe areas
- [ ] Only `color.css` tokens used
- [ ] Every feature shown exists today
- [ ] Music and font licenses recorded
