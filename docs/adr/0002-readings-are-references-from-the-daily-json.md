# 0002 — Readings are references, read from the per-day JSON at runtime

- **Status:** accepted (references only, runtime fetch, cache and failure policy implemented);
  provisional (whether a stale day gets a marker — open question 1)
- **Date:** 2026-12-10

## Context

The upstream project publishes three shapes: `igenaptar.json` (8 MB raw, 1.45 MB gzipped, a 13-month
window), `YYYY.json` (a full year), and `YYYY-MM-DD.json` (one day, ~3–5 KB, CORS `*`). The app only
needs the day's references: `olvasmány`, `zsoltár`, `evangélium` with their citations.

Shipping the full text was considered and rejected for v1: it changes the character of a clock into a
reader, and it needs a reading UI that v1 does not have. The daily file already carries the full texts,
so that door stays open.

## Decision

- Fetch the day file for the **Europe/Budapest** date, not the device date. The clock follows the
  device clock; the liturgical day is a Hungarian fact.
- Extract only parts whose `short_title` is a reading and which carry a `ref`; dedupe identical
  parts; order them `olvasmány/szentlecke → zsoltár → alleluja → evangélium`.
- Cache the normalised day in `localStorage` and let the service worker cache the HTTP response.
- Refetch when the Budapest date changes (checked on the clock tick and when the app becomes
  visible).
- A 404 or network failure keeps the last known day on screen and retries hourly. It never blanks
  the clock.

## Consequences

- No build-time pipeline, no repository copy of upstream data, no drift. The app is current as soon
  as upstream generates the day.
- Data stops existing after 2027-12-10 upstream; the hourly retry plus the last-known-day policy is
  the whole story until upstream extends it.
- If the upstream shape changes, `normalizeDay` is the only place to touch.
