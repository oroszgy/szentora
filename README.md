# Szentóra

A prayer clock for the iPhone, installable from the browser, hosted on GitHub Pages. It replaces a
fullscreen clock app used for prayer: the time, the day's Catholic readings — the references on the
clock, the full text one tap away — and, one swipe in the other direction, the EWTN live adoration
feed.

_Szentóra — szentóra, the holy hour of adoration._

**Status: v1.** The clock, the readings and their text, the reading pane, dim, the night-step sheet,
the adoration feed and the wake lock are built. What remains is the iPhone verification still owed in
[`docs/open-questions.md`](docs/open-questions.md) §5.

## What it does

| Screen                 | Content                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------- |
| Reading (tap a line)   | One reading's full text, as the Batyu sets it, with its kind and citation          |
| Clock (opens here)     | `HH:MM`, the long Hungarian date, one Mass's references, a penitential day's level |
| Adoration (swipe left) | The EWTN live adoration embed, full screen, with the time laid over its top band   |

Pull down to dim, pull up to brighten, double tap for the night step, swipe left for the feed, swipe
right — or tap a reference line — for the reading; the app asks the screen to stay awake. Settings are
one long press away: hold the date and the night step is a slider (0.2–0.92, 0.6 by default) with its
current value, a `kész` button and the credit. `← óra` comes back from the reading and from the feed,
and `Megnyitás a YouTube-on` is there in both of the feed's states — a live stream and a dead one —
because a stream that ends cannot be detected from outside the iframe.

The clock never blanks: a failed fetch keeps the last known day and retries within the hour, at
Budapest midnight and when the app returns. Offline it opens with the last day it had, text included;
with no day stored yet it waits for the first result rather than claiming the readings are missing. A
reading opened before midnight keeps the day it came from and names it with that day's own date
(`· febr. 27.`) on both screens.

## What is here

- Vite + TypeScript, no UI framework. `src/app.ts` is the DOM shell, `src/sheet.ts` the night-step
  sheet.
- Pure, tested modules in `src/lib/`: `time`, `readings` (upstream shape, fetch policy, storage),
  `pane` (the held reading, the stale-day test), `sanitize` (upstream's inline HTML as nodes), `dim`,
  `gesture`, `settings`, `adoration`, `track`.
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
- **Wake lock needs iOS 18.4+** inside a home-screen web app. Older iOS just lets the screen sleep.
- **The feed is a YouTube iframe, not our player.** A dead stream is handled with a link out; the app
  cannot pause or replace it from outside.

## Data

Daily readings come from [Napi Lelki Batyu](https://github.com/szentjozsefhackathon/napi-lelki-batyu):
one JSON per day (`…/YYYY-MM-DD.json`, 10.7–61 KB measured, typically 14–22 KB, CORS open), generated
through 2027-12-10. The app stores the normalised day with each reading's text (≈3.6 KB median, 14 KB
at the largest), so a reading opens offline. The upstream project has no licence file but documents this
use for other liturgical apps; the app credits it in the settings sheet and here.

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
screen (iOS 18.4+ for the wake lock).

## Deploy

Pushing to `main` runs the workflow and publishes `dist/`. Enable **Pages → Source: GitHub Actions**
once in the repository settings.

## Decisions

[`docs/adr/`](docs/adr/) — what was chosen and why; [`docs/open-questions.md`](docs/open-questions.md)
— what is still provisional.
