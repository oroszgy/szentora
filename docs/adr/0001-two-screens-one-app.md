# 0001 — The clock and the adoration feed are two screens of one app

- **Status:** accepted, amended by ADR-0009 (screen model: three panes, the clock in the middle),
  ADR-0011 (the wings leave by a drag; the pill is gone), ADR-0013 (the adoration screen on the
  clock's left, the reading run on its right) and ADR-0014 (the clock's date opens a day sheet; a
  chosen day is session-only and the app opens on today's clock); provisional only on whether a
  reading run left for the clock is remembered later the same day (open question 3)
- **Date:** 2026-12-10

## Context

The app replaces a fullscreen clock used for prayer. Its two jobs are independent: reading the time,
and occasionally watching the EWTN live adoration. They must not compete for the same gesture or the
same attention.

The alternatives were a sheet that slides up over the clock, and a third screen dedicated to the
readings. A vertical sheet would collide with the pull-down dim gesture; a readings screen adds
navigation for content that is four short lines. That last call held while a reading was a reference.
Once the line opens a page, the reading earns a pane of its own, and it takes the track's free side
(ADR-0009); the clock stays in the middle.

Settings inherit the same reasoning (ADR-0003): one slider does not earn a screen, and it cannot live
in the horizontal track — the full-bleed feed owns its touches, so a third pane past the feed would be
reachable in one direction only.

## Decision

One page, one horizontal track of three full-screen sections, the clock in the middle: the reading
pane one drag rightwards, the adoration screen one drag leftwards. The readings' references sit under
the clock, and a line opens its text on the pane (ADR-0009). The app opens on today's clock and returns to
it — directly, from a reading held into a new day (ADR-0010), or from a new-day foreground return
(ADR-0014) — and remembers only the dim level, the night step and the one-time hint flag (ADR-0011). A
chosen day and a reading run are never launch state (ADR-0014).

## Consequences

- The horizontal axis means "which job am I doing", the vertical axis means "how bright"; no gesture
  is overloaded. The axis now has three positions: reading, clock, feed.
- Both wings leave through the same floating `← óra` pill, above the veil. Neither leaves by a drag:
  the feed cannot (ADR-0005), and the reading does not, so the two wings stay symmetric (ADR-0009).
- The adoration iframe can stay mounted while the clock is shown, at the cost of a background stream.
  It is mounted on first visit and kept, so returning is instant.
- Deep links to the adoration screen do not exist; the clock is always the entry point. If a launch
  into the feed is ever wanted, it becomes a URL fragment handled at startup.
- Settings are a sheet over the clock, opened by a long press on the date (ADR-0003). A tap on the
  date opens the day sheet instead (ADR-0014); both live in the same sheet host, outside the track. A
  sheet is dismissed, never swiped to, and while it is open the pull-down dim does not fight it.
