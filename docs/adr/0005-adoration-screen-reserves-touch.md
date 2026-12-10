# 0005 — The adoration screen reserves touch for its own chrome

- **Status:** accepted (no gesture layer, one feed, quiet fallback); provisional (the inset layout)
- **Date:** 2026-12-10

## Context

A full-bleed YouTube iframe swallows every touch that lands on it. Two options existed: a transparent
gesture layer above the video (gestures everywhere, YouTube's controls unreachable) or keeping the
iframe interactive (YouTube works, the app's gestures need their own space). The user chose the
second.

That choice has a layout cost. There is no "full-bleed video with gestures" version of it.

## Decision

- The adoration screen is three bands: a slim header with the time and date, the video block filling
  the middle, and a footer with the back control. Gestures and the back control live in the bands.
- One feed, hardcoded: EWTN Live Eucharistic Adoration (`GBns1m4S1Xk`), loaded as a YouTube embed on
  first visit and kept mounted.
- Autoplay is muted (`mute=1&playsinline=1`), because iOS blocks sound on autoplay; sound is a
  deliberate tap on YouTube's own speaker. No proxying, no custom player.
- Offline, the screen shows a quiet line and a link to the video on YouTube. When the network
  returns, the embed is mounted again.

## Consequences

- YouTube's chrome (title, logo, pause, quality) keeps working; we cannot style or hide it.
- The video is inset rather than edge-to-edge. It never overlaps the time or the safe areas.
- A stream that ends or an embed YouTube refuses cannot be detected from outside the iframe: the
  link out is the only remedy. This is the accepted cost of not owning the player.
