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

Settings inherit the same reasoning (ADR-0003): one slider does not earn a screen, and it cannot live
in the horizontal track — the full-bleed feed owns its touches, so a third pane past the feed would be
reachable in one direction only.

## Decision

One page, two full-screen sections in a horizontal track. Swiping left moves to the adoration screen,
swiping right (or the back control) returns. The readings sit under the clock, never on their own
screen. The app opens on the clock and remembers only the dim level.

## Consequences

- The horizontal axis means "which job am I doing", the vertical axis means "how bright"; no gesture
  is overloaded.
- The adoration iframe can stay mounted while the clock is shown, at the cost of a background stream.
  It is mounted on first visit and kept, so returning is instant.
- Deep links to the adoration screen do not exist; the clock is always the entry point. If a launch
  into the feed is ever wanted, it becomes a URL fragment handled at startup.
- Settings are a sheet over the clock, opened by a long press on the date (ADR-0003). It is not a
  third screen: it is dismissed, never swiped to, and while it is open the pull-down dim does not
  fight it.
