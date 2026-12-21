# 0013 — The reading pane becomes a run of screens, the gospel first

- **Status:** accepted, amends ADR-0001 (the row's order), ADR-0009 (one pane becomes one screen per
  reading), ADR-0010 (the pane holds the whole run), ADR-0011 (a wing may now commit to a neighbour
  inside the wing) and ADR-0012 (its "a wing can only ever commit to the clock"); amended by ADR-0014
  (a chosen day's run is held like any day's; a new-day foreground return lands on today's clock and
  drops the chosen day and run)
- **Date:** 2026-12-13
- **Decided by:** the user, on "can we make more screens for readings … and reverse the readings list,
  so it starts with the gospel"

## Context

ADR-0009 built the reading pane as one screen holding one reading's text, opened from a tap on a
reference or from the clock's own drag, which always opened the day's first reading. The ask is one
screen per reading, advanced by a swipe, and the day's list reversed so the gospel comes first.

**The measured facts have not changed.** ADR-0010's numbers still hold: 343 of 343 consecutive days
differ, the same citation survives into the next day in 0.0–3.6% of cases. A day's readings are
therefore one value for one day, and a run of screens is the same value cut into pages. A typical day
carries three to five readings; Christmas and Easter carry more, because a celebration may hold two
gospels or two first readings.

**The direction was the real decision.** The track's geometry (ADR-0009, ADR-0012) puts the reading on
the clock's left and the feed on its right, and the track follows the finger: a rightward drag reveals
the reading, a leftward drag the feed. "Swipe left for the first reading, then left again for the next"
cannot be laid on top of that, because a leftward drag from the clock is already the feed. Two layouts
are coherent:

- **Keep the sides**, and let the readings extend the panes' left: forward is a **rightward** drag, back
  a leftward one. Nothing outside the reading changes.
- **Take the row's other side**: the reading run to the clock's right, the feed to its left. Forward is
  a **leftward** drag, back a rightward one — a page turn, in the direction every reader turns a page.

The second was chosen. The first leaves the hand turning backward to go forward, and the pair of
directions is the one thing about a pager a reader never has to think about. The cost is that the
feed's own swipe flips sides, and the two one-time hints swap their words.

**What the reversal is.** `readings` was in the liturgy's order — olvasmány/szentlecke, zsoltár,
alleluja, evangélium — which is also upstream's. Reversed, it is evangélium, alleluja, zsoltár,
szentlecke, olvasmány: the gospel nearest the clock, walking backwards through the Mass as the reader
walks away from it. A day whose two readings share the olvasmány/szentlecke rank reverses with the
rest rather than keeping the pair in upstream order; a literal reversal is what was asked for and what
a reader walking back through the Mass expects.

## Decision

- **The row is `adoration | clock | reading 1 | reading 2 | …`**, the gospel at reading 1. The clock
  stays the second section of the markup, so the track's base offset is still one viewport width and
  the clock is still the entry point and the resting place (ADR-0001). Every stop moves forward with a
  leftward drag and back with a rightward one: the clock's leftward drag opens the gospel and its
  rightward drag the feed, a reading's leftward drag the next reading and its rightward drag the
  previous one, the feed's leftward drag the clock.
- **One gesture moves one screen** (ADR-0011). Within the run a drag spans the current screen and its
  two neighbours; at the run's ends and at the clock it gives by ADR-0012's rubber band and springs
  back. A reading can therefore never be dragged past the clock into the feed, and the feed's drag
  stops at the clock.
- **ADR-0012's thresholds are kept as they were**: half a screen to leave the clock, a quarter to
  leave a wing. Paging inside the run deliberately costs a quarter in both directions — leaving home is
  the only expensive move, and a page turn is not a departure.
- **A tap on a reference line jumps straight to that reading's screen**, across however many widths
  the row puts in between, on the same spring. A drag never jumps; a tap is not a drag.
- **The order is the day's.** `normalizeDay` reverses the liturgy's order once, so the clock's lines
  and the run read the same array and neither can disagree with the other. Nothing reverses at paint
  time.
- **The stored day carries a shape version (2).** A day written before this change is in an order the
  app no longer means, so it fails validation and is fetched once — ADR-0008's precedent. An upgrade
  that happens offline shows an empty readings region until the app is next online.
