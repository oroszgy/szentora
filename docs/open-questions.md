# Open questions

Decisions taken **provisionally** while the stub was built. Each one is implemented, each one is easy
to change, and none of them should be treated as settled until it is crossed off here and, where it
matters, gets an ADR. Settled ones move to [Resolved](#resolved) at the bottom.

## 1. Dim floor and per-screen memory

Implemented: one shared level, persisted, overlay capped at 0.92 opacity, double tap toggles between
full brightness and 0.85. Because the feed owns its touches (ADR-0005), the drag works on the clock
screen only. **Question:** is 0.85 dark enough as the "night" step, and should the adoration screen
remember its own level instead of sharing one?

Prototype: branch `prototype/adoration-layout`, `npm run prototype:adoration`, carries a veil slider
with 0 / 0.85 / 0.92 presets — the night step can only be judged on the phone, in the room.

## 2. Midnight and missing data

Implemented: the readings date is the Europe/Budapest date; refetch on date change and on foreground;
a failure keeps the last known day and retries hourly. **Question:** should a failure show a small
marker (so a stale day is never mistaken for today's), or stay silent as it is now?

## 3. Sound on arrival

Implemented: muted autoplay, sound via YouTube's own control. **Question:** is silent-by-default right
for the adoration, given the Mass feed would also open silent?

## 4. Launch state

Implemented: always opens on the clock, remembers only the dim level. **Question:** is that still
right after living with it, or should the app reopen on the screen it was left on?

## 5. Name

`szentora` (szentóra = the holy hour of adoration), Pages URL `oroszgy.github.io/szentora/`. Chosen
without other candidates being weighed: `napi-ora` and `oracio` were the runners-up.

## 6. Device verification still owed

Nothing on the iPhone has been tested yet. Before v1 is called done:

- Wake lock inside the installed app (iOS 18.4+), including returning from background.
- The YouTube embed inside standalone mode: muted autoplay, controls, whether iOS takes the video
  fullscreen natively, and whether the clock over the top band survives that takeover.
- Safe-area layout with `black-translucent`, including the notch and the home indicator — the feed now
  runs under both.
- The pull-down dim on real touch, on the clock screen.
- The 0.85 night step (question 1), in the dark.

## Resolved

**Adoration geometry — the feed takes the whole screen** (2026-12-10, ADR-0005 amended). Decided from
the prototype on branch `prototype/adoration-layout`: variant D, the full-bleed feed with the clock
laid over its top band, won. Variant E — the same feed with the clock centred on the picture — was the
runner-up and stays on that branch; the variants that keep the clock first (A inset card, C split) were
rejected because they spend the letterbox bands on black.
