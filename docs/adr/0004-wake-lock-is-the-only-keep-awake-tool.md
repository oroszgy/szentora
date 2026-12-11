# 0004 — The Screen Wake Lock API is the only keep-awake tool

- **Status:** accepted (the quiet line was removed by ADR-0008; the request itself stands)
- **Date:** 2026-12-10

## Context

A prayer clock is useless if the phone locks after 30 seconds. On iOS, the Screen Wake Lock API works
in Safari tabs since 16.4 but only works inside an installed home-screen web app since **18.4**
(WebKit bug 254545). Older tricks exist — a muted looping video, a hidden playing element — and each
is a small pile of platform behaviour to maintain.

## Decision

Request `navigator.wakeLock.request("screen")` at startup and re-request it whenever the app becomes
visible. Support iOS 18.4+ as the target. When the API is missing or the request is rejected, do
nothing on screen (ADR-0008); do not build a fallback player or a keep-alive hack.

## Consequences

- The clock keeps the screen awake on current iPhones with no extra payload.
- A pre-18.4 device degrades honestly instead of unreliably: the screen simply sleeps.
- Wake locks are released when the app backgrounds; the `visibilitychange` handler is therefore part
  of correctness, not an optimisation.
