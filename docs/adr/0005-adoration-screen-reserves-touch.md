# 0005 — The adoration screen is the feed, full screen, with the time laid over it

- **Status:** accepted
- **Date:** 2026-12-10
- **Decided by:** prototype `prototype/adoration-layout`, variant D (full bleed)

## Context

A full-bleed YouTube iframe swallows every touch that lands on it. Two options existed: a transparent
gesture layer above the video (gestures everywhere, YouTube's controls unreachable) or keeping the
iframe interactive (YouTube works, the app's gestures need their own space). The user chose the
second.

That choice leaves one question open — how much of the screen the feed gets. The pre-v1 shell shipped
the inset reading: header band, video card, footer band. A prototype settled it: the feed takes the
whole screen and the app's chrome is laid over it, because the interface of a 16:9 embed on a tall
phone is already mostly black bands, and those bands are the natural home for the time.

## Decision

- The adoration screen is the iframe, filling the viewport edge to edge, under the status bar and over
  the home indicator. YouTube letterboxes its 16:9 picture, so on a 19.5:9 phone the picture is a band
  with black above and below.
- The clock sits in the top band: the time, the Hungarian date under it, `pointer-events: none`, above
  the iframe, on a soft scrim.
- The back control is one of two app-owned targets: a floating `← óra` circle, bottom left, above
  the iframe. The second is `Megnyitás a YouTube-on`, bottom right, at least 44 px, above the dim
  layer, present whenever the screen is shown — online and offline alike. It exists because a stream
  that ends cannot be detected from outside the iframe, so the remedy must not vanish with the offline
  stand-in (story 47).
- No gesture layer and no app gestures on this screen. The swipe back and the pull-down dim exist on
  the clock screen; the dim level set there is what the feed is dimmed with.
- One feed, hardcoded: EWTN Live Eucharistic Adoration (`GBns1m4S1Xk`), mounted on first visit and kept
  mounted so returning is instant.
- Autoplay is muted (`mute=1&playsinline=1`), because iOS blocks sound on autoplay; sound is a
  deliberate tap on YouTube's own speaker. No proxying, no custom player.
- Offline, the screen shows a quiet line instead of the iframe; the watch link stays in place. When the
  network returns, the embed is mounted again.

## Consequences

- YouTube's chrome (title, logo, pause, quality) keeps working, and it fades out during playback. When
  it returns — a tap on the feed — it sits over the time for a few seconds. There is no way to hide it
  from outside the iframe; the overlap is accepted.
- The picture is as large as 16:9 allows in a tall viewport. Going edge-to-edge buys the arrangement,
  not a bigger picture: the letterbox bands are where the clock and the two controls live.
- The feed owns every touch except the back control and the watch link, so "swipe right to go back" is
  not available while the feed is up. The back control is the way out, and it must stay findable
  without a gesture.
- A stream that ends, or an embed YouTube refuses, cannot be detected from outside the iframe: the
  always-present link out is the only remedy. This is the accepted cost of not owning the player.
