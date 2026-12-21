# Szentóra

A prayer clock for the iPhone, installable from the browser, hosted on GitHub Pages. It replaces a
fullscreen clock app used for prayer: the time, the day's Catholic readings — the references on the
clock, the full text one tap away — and, one swipe in the other direction, the EWTN live adoration
feed.

_Szentóra — szentóra, the holy hour of adoration._

**Status: v1.** The clock, the readings and their text, the reading run, the back-swipe, dim, the
night-step sheet, the adoration feed and the wake lock are built. The away-day design — choosing
another day from the clock's date — is recorded in
[ADR-0014](docs/adr/0014-choosing-another-day.md) and is not built yet. What remains is the iPhone
verification still owed in [`docs/open-questions.md`](docs/open-questions.md) §5.

## What it does

| Screen                                                                     | Content                                                                            |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Reading run (one screen per reading, gospel first; swipe left, back right) | One reading's full text, as the Batyu sets it, with its kind and citation          |
| Clock (opens here)                                                         | `HH:MM`, the long Hungarian date, one Mass's references, a penitential day's level |
| Adoration (swipe right; swipe left to return)                              | The EWTN live adoration embed, full screen, with the time laid over its top band   |

Pull down to dim, pull up to brighten, double tap for the night step. Swipe right for the feed; swipe
left — or tap a reference line — for the readings, and each further leftward swipe walks the day's
readings gospel-first; swipe right to step back one reading, and from the gospel to come home. A swipe
is a throw: a quick flick turns the page from almost no distance, a slow drag has to travel half a
screen to leave the clock and a quarter to come back to it, the track gives at its edges instead of
stopping dead, and it settles on a spring. Each wing goes back to the clock with a drag toward it:
leftward from the feed, rightward from the reading. A one-time hint on each wing says the direction
until the first back-swipe — on the reading it sits on the gospel screen, where the clock is one
gesture away; `← óra` is gone. The app asks the screen to stay awake. Settings are one
long press away: hold the date and the night step is a slider (0.2–0.92, 0.6 by default) with its
current value, a `kész` button and the credit. `Megnyitás a YouTube-on` is there in both of the feed's
states — a live stream and a dead one — because a stream that ends cannot be detected from outside the
iframe.

The clock never blanks: a failed fetch keeps the last known day and retries within the hour, at
Budapest midnight and when the app returns. Offline it opens with the last day it had, text included;
with no day stored yet it waits for the first result rather than claiming the readings are missing. A
reading run opened before midnight keeps the day it came from and names it with that day's own date
(`· febr. 27.`) on every screen. The away-day design in ADR-0014 will format the clock's date line from
the day key, retire the clock's own tail, and give the reading's date tail a year; it is not built yet.

## What is here

- Vite + TypeScript, no UI framework. `src/app.ts` is the DOM shell, `src/sheet.ts` the night-step
  sheet.
- Pure, tested modules in `src/lib/`: `time`, `readings` (upstream shape, the app's order, fetch policy,
  storage), `pane` (the held run, the stale-day test), `sanitize` (upstream's inline HTML as nodes),
  `dim`, `gesture`, `settings`, `adoration`, `track`, `spring` (the settle as a generated CSS easing),
  `wake-lock` (the Screen Wake Lock and the gesture that wins it).
- EB Garamond as the measured Hungarian subset (`src/fonts/`, two files) with its OFL licence in
  `public/fonts/`; both precached by the service worker.
- `vite-plugin-pwa`: manifest, icons, service worker, `autoUpdate` registration, and a network-first
  runtime cache for the day files.
- `.github/workflows/deploy.yml`: `npm ci` → `npm run check` → `vite build` → GitHub Pages.
- Decisions in [`docs/adr/`](docs/adr/) and the still-open questions in
  [`docs/open-questions.md`](docs/open-questions.md).
- Matt Pocock's skills in `.agents/skills/` (`skills-lock.json` pins them).

## Honest limits

- **No system brightness control from the web.** Dimming is a black overlay: it looks like brightness,
  it does not save battery and it cannot outshine sunlight.
- **No true fullscreen on iPhone.** An installed web app keeps the status bar; `black-translucent`
  and safe-area insets keep it quiet.
- **Wake lock needs iOS 18.4+, and the first touch after opening.** iOS grants the permission only
  inside a user gesture, so a launch left untouched still sleeps after auto-lock; the first drag or tap
  wins the lock and keeps it, and the clock's one bottom line says so until it is won. Older iOS just
  lets the screen sleep.
- **The feed is a YouTube iframe, not our player.** A dead stream is handled with a link out; the app
  cannot pause or replace it from outside.
- **The wings leave by a swipe only.** There is no button on the reading or the feed: the one-time
  hint is the only cue, and after it is learned there is no visible control. A VoiceOver or Switch
  Control user cannot leave a wing, nor advance inside the reading run; closing and reopening the app
  returns to the clock.

## Data

Daily readings come from [Napi Lelki Batyu](https://github.com/szentjozsefhackathon/napi-lelki-batyu):
one JSON per day (`…/YYYY-MM-DD.json`, 10.7–61 KB measured, typically 14–22 KB, CORS open), published
for every day from 2025-01-01 through 2027-12-31 (1,095 contiguous days; outside that range a 404 HTML
page). Whole calendar years are generated manually upstream and past days can be rewritten. The app
stores today's normalised day with each reading's text (≈3.6 KB median, 14 KB at the largest) in its
own order, the gospel first, so a reading opens offline; the away-day design in ADR-0014 keeps chosen
days in session memory only. The upstream project has no licence file but documents this use for other
liturgical apps; the app credits it in the settings sheet and here.

## Development

```bash
npm install
npm run dev        # Vite dev server
npm run check      # typecheck + lint + tests
npm run build      # dist/  (BASE_PATH=/<repo>/ for project Pages)
npm run preview
```

## Install on the iPhone

Once deployed: open the Pages URL in Safari → Share → **Add to Home Screen** → open it from the home
screen (iOS 18.4+ for the wake lock, then touch the clock once to win it).

## Deploy

Pushing to `main` runs the workflow and publishes `dist/`. Enable **Pages → Source: GitHub Actions**
once in the repository settings.

## Decisions

[`docs/adr/`](docs/adr/) — what was chosen and why; [`docs/open-questions.md`](docs/open-questions.md)
— what is still provisional.
