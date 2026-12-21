# 0003 — "Brightness" is a dimmer overlay, with a configurable night step

- **Status:** accepted, amended by ADR-0014 (the date tap opens the day sheet, is exempt from
  double-tap pairing and has a 44 pt hit box; the date long press and double tap elsewhere stand)
- **Date:** 2026-12-10

## Context

The native clock app being replaced dims the screen by pulling down on it. No web API can change
system brightness on iOS. The only honest approximation is a black veil painted over the page.

The veil needs two numbers, not one: the level it is at right now, and the level a double tap jumps
to. The second was fixed at 0.85 during the first grilling and was the wrong shape — 0.85 kills the
video on the adoration screen, and what counts as dark enough depends on the room, not on us.

## Decision

- A fixed, full-viewport black layer with `pointer-events: none` and `z-index` above every screen.
  It dims the video too, without stealing YouTube's touches.
- Dragging down increases the dim level, dragging up decreases it, mapped over 60% of the viewport
  height so a normal thumb movement covers the range. The drag lives on the clock's page and on the
  reading pane's top strip (ADR-0009).
- The level is clamped to 0–0.92 and persisted in `localStorage` (`szentora.dim`), shared by the app's
  three panes: one level for the app, not one per screen.
- **Double tap** on the clock toggles between full brightness and the **night step**. It stays the
  clock's: the reading pane's light is its strip drag (ADR-0009). A tap on the date is exempt from
  double-tap pairing and opens the day sheet instead (ADR-0014).
- The **night step is a setting**, default **0.6**, adjustable from 0.2 to 0.92. Global, persisted in
  `localStorage` (`szentora.settings`), and it survives a reload.
- The **0.92 ceiling is not a setting.** It exists so the screen is never fully black — a black screen
  reads as a crash — and it stays where it is.
- **Settings have no screen of their own.** A long press (≈600 ms) on the date on the clock screen, or
  on the reading pane's strip (ADR-0009), opens one small sheet over the clock: the night-step slider,
  its current value and a `kész` button — nothing else. The sheet does not join the horizontal track
  and does not add a gesture to either axis (ADR-0001). A single tap on the date opens the separate
  day sheet (ADR-0014); it shares the same sheet host and never joins the track.

## Consequences

- Dimming does not save battery, and in direct sunlight it cannot match the system brightness slide.
  That is a platform limit, not a bug to fix.
- Because the veil never receives touches, the YouTube iframe underneath keeps working.
- The remembered level applies at launch; a user who left the app dark returns to a dark app.
- The drag exists on the clock's page and on the reading pane's top strip; over the feed the iframe
  owns every touch (ADR-0005), so the feed has no drag at all. One level still covers three panes: the
  level set on the clock is the level the reading opens at and the level the feed is dimmed with.
- A drag that begins on the pane's strip dims rather than scrolls: the strip is above the text, where a
  scroll is least likely to begin, and dragging back undoes it. A drag that begins on the text is the
  browser's (ADR-0009).
- A long press on the date is invisible: nothing announces the settings, and a prayer clock wants no
  chrome competing with the time. The date tap that opens the day sheet is invisible too (ADR-0014).
  The cost is discoverability, accepted deliberately.
- On WebKit a long press on text invites the selection callout, so the app needs
  `-webkit-touch-callout: none`. The long press cancels once movement crosses the 8 px press/drag
  threshold — a real dim drag — while sub-threshold finger jitter keeps the press alive, because a
  real finger never stays perfectly still.
- With the default 0.6 the night step is a dim screen rather than a near-black one — the video stays
  watchable. A user who wants the old behaviour sets 0.85.
