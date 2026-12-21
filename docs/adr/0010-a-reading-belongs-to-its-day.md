# 0010 — A reading belongs to its day

- **Status:** accepted, amended by ADR-0013 (the pane holds the whole run, not one reading) and
  ADR-0014 (chosen days: date line from the day key, clock stale tail retired, reading date tail with
  year, staleness narrowed, chosen-day lifecycle)
- **Date:** 2026-12-11

> **Amended by ADR-0014 (2026-12-21):** the clock's date line is always the shown day's full
> Hungarian date formatted from its Budapest day key, and its `· short date` tail is retired; a
> reading screen's date tail carries the year (`· 2025. dec. 25.`) and names any non-today day,
> whether a stale held reading or a deliberately chosen day; a stale day is today's own day still
> painted after the Budapest date moved on or the new day failed to land, never a chosen day; a
> chosen day is session-only and a new-day foreground return lands on today's clock, dropping the
> chosen day and held reading. The rules below stand where they do not conflict.

## Context

The pane shows one reading's text with no date of its own: one header line in the clock's voice —
kind, citation, nothing else (ADR-0009). A reader who leaves the app open through midnight, or comes
back to it the next morning, is then looking at yesterday's text on a screen that cannot say so.

**The measurement that decided it.** Across 2027's 344 day files (through 12-10), every consecutive
pair of days differs — **343 of 343** reading lists. The same citation survives into the next day in
**0.0–3.6%** of cases (alleluja 10 of 274, evangélium 1 of 357, olvasmány and zsoltár none). The
_kind_ usually survives — evangélium on 99.4% of next days, zsoltár 99.7%, alleluja 91.6%, olvasmány
81.4%, szentlecke 76.7% — but at the **same index** only 47.6–80.9%, because a szentlecke pushes the
psalm back one place; 27 days carry a kind twice. So there is no "same reading" to follow: an open text
at midnight is the previous day's by construction, and following by kind would print a new reading under
the old header.

The clock has the same problem and ADR-0002 already answers it: it paints the last known day and fetches
the new one, refusing to blank. The pane needs the same honesty, and so does the stored day: it kept
only kind and ref, so an offline relaunch could paint the references and open nothing.

## Decision

- **The pane holds `{ dayKey, reading }`**, captured from the day the clock was painting when the pane
  opened. A Budapest date change never re-renders it, re-keys it, resets its scroll or swaps in "the
  same kind" from the new day. The clock keeps painting its old day until the new one lands (ADR-0002);
  the pane simply stays on its text.
- **A stale day is named by its own date, in one form on both screens.** The clock's date line appends
  `· febr. 27.`; the pane's header appends the same tail after the citation:
  `evangélium  Lk 15,1-3.11-32 · febr. 27.`. One formatter, from the day key alone
  (`Intl.DateTimeFormat("hu-HU", { month: "short", day: "numeric" })`, formatted from noon UTC because
  a key is a calendar day, not an instant), the same muted colour, no second line, no other word.
- **Staleness is a fact about keys, never about the fetch.** A screen's day is stale exactly when its
  key is not the current Budapest date (`liturgicalDateKey(now)`). The tail is derived from the key, not
  from `failed`: it appears within one 5-second tick of midnight, goes when the day lands, and never
  flickers with a retry.
- **"Today" is the Europe/Budapest date, never the device's.** The clock's date line stays the device's
  Hungarian date (on a phone abroad the two differ harmlessly), but the day, the fetch and the marker
  are Budapest facts.
- **The pane's day never re-keys itself forward.** `← óra` drops the held reading; the next tap opens the
  current day's line. The held reading is a value, not a lookup into the clock's current day.
- **A foreground return into a new day is an entry.** The track settles on the clock and the held
  reading is dropped. A return inside the same day — checking a message, an app switch — leaves the
  pane exactly where it was; closing the pane on every switch would be a gesture against the reader.
  The `visible` handler keeps its two jobs (the day refetch and the wake-lock request, ADR-0004) and
  gains this third.
- **The stored day carries each reading's `texts`**, so an offline relaunch opens a reading the way it
  paints references. Measured over 2027: **≈3.6 KB median, ≈14 KB at the largest** (2027-03-15, the
  Susanna reading), well inside the quota. A day stored in the older shape fails validation and is
  refetched once — ADR-0008's precedent.

## Consequences

- A reader who stays through midnight is not interrupted; a reader who comes back to the app is. Both
  end on a screen that says which day it is showing.
- Two failed midnights are ordinary on a phone left offline, and after 2027-12-31 no new day ever
  lands, so the tail becomes the clock's first permanent piece of chrome. That is what a clock that
  cannot refresh ought to say.
- The clock's date line can wrap on a 390 pt phone (`2027. február 28., vasárnap · febr. 27.`); the
  centred block has the room and no second line is introduced.
- Between midnight and the new day landing, the clock shows its tail for a fraction of a second and
  drops it: the honest state, not a flicker to hide.
- The pane and the clock disagree by design while the pane is held: the pane is still showing 27
  February, and says so. The marker is per screen because the text on the screen is per screen.
- The pane survives a failed refetch because the day does: nothing is thrown away on a failure, the pane
  renders that day's text, and a retry that never lands changes nothing.
- Reopening a reading always starts at the top of the scroller; a same-day return keeps the pane and its
  scroll where they were. Whether a reopened reading should return to its earlier position is open in
  `docs/open-questions.md`.
- Storage holds one day. The text costs about 3.6 KB in the median and 14 KB once, not per reading and
  not per launch.

## Rejected

- **Follow the new day by kind.** 99.4% possible, and a different reading under the same header; the
  psalm's index shifts almost half the time. The header would become a lie about the text.
- **Close the pane at midnight.** The one interruption the app would impose on a reader, and
  inconsistent with the clock painting its old day through a failure.
- **Stay silent.** The pane has no date, so silence is the screen claiming today.
- **`tegnap`.** False after a second failed midnight, and permanent after 2027-12-31.
- **A line saying the text is unavailable.** A sentence of chrome on a screen that is the text, and
  still a claim about the network rather than about the text.
- **Session-deep text only.** "A reading works offline the way the clock does" would then hold only
  while the service worker's 7-day cache lasts.
- **Re-keying the pane on a foreground return.** The same lie as following by kind, with a gesture on
  top of it — the reader's text replaced because they checked a message.

It amends ADR-0001's "the app opens on the clock" with the foreground return, and closes open question
1 in `docs/open-questions.md`: a stale day is named, by its own date.
