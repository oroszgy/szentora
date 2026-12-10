# Szentóra

A prayer clock for the iPhone, installable from the browser, hosted on GitHub Pages. It replaces a
fullscreen clock app used for prayer: the time, the day's Catholic reading references, and one swipe
away the EWTN live adoration feed.

_Szentóra — szentóra, the holy hour of adoration._

**Status: stub.** The scaffolding is here and the decisions are recorded; the app itself is yet to be
built. Today it paints the time and nothing else.

## The intended app

| Screen                 | Content                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| Clock (opens here)     | `HH:MM`, the long Hungarian date, the liturgical colour, the day's readings as references |
| Adoration (swipe left) | The EWTN live adoration embed, full screen, with the time laid over its top band          |

Pull down to dim, double tap for the night step, swipe left for the feed; the app keeps the screen
awake. Settings are one long press away: hold the date and the night step is a slider, 0.6 by default.

## What exists in this stub

- Vite + TypeScript, no UI framework; `src/app.ts` paints the clock, `src/lib/time.ts` is the one
  tested module (`npm test`).
- `vite-plugin-pwa`: manifest, icons, service worker, `autoUpdate` registration.
- `.github/workflows/deploy.yml`: `npm ci` → `npm run check` → `vite build` → GitHub Pages.
- Decisions in [`docs/adr/`](docs/adr/) and the still-open questions in
  [`docs/open-questions.md`](docs/open-questions.md).
- Matt Pocock's skills in `.agents/skills/` (`skills-lock.json` pins them).

Not here yet: readings, gestures, dim, wake lock, the player. Each has an ADR saying what it should
be, which is the point of the stub.

## Honest limits

- **No system brightness control from the web.** Dimming will be a black overlay: it looks like
  brightness, it does not save battery and it cannot outshine sunlight.
- **No true fullscreen on iPhone.** An installed web app keeps the status bar; `black-translucent`
  and safe-area insets keep it quiet.
- **Wake lock needs iOS 18.4+** inside a home-screen web app. Older iOS gets a hint, not a hack.
- **The feed is a YouTube iframe, not our player.** A dead stream is handled with a link out.

## Data

Daily readings come from [Napi Lelki Batyu](https://github.com/szentjozsefhackathon/napi-lelki-batyu):
one JSON per day (`…/YYYY-MM-DD.json`, ~3–5 KB, CORS open), generated through 2027-12-10. The upstream
project has no licence file but documents this use; the app will credit it.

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
