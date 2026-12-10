# Open questions

Decisions taken **provisionally** while the stub was built. Each one is implemented, each one is easy
to change, and none of them should be treated as settled until it is crossed off here and, where it
matters, gets an ADR.

## 1. Adoration screen geometry

Implemented: three bands — header (time, date), inset video, footer with `← óra`. Alternative that
was rejected for now: full-bleed video with the time overlaid and thin gesture hot zones at the screen
edges. **Question:** is the inset video the right trade for a clean clock, or does the feed want the
whole screen?

## 2. Dim floor and per-screen memory

Implemented: one shared level, persisted, overlay capped at 0.92 opacity, double tap toggles between
full brightness and 0.85. **Question:** is 0.85 dark enough as the "night" step, and should the
adoration screen remember its own level instead of sharing one?

## 3. Midnight and missing data

Implemented: the readings date is the Europe/Budapest date; refetch on date change and on foreground;
a failure keeps the last known day and retries hourly. **Question:** should a failure show a small
marker (so a stale day is never mistaken for today's), or stay silent as it is now?

## 4. Sound on arrival

Implemented: muted autoplay, sound via YouTube's own control. **Question:** is silent-by-default right
for the adoration, given the Mass feed would also open silent?

## 5. Launch state

Implemented: always opens on the clock, remembers only the dim level. **Question:** is that still
right after living with it, or should the app reopen on the screen it was left on?

## 6. Name

`szentora` (szentóra = the holy hour of adoration), Pages URL `oroszgy.github.io/szentora/`. Chosen
without other candidates being weighed: `napi-ora` and `oracio` were the runners-up.

## 7. Device verification still owed

Nothing on the iPhone has been tested yet. Before v1 is called done:

- Wake lock inside the installed app (iOS 18.4+), including returning from background.
- The YouTube embed inside standalone mode: muted autoplay, controls, whether iOS takes the video
  fullscreen natively.
- Safe-area layout with `black-translucent`, including the notch and the home indicator.
- The pull-down dim and the horizontal swipe on real touch, over the clock only and over the header
  and footer of the adoration screen.
