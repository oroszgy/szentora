# Szentóra — agent notes

A static, installable web app: a fullscreen prayer clock with the daily Catholic readings — their
references on the clock, the full text one tap away — and one swipe from the EWTN live adoration feed.
Hungarian UI, iPhone-first, GitHub Pages.

**v1 is built.** The clock paints the time, the Budapest day's readings, the reading run with their
text, dim, the night-step sheet, the adoration feed and the wake lock. Tapping the clock's date opens
a dark calendar day sheet for choosing another day's readings — a session-only chosen day, a full
Hungarian date line formatted from the day key, a year-bearing reading date tail for non-today days
and day-neutral unavailable copy (ADR-0014). The decisions live in `docs/adr/`; the few still open
are in `docs/open-questions.md` — check before hardening one of them into "the way it is".

## Where the truth lives

- `docs/adr/` — decisions and their reasons. Read the ones covering the area before proposing work; a
  contradiction belongs in the first message, not after the user answered.
- `docs/open-questions.md` — decisions still awaiting confirmation, plus the device checks owed. Do
  not harden one of them into "the way it is" without asking.
- `README.md` — what the app does and the platform limits it accepts.

## Facts about the data source

`https://szentjozsefhackathon.github.io/napi-lelki-batyu/` (project: Napi Lelki Batyu).

- One file per day: `YYYY-MM-DD.json`, CORS `*`, `cache-control: max-age=600`. Measured 10.7–61 KB, a
  typical day 14–22 KB. The normalised day the app stores is
  `{ key, penance, readings: [{ kind, ref, texts }] }`: ≈3.6 KB median, ≈14 KB at the largest day
  (2027-03-15, the Susanna reading).
- Day files exist for every day from 2025-01-01 through 2027-12-31 (1,095 contiguous files, all live
  200); outside that range upstream returns a 404 HTML page. Whole calendar years are generated
  manually upstream and past days are rewritten retroactively. Findings: branch
  `research/upstream-day-coverage` (`docs/research/2026-12-21-upstream-day-coverage.md`).
- The day picker, stepping and month arrows are bounded by the one maintenance constant
  `PUBLISHED_RANGE` in `src/lib/calendar.ts` (2025-01-01 through 2027-12-31); bump it when upstream
  publishes a new year (ADR-0014). Out-of-range days are disabled and stepping stops at the edges.
- The app stores only today's normalised day in `localStorage` (`szentora.day`, shape v2 unchanged);
  chosen days are fetched on demand, cached in session memory only and never survive a relaunch
  (ADR-0014).
- A day carries `date.ISO` and `celebration[]`; each celebration has `title`, `name`, `colorText`
  (Hungarian colour word) and `parts[]`.
- Only `parts[]` whose `short_title` is `olvasmány | szentlecke | zsoltár | alleluja | evangélium`
  **and** which carry a `ref` are readings for the clock; each such part also carries `text`, the
  scripture body as HTML in a JSON string (`b`, `i`, `u`, `small`, `sup`, `br`), which a reading screen
  renders through the whitelist in `src/lib/sanitize.ts`. `kezdőének`, `könyörgés`, `prefáció` etc. are
  not. `ref` is sometimes missing; the same part can appear twice in one celebration.
- Upstream publishes the readings in the liturgy's order; the app keeps the reverse, **the gospel
  first**, in the normalised day as well as on screen (ADR-0013). A day's two olvasmány/szentlecke
  readings reverse with the rest.
- A day can hold several celebrations; sometimes their readings are identical, sometimes not
  (Christmas, the Holy Family). The clock shows one: the last celebration without `typeLocal`
  (ADR-0008).
- `dayOfPenance` is day-level and 0–3: ordinary Friday, Lent Friday, strict fast day. The clock
  prints one line for 1–3 (ADR-0008).
- `typeLocal` marks a celebration that exists in one diocese only (a cathedral's consecration).
- Every celebration also carries `colorText`; the app does not use the liturgical colour any more.
- Upstream has **no licence file** but API.md invites use by other liturgical apps. The app credits it;
  keep the credit.

## Platform facts, verified

- Screen Wake Lock works in installed home-screen web apps from iOS 18.4; before that only in Safari
  tabs (WebKit bug 254545).
- No Fullscreen API on iPhone. A standalone web app keeps the status bar.
- No API to change system brightness; dimming can only be an overlay (`pointer-events: none`).
- YouTube embeds are allowed for the EWTN adoration video (`GBns1m4S1Xk`; oEmbed returns 200).
  Autoplay with sound is blocked; muted autoplay plus a tap works.

## Commands

```bash
npm run dev       # Vite dev server
npm run check     # typecheck + lint + tests, run this before every commit
npm run build     # production build into dist/; BASE_PATH=/<repo>/ for project Pages
```

## Shape

```
src/main.ts            registers the service worker, starts the app
src/app.ts             the DOM shell: clock, reading run, dim, gestures, fetch policy, chosen-day lifecycle, wake lock
src/config.ts          the video id and the readings base URL
src/sheet.ts           both sheets: night step (slider, value, kész, credit) and day calendar (grid, ma)
src/lib/time.ts        clock, full Hungarian date from a day key, year-bearing short date tail
src/lib/readings.ts    upstream shape, app's order, today/chosen-day fetch policy and stored today's day
src/lib/calendar.ts    Monday-first month grid, published-range bounds, day/month stepping
src/lib/pane.ts        held run, date-tail predicate, new-day return, stale-day test
src/lib/sanitize.ts    upstream's inline HTML as a whitelisted node tree
src/lib/dim.ts         dim levels, the drag mapping, the night toggle
src/lib/gesture.ts     the pointer reducer: dim, swipe, long press, taps and the date tap target
src/lib/settings.ts    the persisted night step
src/lib/hint.ts        the persisted one-time back-swipe hint flag
src/lib/wake-lock.ts   the Screen Wake Lock keeper and iOS's gesture rule
src/lib/adoration.ts   the feed URL and the online/offline decision
src/lib/track.ts       the row's stops, its give and its throw
src/lib/spring.ts      the settle, sampled from a damped spring into a CSS easing
src/fonts/             the EB Garamond subset, roman 400 and italic 400
public/fonts/OFL.txt   the font's licence, shipped and precached
index.html             the clock and the feed in markup, and the reading screen template
src/styles.css         the one stylesheet
```

Keep logic in `src/lib/` as pure, tested functions and the DOM shell thin. Add a behaviour the same
way `src/lib/time.ts` was added: test first, then wire it in `src/app.ts`.

## Working style

- The skills in `.agents/skills/` come from `mattpocock/skills`; `npx skills update` refreshes them.
- Run `/grill-with-docs` before a non-trivial change: it aligns on the change and records decisions as
  ADRs (the reading pane's shape in ADR-0009, its day in ADR-0010, its run in ADR-0013, choosing
  another day in ADR-0014). Use `/tdd` for anything that belongs in `src/lib/`.
- Deploy is a push to `main`; the workflow runs `npm run check` first, so a red check never ships.

## Verify on the device, not only in the browser

Three things a desktop cannot prove: the wake lock inside the installed app, the YouTube iframe inside
standalone mode (autoplay, controls, fullscreen takeover), and the safe-area layout. Check them on the
iPhone once those pieces exist. The full list of owed device checks — including the away-day date tap,
day sheet, 44 px cells, month arrows and stepping in standalone mode, and VoiceOver/Switch Control
reachability — lives in `docs/open-questions.md` §5.

## Agent skills

### Issue tracker

Issues live in GitHub Issues at `oroszgy/szentora`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles, label strings equal to their names. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
