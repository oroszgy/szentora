# 0014 — Choosing another day: a session-only chosen day in a dark calendar sheet

- **Status:** accepted, amends ADR-0001 (the clock's date opens a day sheet; a chosen day is never launch
  state), ADR-0002 (chosen-day fetch, storage, bounds and failure copy), ADR-0003 (date tap vs long
  press and double tap; 44 pt date target), ADR-0008 (the clock may show a chosen day; its date line
  names the shown day from its Budapest key), ADR-0010 (date line from the day key, clock stale tail
  retired, reading date tail with year, staleness narrowed, chosen-day lifecycle) and ADR-0013 (a
  chosen day's held run and a new-day foreground entry)
- **Date:** 2026-12-21
- **Decided by:** the user, through the wayfinder map [Wayfinder: choosing another day's
  readings](https://github.com/oroszgy/szentora/issues/18) — prototype ticket #21 and grilling tickets
  #22–#25

## Context

The ask is to switch days for the daily readings — the gospel and the rest of the Mass — perhaps by
tapping the clock's date. v1 is a clock for today: the Budapest day's one Mass references, full text
in the reading run, adoration on the left wing. The day is identified by a Budapest day key; a held
reading belongs to its day; the clock's date line is the device's Hungarian date; a stale day gets a
`· short date` tail; a long press on the date opens the night-step sheet and a double tap on the clock
toggles dim.

Facts checked before deciding:

- Upstream publishes one JSON per day from **2025-01-01 through 2027-12-31** inclusive — 1,095
  contiguous days, all live URLs 200; missing or outside dates return a 404 HTML page. Whole calendar
  years are generated manually, there is no rolling horizon, and past days are rewritten
  retroactively. Files are 11–61 KB raw; the normalised day is ≈3.6 KB median / ≈14 KB max. Findings
  live on branch `research/upstream-day-coverage`
  (`docs/research/2026-12-21-upstream-day-coverage.md`).
- Native `<input type="date">` on iOS is an OS-owned picker: it follows the device locale, ignores
  `min`/`max` (WebKit bug 225639), cannot be dimmed or dark-styled, and `showPicker()` is unsupported.
  A custom calendar grid in `#sheet-host` is the only fully dark, bounded, dependency-free option;
  its accessibility work and device checks remain owed. Findings live on branch
  `research/ios-date-picker` (`docs/research/2026-12-21-ios-date-picker.md`).
- Prototype on branch `prototype/away-day` (commit `773c459`): three structurally different journeys;
  the user chose **B · Naptárlap**, then rejected any extra controls on the main screen. B was revised
  to keep the clock exactly today's simple stack, with all day selection in the sheet. Losing A
  (native date input) and C (stepper + three selects) remain on the branch.

## Decision

### The chosen day

- A day other than today deliberately selected on the clock is a **chosen day**. The whole clock
  becomes that day: its full Hungarian date, penance, references and reading run. The live clock time,
  wake lock and adoration feed are unaffected. Only the clock's date opens the day sheet; feast-name
  search, changing the live time or time zone, and bookmarks/notes/sharing are out of scope.
- The app always opens on today's Budapest clock. A chosen day and any reading run never survive a
  relaunch; only dim, night step and the one-time hint flag persist. A reading run is never the launch
  state.
- While the app is open, a chosen day survives midnight: the clock keeps its date, penance and
  references, and an open reading keeps its text and scroll. Today advances silently, so `ma` returns
  to the new today; if the chosen day becomes today, it is simply today. A same-day foreground return
  keeps the chosen day and open reading exactly where they were. A return into a new Budapest day is an
  entry: it lands on the clock showing the new today and drops the chosen day and held reading. "New
  day" means the Budapest date changed since the app last observed it — not "chosen day ≠ today".

### Picker and return

- The date is a tap target at least 44×44 pt around the date text only (wrapped lines included; never
  the time, penance line or references). Visually the date is unchanged: no hint, underline, chevron
  or label. Drags starting inside that box still belong to the clock surface (dim and swipe).
- Tapping the date opens a dark app-owned calendar sheet in `#sheet-host` above the dim layer and
  outside the track: a Monday-first Hungarian calendar grid, 44 px day cells, today dot, selected
  fill, out-of-range days disabled, month prev/next arrows, a previous/next day row, and a lowercase
  `ma` link in the sheet header (disabled when already today). Tapping a day selects it and closes
  the sheet.
- The date tap is exempt from double-tap pairing and resets it: date-then-clock or clock-then-date
  never toggles dim. Double tap elsewhere on the clock still toggles the night step. A 600 ms still
  press on the date still opens the night-step sheet; its release opens nothing. The tap works in
  every clock state (today, chosen day, loading, failure/offline, any dim level). The reading strip's
  long press and all other gestures are unchanged.
- In the gesture reducer, the press carries its start target (`clock`, `date`, `strip`, `body`,
  `band`) instead of the overloaded `onDate` boolean. A date press emits a date-tap intent and skips
  double-tap pairing, while date and strip own the long press.

### Naming and staleness

- The clock's date line is always the shown day's full Hungarian date formatted from its Budapest day
  key (e.g. `2026. december 25., péntek`), for today and chosen days alike. Today's line now follows
  the Budapest day rather than the device date. The clock's `· short date` stale tail is retired: a
  failed midnight shows the old day's own date, because the date line already names the day. A chosen
  day adds no marker or control on the clock.
- A reading screen's header carries a **date tail** whenever its day is not Budapest today — a
  deliberately chosen day or a stale held reading: `· 2025. dec. 25.` (Hungarian short date with year,
  formatted from the day key alone at noon UTC). It disappears if that day becomes today.
- A **stale day** is today's own day still painted after the Budapest date has moved on or the new
  day failed to land — never a correctly fetched new day and never a chosen day. A chosen day is
  deliberate, not stale.
- Glossary gains **Today**, **Chosen day** and **Date tail**; **Stale day** narrows; **Day**,
  **Reading screen** and **Held run** wording includes chosen days.

### Fetching, storage and bounds

- `localStorage` keeps only today's normalised day (`szentora.day`, shape v2 unchanged); chosen days
  are cached in memory for the open session and fetched on demand again after a relaunch. The
  service worker's network-first HTTP cache (30 entries, 7 days) stays as is.
- Choosing or stepping immediately changes the date line to the chosen day's full date, hides penance
  and clears the old references, showing `betöltés…`. On success paint that day; on 404, network
  failure or malformed/empty data show `A nap olvasmányai nem érhetők el.` while keeping the date.
  The 8 s timeout stays. Latest selection wins; superseded responses never paint over it (they may
  still fill the session cache). Today's own midnight keeps ADR-0002: the old day stays painted until
  the new day lands.
- One day-neutral unavailable line, `A nap olvasmányai nem érhetők el.`, replaces `A mai olvasmányok
nem érhetők el.` for every day — empty, 404 or failure, today or chosen.
- Picker months/day cells and previous/next stepping are bounded to upstream's known range
  **2025-01-01 through 2027-12-31**; out-of-range days are disabled and previous/next stop at the
  edges. The range is a documented constant to bump when upstream publishes a new year; inside the
  range a missing or malformed day shows the unavailable line.
- Today's day keeps its ADR-0002 midnight/visibility/hourly fetch and storage even while a chosen day
  is shown, so `ma` and relaunch find today fresh. Chosen days fetch on demand, cache in memory, and a
  failed chosen day retries hourly while shown, immediately on a new selection or a same-day
  foreground return.

## Consequences

- The main clock stays time, date, penance and references; the picker lives in a sheet. The chosen
  day's date line names it; no extra control or marker appears on the clock.
- On a phone abroad the date line now follows Budapest, not the device date; ADR-0010's exception for
  the clock's date line is removed.
- A failed midnight shows the old day's own date with no extra tail; reading screens still carry a
  year-bearing date tail, so the day of a held text is always named, whether stale or chosen.
- Choosing another day is in practice an online/session feature: only today's day is stored offline;
  the service worker's HTTP cache may still cover visited days opportunistically. The picker range is
  a maintenance constant; if upstream extends beyond 2027 the constant must be bumped.
- The hidden date tap joins the hidden date long press: no visible cue. VoiceOver/Switch Control
  reachability of the date target and the calendar sheet is still owed in `docs/open-questions.md`
  §5.
- The build will change `readingsMessage` and its tests to the day-neutral copy, widen the gesture
  reducer's start-target model, format the clock date line from the day key, retire the clock's stale
  tail, add the year to the reading date tail, and add the calendar/day-sheet logic as pure tested
  functions in `src/lib/` plus a thin DOM sheet. No implementation is part of this map.
- The prototype branch remains the primary source; the winning variant is B, simplified, at
  `/?prototype=away-day&variant=B&day=2026-12-25&open=sheet`.

## Rejected

- **Native `<input type="date">` as the picker.** OS-owned, device-locale UI, ignored `min`/`max`,
  undimmeable bright chrome; kept as losing variant A on `prototype/away-day`.
- **Stepper + three selects as the picker.** Kept as losing variant C.
- **Any extra control or marker on the main clock** — chevrons, `vissza a mához` pill, `másik nap`
  line, underline, chevron or one-time hint. The user asked for a very simple clock; the date text
  itself is the target.
- **A delayed date tap to preserve double-tap dim on the date**, dropping double-tap dim entirely,
  blocking dim/swipe on the date, or widening the target to the penance line.
- **Remembering a chosen day or reading run across a relaunch**, resetting a chosen day at active
  midnight, resetting a same-day foreground return, or keeping a chosen day across a new-day
  foreground return.
- **Keeping the device date line and clock stale tail for today**, two date-line rules, omitting the
  year from the reading date tail, or showing a date tail only for stale today and none for a chosen
  day.
- **Persisting multiple visited days or precaching a window**, leaving dates unbounded (dead ends),
  keeping the previous day painted while a chosen day loads, keeping old references under the new
  date, today-specific failure copy, pausing today's background fetch, serializing stepping, or no
  hourly retry for a failed chosen day.
- **A fourth track screen or a native OS sheet for the picker**; the day sheet lives in the existing
  sheet host.
- **Out of scope:** feast-name search or shortcuts, changing the live time or time zone, bookmarks,
  notes, sharing or notifications, opening the picker from the reading header or adoration feed,
  re-litigating which Mass a day shows (ADR-0008), and implementation in this map.

## References

- Prototype: branch `prototype/away-day` (commit `773c459`); final state
  `/?prototype=away-day&variant=B&day=2026-12-25&open=sheet`.
- Research: `research/upstream-day-coverage`
  (`docs/research/2026-12-21-upstream-day-coverage.md`); `research/ios-date-picker`
  (`docs/research/2026-12-21-ios-date-picker.md`).
- Wayfinder map: <https://github.com/oroszgy/szentora/issues/18>.
