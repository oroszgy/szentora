# Open questions

Decisions taken **provisionally** during the initial grilling. None of them is built yet — the stub
paints the time and nothing else — and none should be treated as settled until it is crossed off here
and, where it matters, gets an ADR. Settled ones move to [Resolved](#resolved) at the bottom.

## 1. Midnight and missing data

Decided: the readings date is the Europe/Budapest date; refetch on date change and on foreground; a
failure keeps the last known day and retries hourly. **Question:** should a failure show a small marker
(so a stale day is never mistaken for today's), or stay silent as it is now?

## 2. Sound on arrival

Decided: muted autoplay, sound via YouTube's own control. **Question:** is silent-by-default right for
the adoration, given the Mass feed would also open silent?

## 3. Launch state

Decided: always opens on the clock, remembers only the dim level. **Question:** is that still right
after living with it, or should the app reopen on the screen it was left on?

## 4. Name

`szentora` (szentóra = the holy hour of adoration), Pages URL `oroszgy.github.io/szentora/`. Chosen
without other candidates being weighed: `napi-ora` and `oracio` were the runners-up.

## 5. Device verification still owed

Nothing on the iPhone has been tested yet. Before v1 is called done:

- Wake lock inside the installed app (iOS 18.4+), including returning from background.
- The YouTube embed inside standalone mode: muted autoplay, controls, whether iOS takes the video
  fullscreen natively, and whether the clock over the top band survives that takeover.
- Safe-area layout with `black-translucent`, including the notch and the home indicator — the feed now
  runs under both.
- The pull-down dim on real touch, and the long press on the date that opens the settings sheet.
- The default night step of 0.6 in a dark room, and the 0.92 ceiling against it.

## Resolved

**Adoration geometry — the feed takes the whole screen** (2026-12-10, ADR-0005). Decided from the
prototype on branch `prototype/adoration-layout`: variant D, the full-bleed feed with the clock laid
over its top band, won. Variant E — the same feed with the clock centred on the picture — was the
runner-up and stays on that branch; the variants that keep the clock first (A inset card, C split)
were rejected because they spend the letterbox bands on black.

**Dim: one global level, a configurable night step, default 0.6** (2026-12-10, ADR-0003). The 0.85
step was the wrong shape: too dark to watch the feed by, and the right value depends on the room. The
night step became a setting (0.2–0.92, global, persisted), the 0.92 ceiling stays fixed so the screen
is never fully black, and the setting lives in a sheet opened by a long press on the date rather than
a screen of its own. Both halves of the old question — the floor value and per-screen memory — are
settled by it.
