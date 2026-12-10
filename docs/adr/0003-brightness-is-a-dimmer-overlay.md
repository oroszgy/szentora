# 0003 — "Brightness" is a dimmer overlay

- **Status:** accepted (overlay, drag-down, double tap, persistence); provisional (the 5% floor value)
- **Date:** 2026-12-10

## Context

The native clock app being replaced dims the screen by pulling down on it. No web API can change
system brightness on iOS. The only honest approximation is a black veil painted over the page.

## Decision

- A fixed, full-viewport black layer with `pointer-events: none` and `z-index` above both screens.
  It dims the video too, without stealing YouTube's touches.
- Dragging down increases the dim level, dragging up decreases it, mapped over 60% of the viewport
  height so a normal thumb movement covers the range.
- The level is clamped to 0–1, persisted in `localStorage` (`szentora.dim`), and shared by both
  screens.
- Double tap on the clock toggles between full brightness and a near-black step.
- Overlay opacity is at most 0.92, so even the darkest step leaves the digits legible — a fully black
  screen reads as a crash.

## Consequences

- Dimming does not save battery, and in direct sunlight it cannot match the system brightness slide.
  That is a platform limit, not a bug to fix.
- Because the veil never receives touches, the YouTube iframe underneath keeps working.
- The drag that changes the level exists on the clock screen only: over the feed the iframe owns every
  touch (ADR-0005). The level set on the clock is what the feed is dimmed with.
- The remembered level applies at launch; a user who left the app dark returns to a dark app.
