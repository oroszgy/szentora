# 0003 — "Brightness" is a dimmer overlay, with a configurable night step

- **Status:** accepted
- **Date:** 2026-12-10

## Context

The native clock app being replaced dims the screen by pulling down on it. No web API can change
system brightness on iOS. The only honest approximation is a black veil painted over the page.

The veil needs two numbers, not one: the level it is at right now, and the level a double tap jumps
to. The second was fixed at 0.85 during the first grilling and was the wrong shape — 0.85 kills the
video on the adoration screen, and what counts as dark enough depends on the room, not on us.

## Decision

- A fixed, full-viewport black layer with `pointer-events: none` and `z-index` above both screens.
  It dims the video too, without stealing YouTube's touches.
- Dragging down increases the dim level, dragging up decreases it, mapped over 60% of the viewport
  height so a normal thumb movement covers the range.
- The level is clamped to 0–0.92 and persisted in `localStorage` (`szentora.dim`), shared by both
  screens: one level for the app, not one per screen.
- **Double tap** on the clock toggles between full brightness and the **night step**.
- The **night step is a setting**, default **0.6**, adjustable from 0.2 to 0.92. Global, persisted in
  `localStorage` (`szentora.settings`), and it survives a reload.
- The **0.92 ceiling is not a setting.** It exists so the screen is never fully black — a black screen
  reads as a crash — and it stays where it is.
- **Settings have no screen of their own.** A long press (≈600 ms) on the date on the clock screen
  opens one small sheet over the clock: the night-step slider, its current value and a `kész` button —
  nothing else. The sheet does not join the horizontal track and does not add a gesture to either axis
  (ADR-0001).

## Consequences

- Dimming does not save battery, and in direct sunlight it cannot match the system brightness slide.
  That is a platform limit, not a bug to fix.
- Because the veil never receives touches, the YouTube iframe underneath keeps working.
- The remembered level applies at launch; a user who left the app dark returns to a dark app.
- The drag exists on the clock screen only: over the feed the iframe owns every touch (ADR-0005). The
  level set on the clock is what the feed is dimmed with.
- A long press on the date is invisible: nothing announces the settings, and a prayer clock wants no
  chrome competing with the time. The cost is discoverability, accepted deliberately.
- On WebKit a long press on text invites the selection callout, so the app needs
  `-webkit-touch-callout: none`. The long press cancels once movement crosses the 8 px press/drag
  threshold — a real dim drag — while sub-threshold finger jitter keeps the press alive, because a
  real finger never stays perfectly still.
- With the default 0.6 the night step is a dim screen rather than a near-black one — the video stays
  watchable. A user who wants the old behaviour sets 0.85.
