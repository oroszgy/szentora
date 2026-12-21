# Open questions

Decisions taken **provisionally** during the initial grilling and the reading work. The app is built
against them, but none of these should be treated as settled until it is crossed off here and, where it
matters, gets an ADR. Settled ones move to [Resolved](#resolved) at the bottom. Numbers stay with their
questions, so the list starts at 2 and question 1 sits under Resolved.

## 2. Sound on arrival

Decided: muted autoplay, sound via YouTube's own control. **Question:** is silent-by-default right for
the adoration, given the Mass feed would also open silent?

## 3. Launch state

Decided (ADR-0001, ADR-0010, ADR-0014): the app opens on today's Budapest clock; a foreground return
into a new day lands there too and drops any chosen day or held reading; a same-day return leaves the
reader where they were. A reading run is never the launch state, and a chosen day and a run never
survive a relaunch; the app remembers the dim level, the night step and the one-time hint flag, not
the screen. **Question:** once the run has been left for the clock, should a later same-day return to
the reading remember the screen and scroll, or only the day? Closing the run on every switch is a
gesture against the reader; remembering it is state the app does not keep.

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
- The date tap (ADR-0014): a single tap opens the day sheet without delaying the clock, a double tap
  elsewhere still toggles the night step, a 600 ms still press on the date still opens the settings
  sheet, and the 44 pt hit box around the date feels comfortable at 0.6 and 0.92.
- The day sheet (ADR-0014): the calendar grid's 44 px cells, month arrows, prev/next stepping and
  `ma` link work in standalone mode and above the dim layer; safe-area layout holds; VoiceOver and
  Switch Control can reach the sheet controls (the date tap itself has no visible cue).
- The default night step of 0.6 in a dark room, and the 0.92 ceiling against it.
- The reading at 18 px on a real screen: the Garamond subset, the swap from the serif fallback, the
  ~47-character measure and the paragraph indent.
- The page turn (ADR-0013): a leftward flick from the clock opens the gospel, each further leftward
  flick the next reading, and the last one gives at the olvasmány and springs back; a rightward drag
  steps one reading back and, from the gospel, comes home.
- A screen's strip with the safe-area inset in place: a drag dims, a 600 ms press opens the sheet, and
  neither is stolen by the scroller — on the gospel and on a reading three screens in.
- The reading body's drag: a horizontal drag that starts on the text steps the run, while vertical
  movement still scrolls the page natively — at 0.6 and at 0.92.
- The throw (ADR-0012): a short flick from the clock turns the page, a slow drag under half a screen
  snaps back, a wing needs a quarter, and the threshold does not feel like work in either direction.
- The give (ADR-0012): pulling a wing past the clock, and the track past its own ends, resists and
  springs back; a reading's text moving with a wrong-way drag reads as a page, not as a bug.
- The settle (ADR-0012): the generated `linear()` spring exists in the installed app's Safari, reads as
  a page arriving rather than a slide, and disappears with Reduce Motion on.
- The video's top band as a gesture surface: a leftward drag reaches the app over the iframe, the
  playing stream survives the track translating under the finger, and the band's 20 px left inset
  keeps a Safari tab's own back gesture out of it.
- The one-time hint: it shows on each wing's chrome until the first successful back-swipe, then never
  returns, across a relaunch; on the reading it sits on the gospel screen alone; the strip and the band
  do not jump when it goes.
- The pill's removal: the swipe is the only exit and the hint is its only cue; a relaunch returns to
  the clock, and a VoiceOver user cannot leave a wing or advance within one (accepted, ADR-0011,
  ADR-0013).
- The clock's reading lines as tap targets: a tap opens that reading's screen across however many
  widths lie between, beside the dim drag, and the target is big enough at 0.92.
- The fold fade: it shows where the text continues and goes at the end, including after the font swaps.
- The psalm's superscript tone number (`<sup><small>2</small></sup>`) at 18 px: readable, and not
  opening the line above it.

## 6. Dynamic Type in the reading

Decided: every reading screen sets 18 px / 1.6 at a fixed size, and pinch-zoom is off app-wide
(`user-scalable=no`). **Question:** should the reading follow the iOS text size and the larger
accessibility sizes? At those sizes the measure stops being ~47 characters and the page becomes another
one; the screen's scroll absorbs the length, but the column itself is the open part.

## 7. A reading whose text upstream left empty

Decided: a text with nothing readable in it renders no block, so the screen shows its header and no
sentence; the app does not borrow the clock's failure line for it. **Question:** is a header alone an
answer, or does the screen owe a quiet line of its own — and in whose voice? 2027 carries no such part
(every reading with a `ref` has text), so the case is defensive, not observed.

## 8. The clock's reading list as tap targets

Decided: every line on the clock opens its reading, and the line is the target. **Question:** what
affordance does a line get — nothing today: no underline, no chevron, no pressed state — and how large
is its hit area under the veil, without turning the clock into a list? The same surface also carries the
dim drag and the swipe.

## 9. The clock's type

Decided: only the reading is set in EB Garamond; the clock, the date, the references and a reading
screen's header are the system sans. **Question:** does the clock keep its own voice, or should the app
read as one page?

## Resolved

**Choosing another day — a session-only chosen day in a dark calendar sheet** (2026-12-21, ADR-0014).
Decided from the prototype on branch `prototype/away-day` (variant B · Naptárlap, revised to keep the
clock simple): a single tap on the clock's date opens a dark app-owned calendar sheet with month
arrows, 44 px day cells, previous/next stepping and a `ma` link; the clock shows the chosen day's whole
day — date, penance, references and reading run — with no extra controls or markers, while the live
time and adoration feed are unaffected. A chosen day survives midnight while the app is open and gives
way to today on a relaunch or a new-day foreground return. The date line is formatted from the day key
(clock stale tail retired); reading screens carry a year-bearing date tail for any non-today day;
`stale` narrows to today's own day painted past midnight or a failed fetch, never a chosen day.
Fetching is on demand for chosen days with only today stored, bounded to upstream's 2025-01-01 through
2027-12-31 range, with day-neutral unavailable copy. Resolves the launch-state half of question 3; the
rest of its memory question stays open.

**Midnight and missing data — a stale day is named by its own date** (2026-12-11, ADR-0010; amended
2026-12-21 by ADR-0014). A screen's day was stale when its key was not the current Europe/Budapest
date; the clock's date line and the reading pane's header then carried that day's own short date
(`· febr. 27.`), derived from the key and never from a failed fetch, so the marker appeared within one
tick of midnight and went when the day landed. `tegnap` was rejected — false after a second failed
midnight, and permanent after 2027-12-31 — and so was a sentence about being offline, which is a claim
about the network rather than about the text. The pane holds the day it was opened on; a foreground
return into a new day settles on the clock; a return inside the same day leaves the pane where it was.
The refetch and retry policy itself was unchanged (ADR-0002) until ADR-0014 extended it for chosen
days. ADR-0014 now formats the clock's date line from the day key and retires its tail, gives the
reading's date tail a year for any non-today day, and excludes a deliberately chosen day from
staleness.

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
