# 0011 — The wings leave by a drag toward the clock, and the pill goes

- **Status:** accepted, amends ADR-0001, ADR-0005 and ADR-0009; amended by ADR-0012 (the release is a
  throw, the edges give, the settle is a spring — its 25% rule and 240 ms slide no longer hold) and
  ADR-0013 (the reading side is a run of screens, so a wing may commit to its neighbour)
- **Date:** 2026-12-12

## Context

ADR-0001 and ADR-0009 put three screens on one horizontal track, the clock in the middle. The wings
were one-way: the clock opened them with a drag, and `← óra` was the only way back. ADR-0005 made that
necessary for the feed — a full-bleed YouTube iframe swallows every touch — and ADR-0009 copied it to
the reading so the two wings would stay symmetric.

The ask was to make the swipe work across all three screens: each wing should leave by a drag toward
the clock, the reverse of the drag that opened it.

Three surfaces make that possible without taking the picture from YouTube:

- The video's top band is the app's own chrome. It is the clock overlay ADR-0005 already lays over the
  feed, with `pointer-events: none`; making it the gesture surface leaves the picture and YouTube's
  controls below untouched.
- The reading body is a native vertical scroller with `touch-action: pan-y`; the horizontal axis is
  free, so a horizontal drag can leave while vertical movement stays the page's.
- The reading strip already owns dim and long press; it gains the same horizontal exit.

Removing `← óra` was a separate call. With a drag back, the pill is no longer the only exit, and the
user chose to remove it now rather than after the iPhone verification, to accept a one-time hint as
the only visible cue, and to accept that a VoiceOver user cannot leave a wing. Those are deliberate
limits, recorded here rather than hidden.

## Decision

- **Every screen accepts a drag toward its neighbour.** Reading → clock is leftward, clock → reading
  rightward, clock → video leftward, video → clock rightward. A wing's drag settles on the clock and
  cannot carry on past it; one gesture moves one screen.
- **The track follows the finger, commits past 25% of the viewport width, and snaps back otherwise**
  with the existing 240 ms slide. The drag is clamped between the current screen and the clock, so a
  drag away from the clock moves nothing.
- **The video's surface is the top band** — the clock overlay's box, full width, inset 20 px from the
  left edge — and it handles horizontal movement only. No dim and no long press there. The picture and
  YouTube's own controls keep every other touch. The clock sits in the band; the one-time hint sits
  under the date.
- **The reading's surface is the whole pane.** The body takes a horizontal drag while its native
  vertical scroll stays native and never dims; the strip keeps its dim and 600 ms long press and also
  takes the horizontal drag. The one-time hint sits under the strip's header.
- **`← óra` is removed now.** A one-time hint on each wing's chrome — `húzd balra az órához` on the
  reading, `húzd jobbra az órához` on the video — stays until the first successful back-swipe from
  either wing, then never returns. One small persisted flag remembers that.
- **There is no accessible exit from the wings.** They are pointer-only; the hint is visual. The
  `Megnyitás a YouTube-on` link remains on the feed but is not a way back to the clock. Closing and
  reopening the app returns to the clock.
- **A committed back-swipe drops the held reading and its scroll**, exactly as the pill did. Offline,
  the video screen behaves the same.

## Consequences

- The video's band takes YouTube's title/share taps inside it. The picture, playback and the controls
  below the band keep working; the band is the app's chrome, not a transparent layer over the picture.
- The drag translates the track, and with it the playing iframe. The stream must survive that on the
  iPhone; it is in `docs/open-questions.md` §5.
- In a Safari tab, a rightward drag that starts in the leftmost 20 px belongs to Safari's own back
  gesture; the band stops short of it. The installed app has no history, so there is nothing to
  navigate away to.
- The hint is the only visible cue once the pill is gone, and after the first back-swipe there is no
  cue at all. A sighted user who does not know the gesture can be stuck on a wing. The fallback is
  close and reopen; the app opens on the clock.
- VoiceOver and Switch Control users cannot leave the wings. This is a deliberate limit of a
  pointer-first screen, not an oversight.
- One more persisted value joins the dim level and the night step: whether the hint has been learned.
  ADR-0001's "remembers only" line is amended by that flag.
- At the 0.92 ceiling the wings have no visible control left; the drag still works blind, and the hint
  dims with the content.

## Rejected

- **A left-edge strip on the video.** Invisible, over the picture, and in a Safari tab it is exactly
  Safari's own back gesture.
- **A transparent gesture layer over the whole iframe.** It would take every touch from YouTube, which
  ADR-0005 rejected.
- **One continuous drag across the clock.** A long drag from the reading could land on the video, but
  the clock is home and overshooting it is too easy; the 25% release rule also stops being meaningful.
- **Keeping the pill until the iPhone check proves the gesture.** The user chose the clean screen now,
  with close-and-reopen as the fallback.
- **A hidden, focusable back button for assistive tech.** The user chose no accessible exit; the
  consequence is recorded above.
- **A permanent grabber, a pill that returns at high dim, or a transient toast.** The chosen hint is
  one line in each wing's own chrome, shown once until the gesture is learned.
- **The strip-only reading surface.** Most back-swipes start on the text, not the header, and would do
  nothing there.
