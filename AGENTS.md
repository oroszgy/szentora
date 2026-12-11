# Szentóra — agent notes

A static, installable web app: a fullscreen prayer clock with the daily Catholic reading references,
one swipe from the EWTN live adoration feed. Hungarian UI, iPhone-first, GitHub Pages.

**This repository is a stub.** It boots and paints the time; readings, gestures, dim, wake lock and
the player are not built. Their decisions are settled in `docs/adr/` — build against those, not from
scratch.

## Where the truth lives

- `docs/adr/` — decisions and their reasons. Read the ones covering the area before proposing work; a
  contradiction belongs in the first message, not after the user answered.
- `docs/open-questions.md` — decisions taken provisionally during the initial grilling, still awaiting
  confirmation. Do not harden one of them into "the way it is" without asking.
- `README.md` — the intended app and the platform limits it accepts.

## Facts about the data source

`https://szentjozsefhackathon.github.io/napi-lelki-batyu/` (project: Napi Lelki Batyu).

- One file per day: `YYYY-MM-DD.json`, ~3–5 KB, CORS `*`, `cache-control: max-age=600`.
- Day files exist through 2027-12-10 and are regenerated upstream; beyond that they 404.
- A day carries `date.ISO` and `celebration[]`; each celebration has `title`, `name`, `colorText`
  (Hungarian colour word) and `parts[]`.
- Only `parts[]` whose `short_title` is `olvasmány | szentlecke | zsoltár | alleluja | evangélium`
  **and** which carry a `ref` are readings for the clock. `kezdőének`, `könyörgés`, `prefáció` etc. are
  not. `ref` is sometimes missing; the same part can appear twice in one celebration.
- A day can hold several celebrations; sometimes their readings are identical (merging them is
  deliberate, ADR-0006), sometimes not (Christmas, the Holy Family).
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
src/main.ts           registers the service worker, starts the app
src/app.ts            the stub shell: paints the time
src/config.ts         the video id and the readings base URL (decided values, not wired yet)
src/lib/time.ts       clock and Hungarian date formatting (the seeded TDD example)
index.html            both screens exist in markup; the adoration one is hidden
src/styles.css        the one stylesheet
```

Keep logic in `src/lib/` as pure, tested functions and the DOM shell thin. Add a behaviour the same
way `src/lib/time.ts` was added: test first, then wire it in `src/app.ts`.

## Working style

- The skills in `.agents/skills/` come from `mattpocock/skills`; `npx skills update` refreshes them.
- Run `/grill-with-docs` before a non-trivial change: it aligns on the change and records decisions as
  ADRs. Use `/tdd` for anything that belongs in `src/lib/`.
- Deploy is a push to `main`; the workflow runs `npm run check` first, so a red check never ships.

## Verify on the device, not only in the browser

Three things a desktop cannot prove: the wake lock inside the installed app, the YouTube iframe inside
standalone mode (autoplay, controls, fullscreen takeover), and the safe-area layout. Check them on the
iPhone once those pieces exist.

## Agent skills

### Issue tracker

Issues live in GitHub Issues at `oroszgy/szentora`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles, label strings equal to their names. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
