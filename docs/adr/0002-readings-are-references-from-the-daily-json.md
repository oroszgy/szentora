# 0002 — Readings are references, read from the per-day JSON at runtime

- **Status:** accepted, amended by ADR-0014 (chosen days: on-demand fetch, session memory,
  known-range bounds and day-neutral failure copy); the stale day's marker is ADR-0010 (amended by
  ADR-0014)
- **Date:** 2026-12-10

## Context

The upstream project publishes three shapes: `igenaptar.json` (8 MB raw, 1.45 MB gzipped, a 13-month
window), `YYYY.json` (a full year), and `YYYY-MM-DD.json` (one day, 10.7–61 KB — typically 14–22 KB —
CORS `*`). The clock only needs the day's references: `olvasmány`, `zsoltár`, `evangélium` with their
citations.

Shipping the full text was considered and rejected for v1: it changes the character of a clock into a
reader, and it needs a reading UI that v1 does not have. The daily file already carries the full texts,
so that door stayed open — ADR-0009 took it.

## Decision

- Fetch the day file for the **Europe/Budapest** date, not the device date. The clock follows the
  device clock; the liturgical day is a Hungarian fact. A deliberately chosen day is fetched on
  demand by its Budapest day key (ADR-0014).
- Extract only parts whose `short_title` is a reading and which carry a `ref`; dedupe identical
  parts; order them `olvasmány/szentlecke → zsoltár → alleluja → evangélium`.
- Cache today's normalised day in `localStorage` (`szentora.day`, shape v2) and chosen days in
  session memory; let the service worker cache the HTTP responses. Only today's day is persisted
  (ADR-0014).
- Refetch today's day when the Budapest date changes (checked on the clock tick and when the app
  becomes visible); it keeps fetching in the background while a chosen day is shown (ADR-0014).
- For today's day, a 404 or network failure keeps the last known day on screen and retries hourly;
  it never blanks the clock. For a chosen day, choosing changes the date line at once with
  `betöltés…`, then paints the day or shows the day-neutral `A nap olvasmányai nem érhetők el.`
  Latest selection wins; a failed chosen day retries hourly while shown and immediately on a new
  selection or a same-day foreground return. Picker and stepping are bounded to the published
  **2025-01-01–2027-12-31** range, with out-of-range days disabled (ADR-0014).

## Consequences

- No build-time pipeline, no repository copy of upstream data, no drift. The app is current as soon
  as upstream generates the day.
- Data stops existing after 2027-12-31 upstream (the published range is 2025-01-01 through
  2027-12-31, a constant to bump when upstream publishes a new year); the hourly retry plus the
  last-known-day policy is the whole story until upstream extends it.
- If the upstream shape changes, `normalizeDay` is the only place to touch.
- The day's text now travels with the references and is stored with them (ADR-0009), and a reading
  held across midnight keeps the day it came from and is named by that day's date (ADR-0010). The
  fetch policy above was unchanged by either until ADR-0014 extended it for chosen days.
