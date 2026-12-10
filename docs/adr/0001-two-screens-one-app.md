# 0001 — The clock and the adoration feed are two screens of one app

- **Status:** accepted (screen model); provisional (the app always opens on the clock)
- **Date:** 2026-12-10

## Context

The app replaces a fullscreen clock used for prayer. Its two jobs are independent: reading the time,
and occasionally watching the EWTN live adoration. They must not compete for the same gesture or the
same attention.

The alternatives were a sheet that slides up over the clock, and a third screen dedicated to the
readings. A vertical sheet would collide with the pull-down dim gesture; a readings screen adds
navigation for content that is four short lines.

## Decision

One page, two full-screen sections in a horizontal track. Swiping left moves to the adoration screen,
swiping right (on the clock) or the back control (on the feed) returns. The readings sit under the
clock, never on their own screen. The app opens on the clock and remembers only the dim level.

## Consequences

- The horizontal axis means "which job am I doing", the vertical axis means "how bright"; no gesture
  is overloaded.
- The return swipe exists on the clock side of the track only: the full-bleed feed owns its touches
  (ADR-0005), so coming back from the feed is the floating back control, not a swipe. The two screens
  are therefore not perfectly symmetric, and the back control has to be visible without a gesture.
- The adoration iframe can stay mounted while the clock is shown, at the cost of a background stream.
  It is mounted on first visit and kept, so returning is instant.
- Deep links to the adoration screen do not exist; the clock is always the entry point. If a launch
  into the feed is ever wanted, it becomes a URL fragment handled at startup.