- **The run is the unit, not the reading.** It holds `{ dayKey, readings, index }`, captured from the
  day the clock was painting when it opened. A step changes the index and nothing else, so a midnight
  or a failed refetch never re-keys the text, re-renders a screen or resets a scroll (ADR-0010). A
  foreground return into a new day lands on today's clock and drops the chosen day and the held run
  (ADR-0010, ADR-0014); a return inside the day leaves the run where it was, including a chosen day's
  run. Reaching the clock drops the run and its scroll, as the single pane's did (ADR-0011).
- **Each screen is its own strip and its own native scroller.** The strip keeps ADR-0009's grammar
  unchanged — the 60%-of-viewport dim drag, the 0.92 clamp, the 600 ms press that opens the sheet —
  and the body keeps `touch-action: pan-y`, so vertical movement stays the page's and the horizontal
  axis steps the run. One level covers every screen; no per-screen brightness.
- **The reading's one-time hint is on the gospel screen only**, still `húzd jobbra az órához`, because
  only there is the clock one gesture away. The feed's hint flips to `húzd balra az órához`, matching
  its new side. One persisted flag still clears both.
- **The screens are generated from a template at paint time**, one `<section>` per reading, labelled
  with its kind. index.html no longer holds the pane; it holds the template.

## Consequences

- **Coming home from a deep reading takes as many drags as it took leftward ones.** From the olvasmány
  that is three or four; a tap on the clock is the shortcut, and the clock is where the run ends. This
  is the price of "one gesture, one screen" and of a hint that is literally true rather than merely
  directional.
- **The two wings swap swipe directions.** Muscle memory from v1 pays once: the feed moves from
  leftward to rightward, the reading from rightward to leftward. The hints teach the half that remains
  unlearned.
- **The feed's hint string changes**, and the band's 20 px left inset no longer shields an exit drag:
  Safari's own back gesture is a rightward drag from the left edge, and the feed's exit is now
  leftward, away from it. The inset stays for the other half — a rightward drag on the band (the
  forward direction, where the feed has nowhere to go) must not be swallowed by the app.
- **A wrong-way drag on a reading shows up to 28% of its neighbour** — the give ADR-0012 accepted,
  now with several neighbours to choose from. At the run's ends it shows the app's background.
- **A 3-screen jump by tap crosses the row in one spring.** The spring is ADR-0012's, unscaled by
  distance; the intermediate screens are passed, not read.
- **VoiceOver and Switch Control still cannot leave a wing** — and cannot advance within one. ADR-0011
  accepted the first; the second is the same screen, so it is recorded rather than fixed.
- **Storage costs one refetch after the upgrade.** The reading run is built from the day, so an empty
  region means no day: the app opens with nothing under the clock until the fetch lands or the next
  online launch happens.
- **The clock's list and the run can no longer disagree.** They are the same array in the same order;
  the lines read gospel-first, and the first line is the screen a drag opens.

## Rejected

- **Keeping today's sides and making forward a rightward drag.** The cheapest change, and it makes
  "next" feel like "previous" in every hand that has paged a page.
- **A drag that follows the finger across the whole run and lands by the throw** — native paging, and
  one drag home from the olvasmány. It breaks ADR-0011's one-screen rule, makes the throw's threshold
  meaningless inside a run, and lets a single gesture cross text the reader never saw.
- **Any reading's back-swipe going straight to the clock.** One gesture home and a hint true
  everywhere, but stepping back to reread the psalm becomes impossible without going through the
  clock.
- **Wrapping the run around.** A page turn from the last page to the first is a lie about how much
  there is to read.
- **A position marker (`2/4`) or the next reference at the fold.** ADR-0009's screen is the text and
  nothing else; the clock's list is the index, one gesture away.
- **Reversing at paint time instead of in the normalised day.** Two orders in one app, and every
  painter that forgets is a screen that reads backwards.
- **A loader that reverses an old stored day.** It keeps an offline upgrade whole, but the case where
  two readings share the olvasmány/szentlecke rank cannot be told apart from a day already in the new
  order, and one refetch is cheaper than a heuristic that is sometimes wrong.
- **One long screen per reading with an all-readings scroller.** The ask was pages, and a psalm, an
  alleluja and a gospel in one column make the header a lie about what the reader is looking at.
- **A parallax or a dimming transition between reading screens.** A page turn is not a navigation push
  (ADR-0012).
