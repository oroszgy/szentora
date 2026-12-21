# 0008 — The clock screen shows one Mass, references only

- **Status:** accepted; amended 2026-12-13 (the clock carries one line while the wake lock is owed a
  gesture, ADR-0004) and by ADR-0014 (the clock may show a chosen day; its date line names the shown
  day from its Budapest key)
- **Date:** 2026-12-11

## Context

v1 painted four things under the time: a coloured dot for the liturgical colour, a title line per
celebration, a kind word before every reference (`olvasmány`, `zsoltár`, `evangélium`) and a credit
line at the bottom. On a phone that reads as a list, not as a clock. The wanted screen is the time,
the date and the references — nothing that has to be looked up.

Two pieces of upstream data made the simple screen possible without guessing:

- `dayOfPenance` is a day-level 0–3 the project documents with its legal basis (CIC 1249–1253):
  an ordinary Friday, a Lent Friday (no meat), a strict fast day (Ash Wednesday, Good Friday).
- `typeLocal` marks a celebration that exists in one diocese only (a cathedral's consecration day),
  and upstream lists a vigil **ahead** of the Mass of the day: on Christmas Day the first
  celebration is the Vigília mise, on Holy Thursday the chrism Mass, on Easter the vigil.

## Decision

- The clock screen shows the time, the shown day's Hungarian date, the references of **one** Mass,
  and — on a penitential day — its level as one quiet line under the date. The date is formatted from
  the day's Budapest key, today or chosen (ADR-0014). No colour, no celebration titles, no kind words,
  no credit. The wake lock is still asked for silently, with one exception: while iOS owes the
  permission a gesture, the bottom edge carries one line asking for it (ADR-0004).
- The Mass shown is the day's own — today's or a chosen day's — the **last** celebration without
  `typeLocal` that has readings. Days where every celebration is local fall back to the last one.
  (Upstream's order is the only ranking the data gives; last is where the Mass of the day sits.)
- The liturgical colour leaves the app with its dot: `Day.color`, the colour tokens and the stylesheet
  variables go. `dayOfPenance` takes over the job of saying what kind of day it is:
  `1 → bűnbánati nap`, `2 → hústilalmi nap`, `3 → szigorú böjti nap`, `0 → nothing`.
- The credit moves into the night-step sheet, where a long press on the date already opens the
  settings. It stays in `README.md`.
- The clock is larger and heavier: `clamp(4rem, 32vw, 12rem)`, weight 400 (was 30vw at 200).

## Consequences

- An ordinary day is three to five references; the screen has no heading at all.
- Days with several differing celebrations show one Mass: in 2027 that is 19 days, and the others are
  not shown. This supersedes ADR-0006's "no reading is hidden" and its colour dot; its Hungarian UI
  and its credit rule stand, with the credit's home moved to the sheet.
- A diocesan celebration is never chosen, so a user in Eger or Szeged does not see their cathedral's
  feast. The app cannot know the diocese; the universal calendar is the safe default.
- The staged day shape changed (`groups[]` → `readings[]`, `color` → `penance`). A day stored by v1
  fails validation and is refetched once after the upgrade; nothing breaks, one launch costs a fetch.
- An iPhone older than 18.4 no longer says why the screen sleeps; the lock that is the whole point of
  ADR-0004 either works or the screen dims on its own.
