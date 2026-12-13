# 0004 — The Screen Wake Lock API is the only keep-awake tool

- **Status:** accepted; amended 2026-12-13 (iOS grants the permission only inside a gesture, so the
  request is made from every gesture too). The quiet line was removed by ADR-0008.
- **Date:** 2026-12-10

## Context

A prayer clock is useless if the phone locks after 30 seconds. On iOS, the Screen Wake Lock API works
in Safari tabs since 16.4 but only works inside an installed home-screen web app since **18.4**
(WebKit bug 254545). Older tricks exist — a muted looping video, a hidden playing element — and each
is a small pile of platform behaviour to maintain.

**The permission is granted only inside a gesture.** WebKit denies the wake-lock request unless the
document holds transient activation at the moment it is made (`WakeLock::request` in WebCore: with no
permission decision stored, activation is the decision). A request made while the page loads is
therefore refused on iOS, in a Safari tab and in the installed app alike, and the `visibilitychange`
retry cannot repair it — that return holds no gesture either. Measured on iOS 18.4+ (2026-12-13): the
clock asked at startup and still slept after the 30 s auto-lock, because it never asked again. Once one
request has been granted this way, WebKit remembers it for the life of the document, so later asks
(the foreground return) need no gesture.

## Decision

Request `navigator.wakeLock.request("screen")` at startup, from every user gesture (`pointerdown`,
`keydown`, `click` on the window, in the capture phase) and again whenever the app becomes visible.
Support iOS 18.4+ as the target. When the API is missing or the request is refused, do nothing on
screen (ADR-0008); do not build a fallback player or a keep-alive hack.

## Consequences

- The clock keeps the screen awake on current iPhones with no extra payload — from the first touch.
- While that gesture is owed, the clock says so in one quiet line at its bottom edge (ADR-0008,
  amended). The line is the only chrome the lock ever adds and it goes with the first granted
  request.
- A launch left untouched still sleeps after auto-lock: the app cannot make a gesture, and iOS will not
  grant the permission without one. Every use of the app begins with a touch, so this is a cold-start
  corner, not the common case.
- A gesture that finds the lock already held costs one state check, not a request.
- A pre-18.4 device degrades honestly instead of unreliably: the screen simply sleeps.
- Wake locks are released when the app backgrounds; the `visibilitychange` handler is therefore part
  of correctness, not an optimisation, and the first granted request is what makes it work later.
