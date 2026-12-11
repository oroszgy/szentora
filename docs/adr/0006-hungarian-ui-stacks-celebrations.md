# 0006 — Hungarian UI, every celebration stacked, identical readings merged

- **Status:** accepted (the colour dot, the stacked celebrations and the title lines are superseded by
  ADR-0008: one Mass, references only); the Hungarian UI and the credit rule stand
- **Date:** 2026-12-10

## Context

The data, the app and its user are Hungarian; the upstream project is Hungarian. The day file often
carries more than one celebration — a weekday plus an optional memorial — and on a few days (Christmas,
the Holy Family) the celebrations have genuinely different readings. On most multi-celebration days
the readings are identical, which would render them twice.

## Decision

- Every user-visible string is Hungarian: `olvasmány`, `zsoltár`, `evangélium`, `← óra`, the empty
  state, the wake-lock hint. The HTML language is `hu`.
- All celebrations are shown, in the order upstream lists them, each with its own title line.
- Celebrations whose reading set is **identical** are merged into one group whose title line joins
  the titles with `·`. Only celebrations with different readings get their own block.
- The liturgical colour word from the first celebration paints the dot above the clock.
- The Napi Lelki Batyu project is credited with a link in the app's info line and in `README.md`.
  Upstream declares no licence, so the credit is both courtesy and the honest record of provenance.

## Consequences

- Normal days render one title line and three references; Christmas can render up to four blocks now
  that upstream carries the four Masses, and most other multi-celebration days render two.
- Merging is a refinement of "stack all" rather than a departure: no celebration loses its title, and
  no reading is hidden.
- The colour dot uses upstream's Hungarian colour words (`fehér`, `lila`, `zöld`, `piros`,
  `rózsaszín`, `arany`, `fekete`); an unknown word falls back to the app's gold.
