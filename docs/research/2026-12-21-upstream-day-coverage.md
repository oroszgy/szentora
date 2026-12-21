# Upstream day-file coverage (Napi Lelki Batyu)

- Ticket: [#19](https://github.com/oroszgy/szentora/issues/19) (research; consumed by #24)
- Researched: 2026-12-21 (live checks around 09:03 UTC)
- Upstream snapshot: `szentjozsefhackathon/napi-lelki-batyu@0c76ceabfd48b41e64ad77ec3c9a1c7c3dc843f0`
  (`main`, commit dated 2026-12-18 21:36 +0800)
- Live base URL: `https://szentjozsefhackathon.github.io/napi-lelki-batyu/`

## Answer at a glance

| Question                                    | Finding                                                                                                                                                                                                                                  |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Range                                       | `2025-01-01` through `2027-12-31`, inclusive — exactly 1,095 day files (365 per year).                                                                                                                                                   |
| Every day present?                          | Yes. The tree is contiguous with no gaps or extras, and all 1,095 day URLs returned HTTP 200 live.                                                                                                                                       |
| Future days scheduled / rolling horizon?    | No automatic generator. All 1,095 days (including the whole of 2027) are pre-generated, manually committed build output and deployed by push. The weekly Pages workflow only rebuilds HTML pages; it does not generate JSON or add days. |
| How it grows                                | A maintainer runs `generate.py` locally for a requested set of whole calendar years (CLI flags), commits the output, and pushes; CI validates and deploys. Adding a new year requires a new generation + commit + push.                  |
| Do existing day files change retroactively? | Yes. A generation run rewrites every day of the requested years, and many past dates were changed in commits after their initial publication (all 1,095 current files were last touched 2026-12-17/18).                                  |
| Missing dates                               | HTTP 404, `content-type: text/html; charset=utf-8`, a 3,822-byte custom Hungarian HTML 404 page — not JSON. Same body/etag for before-range, after-range and invalid dates.                                                              |

**Correction to local notes:** `AGENTS.md:28` and `README.md:80` in this repo say day files exist
through 2027-12-10. The current upstream source and live site contradict that: the range extends to
**2027-12-31**, and 2027-12-31 returns 200 with content matching the current upstream tree. Those
local notes are not edited by this ticket.

## Primary sources and evidence

### Source-tree range

At upstream `main` (`0c76ceabfd48b41e64ad77ec3c9a1c7c3dc843f0`):

- `git ls-tree -r --name-only HEAD napi_batyuk` contains 1,095 files: 365 for 2025, 365 for 2026,
  365 for 2027, from `2025-01-01.json` to `2027-12-31.json`. Checking every calendar date from the
  first to the last yields no missing day and no extra day.
- The day files are committed generated output, not deleted-after-use artifacts:
  `DEVELOPMENT.md:440-441` says the generated `static/*.json` and `napi_batyuk/*.json` output is
  committed to the repo, and `web/scripts/copy-data.mjs` copies every `napi_batyuk/*.json` into the
  Astro build (so it is published at the site root by the Pages deploy; see also
  `.github/workflows/static.yml:68-72`).
- `API.md:30-34` states that data exists only for the years most recently generated, and that a
  missing requested year means it has not yet been generated — not an error on the consuming side.

### Live HTTP probes (2026-12-21)

| URL                                                                                                | Status | Content-Type                      |  Bytes | Notes                                          |
| -------------------------------------------------------------------------------------------------- | -----: | --------------------------------- | -----: | ---------------------------------------------- |
| `/2025-01-01.json`                                                                                 |    200 | `application/json; charset=utf-8` | 16,333 | Byte-identical (SHA-256) to the repo file.     |
| `/2026-12-21.json`                                                                                 |    200 | `application/json; charset=utf-8` | 26,630 | Parsed JSON equal to the repo file.            |
| `/2027-12-31.json`                                                                                 |    200 | `application/json; charset=utf-8` | 27,807 | Byte-identical (SHA-256) to the repo file.     |
| `/2024-12-31.json`                                                                                 |    404 | `text/html; charset=utf-8`        |  3,822 | Custom 404 HTML.                               |
| `/2028-01-01.json`                                                                                 |    404 | `text/html; charset=utf-8`        |  3,822 | Same body/etag as other 404s.                  |
| `/2025-02-29.json`, `/2025-13-01.json`, `/2026-02-29.json`, `/2030-06-15.json`, `/2024-01-01.json` |    404 | `text/html; charset=utf-8`        |  3,822 | Invalid or out-of-range dates behave the same. |

A full sweep of all 1,095 dates in `2025-01-01..2027-12-31` returned 200 for every date (two
transient 503s from the parallel HEAD sweep, on 2026-04-05 and 2026-11-06, each immediately
rechecked 200 on three sequential GETs). The current upstream tree's 1,095-day completeness plus
`copy-data.mjs` copying every day file accounts for the full set; the live samples match the
committed bytes.

Response headers on existing day files (2026-12-21):

- `content-type: application/json; charset=utf-8`
- `access-control-allow-origin: *`
- `cache-control: max-age=600`
- `last-modified: Fri, 18 Dec 2026 13:39:36 GMT` (the Pages deploy time, matching the upstream
  deploy run for commit `0c76ceab`)

Missing-date response (same for `/2024-12-31.json` and `/2028-01-01.json`, identical SHA-256 and
ETag): status 404, `content-type: text/html; charset=utf-8`, CORS `*`, no JSON body. The body is the
custom Astro 404 page: `<title>Az oldal nem található - Napi Lelki Batyu</title>`, heading
`Ez a lap nem (vagy még nem) létezik`, with generic Hungarian help text and site navigation.

### How the range grows (and when future days appear)

- `generate.py` is the only generator. Its CLI (`generate.py:593-655`) selects **whole calendar
  years**:
  - `--year YYYY` (defaults to the current calendar year),
  - `--previous-years N` (defaults to `0`),
  - `--do-next-year` (defaults to false).
- Before generating, `cleanOldBatyukJsonFiles()` deletes all `static/*.json` and
  `napi_batyuk/*.json` (`generate.py:80-108`), then each requested year is generated and every day
  in that year is written to `napi_batyuk/YYYY-MM-DD.json` (`generate.py:488-499`). Consequently the
  published day-file range is exactly the year set of the latest generation, not an accumulating
  archive unless prior years are included in the flags. For example, around 2026 the 2025–2027 set
  corresponds to `--year 2026 --previous-years 1 --do-next-year`; the upstream plan shows that
  invocation in use (`plans/2026-12-05-statikus-oldalak-ujratervezese.md:366-368`).
- Generation is **manual**, not scheduled: `DEVELOPMENT.md:434-441` says `generate.py` does not run
  in CI because `breviar.sk` sits behind a Cloudflare JS challenge and requires a manual download;
  the generated JSON is committed locally. CI (`validate-pr.yml` and `static.yml`) only validates
  and builds/deploys.
- `.github/workflows/static.yml` triggers on pushes to `main`, a weekly Monday `schedule`
  (`17 3 * * 1`), and `workflow_dispatch`; its steps validate, build the Astro frontend and deploy
  (`static.yml:32-75`). It never runs `generate.py`. The weekly schedule exists only to refresh the
  Astro HTML pages' rolling `-30 days..+9 months` window (`static.yml:9-15`; `DEVELOPMENT.md:472-476`)
  — it does not create or alter day JSON files. The rolling `+365 days` filter in `generate.py:673-688`
  applies only to `static/igenaptar.json`, not to `napi_batyuk/*.json`.
- Git history shows the day files first committed on 2026-12-04 in
  `57565f398704f3ad5cebfdfa97295b92baf67bd7` (`batyuk/ generált naptár commitolása (2025-2027)`),
  adding all 1,095 day files (2025–2027) plus annual outputs in one commit. They were moved from
  `batyuk/` to `napi_batyuk/` shortly after in `e5b6d5bd2fcb72fe1112889b80a74e1c044cf06f`. There is no
  history of a background job or auto-incrementing day horizon: a year becomes available when a
  maintainer runs the generator with that year in scope and pushes the commit, which then triggers
  the Pages deploy.

### Retroactive changes to existing days

- Files are not immutable archival snapshots: each generation overwrites every day in the requested
  years (`generate.py:488-499`, `overwrite=True`), and `cleanOldBatyukJsonFiles()` removes all
  previous generated JSON first (`generate.py:80-108`). Upstream documentation reinforces that a
  content/code change requires a manual regeneration and commit (`DEVELOPMENT.md:486-490`).
- Observed in git history: 44 commits touch `napi_batyuk/` since the split. `napi_batyuk/2025-01-01.json`
  has 19 commits on its current path, the latest being `184e79d0` on 2026-12-18 10:03 +0800
  (`Generált kimenet: kezdőének és áldozási ének ref/cause/alternatíva`), which changed its reading
  structure (e.g. splitting the opening chant into an array with refs). `napi_batyuk/2027-12-31.json`
  has 23 commits on its path. Across all 1,095 current day files, the last-touch commits are
  2026-12-17/18: 598 files last changed in `184e79d0`, 409 in `cfc07790`, 36 in `be30cc2d`, 27 in
  `0c76ceab`, and the remaining 25 across three other 2026-12-18 commits. In other words, past dates
  (including 2025) are routinely regenerated alongside future ones.

## Practical consequences for #24 / the map

- Treat `2025-01-01..2027-12-31` as the current picker bounds snapshot, but not as a permanent
  upstream API promise. Upstream only documents "years most recently generated" (`API.md:30-34`);
  bounds can change only with an upstream generation/commit/deploy. No automatic horizon guarantees
  2028 will appear on a date.
- A missing/out-of-range date returns **404 HTML**, not JSON. Unavailable-day handling should check
  HTTP status/content-type and avoid parsing the 404 HTML as day data.
- Cached past days can legitimately change upstream (typically on generator/data updates), so
  long-lived/client caches should account for retroactive regeneration; upstream serves them with
  `cache-control: max-age=600`.
- Local repo notes claiming a 2027-12-10 end (`AGENTS.md`, `README.md`, and related text in
  `docs/open-questions.md`) are stale against the current upstream snapshot and live checks.

## Primary references

- Upstream repository: <https://github.com/szentjozsefhackathon/napi-lelki-batyu> at
  `0c76ceabfd48b41e64ad77ec3c9a1c7c3dc843f0` (file paths `API.md`, `README.md`,
  `DEVELOPMENT.md`, `generate.py`, `napi_batyuk/`, `web/scripts/copy-data.mjs`,
  `.github/workflows/static.yml`, `plans/2026-12-05-statikus-oldalak-ujratervezese.md`)
- Commits: `57565f39` (adds 2025–2027 day files), `e5b6d5bd` (moves them to `napi_batyuk/`),
  `184e79d0` / `cfc07790` / `0c76ceab` (recent regeneration commits touching past and future days)
- Live GitHub Pages day URLs and 404 pages probed 2026-12-21; headers, status codes, body sizes and
  SHA-256 comparisons recorded above.
