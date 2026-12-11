# 0007 — Static hosting on GitHub Pages, Vite and TypeScript, no framework

- **Status:** accepted
- **Date:** 2026-12-10

## Context

The app is one page, two screens, one gesture set and one HTTP fetch. It must be installable from the
browser, work offline for the clock, and cost nothing to host. A framework was on the table; so was a
build-time data pipeline.

## Decision

- **Vite + TypeScript, vanilla DOM.** No UI framework: the DOM shell (`src/app.ts`) is a few hundred
  lines, and its state stays small and cohesive — the current screen, the dim level, the night step,
  the readings fetch state and the wake-lock status, each decided by a pure module and held by the
  shell.
- **Pure logic in `src/lib/`, tested with Vitest.** Time and date formatting, reading normalisation,
  dim mapping and gesture decisions are plain functions with unit tests.
- **`vite-plugin-pwa`** for the manifest, the service worker and the readings runtime cache.
  `autoUpdate` registration; the app shell is precached, so the clock opens offline.
- **GitHub Pages via Actions**, deployed on push to `main` after `npm run check`. Project Pages need
  `BASE_PATH=/<repo>/`, read by `vite.config.ts`; local development uses `/`.
- `main` is the only branch that deploys; nothing else reaches the site.

## Consequences

- Nothing to pay for, nothing to operate, no server to patch.
- The repository is public, so the app is public; that is acceptable for a prayer clock and the data
  is public anyway.
- Project Pages means the app lives under `/szentora/`, which `base`, `start_url` and the manifest
  scope all follow.
- The service worker precaches the shell; a stale cache is fixed by `autoUpdate` on the next visit.
