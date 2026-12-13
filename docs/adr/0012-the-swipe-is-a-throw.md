# 0012 — The swipe is a throw: a projected release, edges that give, and a spring settle

- **Status:** accepted, amends ADR-0011 (its 25% release rule and its 240 ms slide); amended by
  ADR-0013 (a reading screen's drag steps one screen within the run)
- **Date:** 2026-12-13
- **Decided by:** the user, on the report that the swipe "feels a bit unnatural on iOS"

## Context

ADR-0011 put every screen on one track and made the release a distance: `SWIPE_COMMIT_FRACTION` of
0.25, measured against the viewport, with no time in the model at all. Four things stood between that
and the way an iPhone page turns.

- **The release could not be flicked.** A fast 60 px drag was 60 px, so the only way to change screen
  was to carry a finger a quarter of the width and let go. iOS projects the release: it takes the
  finger's speed, carries it half a second along Apple's normal deceleration (0.998 per millisecond,
  `1/(1 - 0.998)` ≈ 499 ms), and asks which page the projected point lands on. That is why a short
  flick turns a page and a slow drag has to travel about halfway — the same rule, in one formula.
- **The axes were decided too early.** `MOVE_THRESHOLD_PX` was 8 CSS px, about 2.7 pt at 3×, with a
  bare `|dx| > |dy|`. An iPhone waits roughly 10 pt and then asks which axis is going; at 8 px a
  finger's tremor could take the press horizontally and swallow the reading pane's vertical scroll.
- **The edges were walls.** `clampTrackDx` stopped the track dead at the clock and at its own ends, so
  a drag that reached them felt like the app had stopped listening. UIScrollView resists instead:
  `c·x·d / (d + c·x)` with `c = 0.55`, so the first pixels move at 55% of the finger.
- **One slide for every release.** `transform 240ms ease` carried a 26% drag across the last 74% of the
  screen in the same 240 ms a 2 px snap-back took, on a curve that is not iOS's.

Checked before deciding, because "native" is a claim: a `UIPageViewController` is a plain 1:1
translation of side-by-side pages — the parallax and the dimming that people remember belong to a
navigation push, not a page turn. Apple's motion grammar is a spring, and Apple's own advice is 100%
damping, no overshoot. The values in this ADR are labelled where the community reconstructed them
rather than Apple: the deceleration constant, the rubber-band constant and the pan slop are measured,
not documented.

## Decision

- **The grammar is paging**, not a push: plain 1:1 translation, no parallax, no transition scrim.
- **The release is a throw.** `commitScreen` projects `dx + velocity · 0.5 s` and commits if that
  lands past the threshold; the threshold is **half a screen from the clock** and **a quarter from a
  wing**, because coming home should be cheaper than leaving it. A wing still cannot commit anywhere
  but the clock, so one gesture moves one screen (ADR-0011).
- **The axis is decided at 16 px of travel, and only when one axis leads the other by 6 px.** A
  diagonal press stays undecided until one of them leads, so a vertical drag never steals the horizontal
  and the reading pane's own scroll is never swallowed. The lock stays sticky for the rest of the press.
- **The edges give.** Inside a screen's span the track follows the finger exactly; past it the same
  rubber band as a native scroller, capped at 28% of the width. The clock stops being a wall and
  becomes a soft edge: a wing's drag can be pulled a little past it and springs back, but never lands
  there.
- **The settle is a spring.** Response 0.42 s, damping 0.9 — about 0.15% of overshoot, invisible but
  alive — sampled into a CSS `linear()` easing of ≈560 ms (`src/lib/spring.ts`). No animation loop, no
  timers; the easing is a pure function of the spec, and `prefers-reduced-motion` still drops it in the
  stylesheet.
- **The thresholds move out of the reducer.** `SWIPE_COMMIT_FRACTION` and the release's `commit` flag
  are gone: `gesture` reports `dx` and the release speed in px/s, `track` owns the per-screen
  threshold. The reducer collects up to 12 samples and measures the speed over the last 100 ms, so an
  old slow stretch cannot water down a final flick and a finger that stopped before lifting reports
  almost nothing.

## Consequences

- **A slow drag is heavier than it was**: half a screen to leave the clock, a quarter to leave a wing,
  where both used to be a quarter. In exchange a flick is cheaper than any drag ever was, and it is
  what the hand will learn to use. If the iPhone says the quarter is still too much, it is one
  constant.
- **The give at the clock shows a slice of the neighbouring screen** — on a continuous track that is
  the only visible form a give can take — capped at 28% and always sprung back without committing.
  ADR-0011's "a wing's drag stops at the clock" is now "a wing's drag cannot land past the clock".
- **A wrong-way drag moves the reading pane's text** with the track, up to 28% of a screen. That is
  what a page made of text does when it is pulled off its own edge, and it is the price of the give.
- **Past the wings there is nothing to reveal**: an overscroll there shows the app's background, as a
  native scroller shows its own.
- **`linear()` needs Safari 17.4+.** The wake lock already asks for iOS 18.4 in an installed app, so
  the floor does not move. A browser without it cannot be given the spring — an unsupported easing
  drops the whole `transition` declaration — so the shell checks with `CSS.supports` and falls back to
  the plain 240 ms slide rather than jumping.
- **Velocity needs time**: `move` takes `now`, and the reducer's state carries the samples. The shell
  passes `performance.now()`.
- **A settling track still cannot be caught mid-flight.** Catching it would need a settling phase in
  the reducer, with the track's live position as an input; the spring is ~560 ms and the change was not
  worth the reducer's honesty. Rejected below.
- **The touch surface is unchanged**: the clock, the pane's strip and body, and the feed's top band
  (ADR-0011). Only what the drag does has changed.

## Rejected

- **Distance-only commit with a lower threshold.** Cheaper, but still cannot be flicked: the hand has
  to drag, and the whole point of a page turn is that a wrist flick is enough.
- **A constant velocity threshold independent of distance.** Circulating in reconstructions of iOS as
  "300 pt/s", uncorroborated anywhere, and inconsistent with the projection model that explains both
  the half-page slow drag and the flick. Not adopted.
- **Catching a settling track, now.** The most native thing left on the table; it reaches into the
  reducer's phases and the track's position, for a window of half a second.
- **A JS spring on `requestAnimationFrame`.** Truer velocity hand-off, and an animation loop living
  beside the long-press timer and the wake lock. A generated easing draws the same spring with one
  string.
- **Ionic's `cubic-bezier(0.32, 0.72, 0, 1)` as "Apple's curve".** It is Ionic's approximation of the
  iOS sheet, authored at 540 ms, and Apple has never published it. It was the first answer here and the
  research corrected it.
- **Scaling the spring's duration by the distance left to travel.** A spring's response sets its
  duration; distance sets its speed. Scaling would make a 2 px snap-back crawl.
- **A parallax or dimming transition.** That is a navigation push. The three screens are pages.

## References

- WWDC18, "Designing Fluid Interfaces" — the projection function and the advice to start at 100%
  damping: <https://developer.apple.com/videos/play/wwdc2018/803/>
- `UIScrollView.isPagingEnabled`, `isDirectionalLockEnabled` — paging stops on multiples of the bounds;
  directional lock is "one general direction", with no published ratio.
- The rubber band, reconstructed: <https://holko.pl/2014/07/06/inertia-bouncing-rubber-banding-uikit-dynamics/>
  and <https://oleb.net/blog/2014/05/scrollview-inertia-bouncing-rubberbanding/>
- `0.998` per millisecond, as declared by a reimplementation rather than by Apple:
  <https://reactnative.dev/docs/scrollview>
- Ionic's iOS transition, the curve's real origin:
  <https://github.com/ionic-team/ionic-framework/blob/main/core/src/utils/transition/ios.transition.ts>
