# 0009 — The reading pane is the text, one drag left of the clock

- **Status:** accepted, amended by ADR-0011 (the wings leave by a drag; the pill is gone) and ADR-0013
  (one screen per reading, the gospel first)
- **Date:** 2026-12-11

## Context

The clock showed a handful of short references (ADR-0008). The next ask is the text behind them,
which turns the app into a reader for as long as a page takes — and a page needs its own screen, a
type, a text source and, because the text is HTML inside a JSON string, a way to render it safely.

**The geometry.** Three placements were weighed against the existing track: a sheet over the clock, a
screen that replaces the clock, or a third pane beside it. The vertical axis already means brightness
(ADR-0003) and the feed already owns one wing (ADR-0005), so the only free direction was the other side
of the clock.

**How long a reading is, measured.** Over 2027's 344 day files, at 18 px / 1.6 in a 390 pt column
(~22 lines above the fold): the median reading is **0.80 of a screen**, 30% pass one screen, 6.4% pass
1.5, and the longest part of the year is an olvasmány at **3.17 screens** (Tób 6,10-11;7,1.9-17;8,4-9a).
78% of days hold at least one reading that scrolls. A gospel running to several screens is the tail,
not the shape, so the type must not be bent to fit the worst case.

**The text is already here.** The day file the clock fetched carries each part's `text`; no second
fetch, no corpus, and a reading works offline exactly as the references do. Upstream's `text` is HTML
in a JSON string — over 2027 the only inline tags it uses are `<br>`, `<b>`, `<u>`, `<i>`, `<sup>` and
`<small>`, plus two malformed `<quote>` elements and one `<li>` — so "render it" means "decide what
survives".

**The type, measured.** The Batyu's page sets 18 px / 1.6 in a 358 px column, 45–54 characters a line,
paragraphs indent-only (27 px, no space), and EB Garamond is its face. Upstream ships 266 KB of woff2 on
a first visit because it carries four weights and full latin/latin-ext; the Hungarian subset — every
code point of a 1,095-file corpus plus printable ASCII — costs **16.5 KB roman 400 + 16.5 KB italic
400**. EB Garamond is OFL-1.1 and not an iOS system font, so a system serif alone would be a visibly
different publication.

## Decision

- **Three full-viewport sections in one track, markup order `reading | clock | adoration`.** The clock
  is the entry point and the middle, so the track's base offset is one viewport width and both wings sit
  offscreen, clipped by the app. One drag rightwards past **25%** of the width opens the pane at the
  day's first reading; a tap on a reading line opens that line with the same slide. The feed keeps its
  leftward drag (ADR-0005).
- **`← óra` is the only exit from either wing.** The pill is fixed, bottom left, above the veil — the
  feed's control exactly. Neither wing leaves by a drag. The feed cannot: its iframe owns every touch
  (ADR-0005). The reading could, but a drag back that exists on one wing and not the other teaches an
  asymmetry, and at 0.92 the pill is the only thing left visible on the pane anyway.
- **The strip is the pane's gesture surface.** The pane is a grid: the fixed strip — the safe-area
  inset plus the one-line header — over a native scroller. The strip keeps ADR-0003's grammar
  unchanged: the same 60%-of-viewport drag, the same 0–0.92 clamp, the same 8 px press/drag threshold
  and the same 600 ms still press that opens the night-step sheet. One sheet, two doors. The double tap
  stays the clock's: the pane's light is the strip drag. A drag that begins on the strip dims rather
  than scrolls — a strip above the text is where a scroll is least likely to begin, and dragging back
  undoes it.
- **The body scrolls natively** (`overflow-y: auto`, `touch-action: pan-y`). Vertical movement there is
  the page's; momentum, rubber-banding and the iOS scroll indicator are the platform's. A native scroll
  that wins the axis cancels the app's press, and the track settles where it was committed.
- **The text comes from the day the clock already holds.** `Reading` becomes
  `{ kind, ref, texts }`: `texts` holds every matching part's upstream `text` in `parts[]` order, so the
  Christmas Vigil's two gospels (2,150 and 1,186 characters) both render under the one header,
  separated by a paragraph gap; an identical repeat is kept once. `title`, `teaser`, `ending`,
  `response`, `responseRef`, `tone` and `verses` are not read: the screen is the text and nothing else,
  and the psalm's flattened `text` already carries the response and the cantor labels. The day is
  stored with its texts (ADR-0010), so an offline relaunch opens a reading the way it paints references.
- **A whitelist sanitizer decides what survives.** `b`, `i`, `u`, `small`, `sup` and `br` survive with
  every attribute dropped; any other tag is dropped and the text it wrapped kept; entities are decoded
  after tokenising, so a `&lt;` can never become markup; `<br>` splits blocks and empty blocks are
  dropped. The output is a tree of text, break and emphasis nodes that the shell builds with
  `createElement` / `createTextNode`. **Nothing upstream reaches `innerHTML`**, and no sanitizer library
  is added for six tags.
- **The page is 18 px / 1.6 in a 1.5 rem column** — 342 px, ~47 characters at 390 pt, the narrow end of
  the measured 45–54 band. Prose is indent-only: the first paragraph flush, later ones
  `text-indent: 1.5em` (27 px), no space between. A psalm is set flat as printed, one line per `<br>`,
  cantor labels and the bold response kept, the tone number left where upstream put it (`<sup><small>`
  where it is markup, plain text where it is not) rather than lifted out and restyled. Two texts under
  one header part by 1.6 em. A reading whose texts carry nothing readable shows the header and no
  sentence — the pane never invents one. The fold fades while the text continues and goes within 4 px
  of the end.
- **The face is EB Garamond, self-hosted as the measured Hungarian subset** — 400 roman and 400 italic,
  16.5 KB each in two requests, `font-display: swap`, the existing `woff2` precache glob. A
  metric-matched local serif (`size-adjust: 89%`; Georgia runs 12.4% wider) holds the page until it
  swaps. OFL-1.1 ships in `public/fonts/OFL.txt` and is precached.
- **No credit line in the pane.** ADR-0008 moved the credit into the night-step sheet, and the pane's
  strip press opens it — one press from the reading.

## Consequences

- The track's horizontal axis has three positions: reading, clock, feed. The app still opens on the
  clock and returns to it (ADR-0001) — the pane is one gesture away, never the entry point.
- A reading is rendered from the day it was opened on, as a value: a Budapest date change or a failed
  refetch leaves the text, its header and its scroll alone (ADR-0010).
- 30% of readings scroll and 78% of days include one that does; the 3.17-screen olvasmány is read at
  18 px like the alleluja, and nothing shrinks to fit.
- "Only the text" costs the source line, the teaser and the closing acclamation. The citation stays in
  the header — the same line the clock showed — so nothing a reader came from is lost.
- At the 0.92 ceiling the 18 px ink sits at about 1.1:1 and is unreadable; the strip still takes the
  drag because the veil never receives touches, and the `← óra` pill above the veil is the only visible
  control. That is the reader's own setting, not a bug to fix.
- The pane's controls are app chrome, fixed siblings of the veil: inside the transformed track they were
  swallowed by the veil in the prototype. Any later control on the pane must be rendered where the back
  pill is.
- A drag opens the day's first reading, not the last one read. Whether the pane remembers a reading or a
  scroll position is open in `docs/open-questions.md`, as are Dynamic Type, the wording of a text
  upstream left empty, and what the clock's lines look like as tap targets.
- One level covers three panes: the level set on the clock is the level the reading opens at. There is
  no per-screen level and no readable ceiling.

## Rejected

- **A sheet that slides up over the clock.** The vertical axis is brightness (ADR-0003); a sheet would
  either steal it or fight the drag, and the night-step sheet already owns the only vertical surface
  the app adds.
- **A reading screen that replaces the clock**, with a header and a back chevron. It spends chrome on
  every reading and takes the clock out of the middle; the track already means "which job", and the
  reading is a job.
- **A second fetch per reading, or a bundled corpus.** The day file carries the text; a corpus is
  megabytes, drifts, and loses the offline behaviour the stored day gives.
- **`innerHTML` with a general sanitizer.** A dependency and a markup sink for six tags. The whitelist
  is a short parser with tests, and upstream then never touches a markup entry point.
- **The source line, the teaser, the closing acclamation, or rebuilding the psalm** from
  `response` / `verses` / `tone`. The flattened text is already the printed page, labels included; the
  other fields are book furniture, not the reading.
- **Auto-fit type.** A readable floor still leaves 14% of readings scrolling, so the pane's vertical
  axis would mean two different things on different days; with no floor the longest part would set at
  5.7 px.
- **Variant B's rubric header and stanza rhythm.** The page, not the rubric, is what the reader came
  for; the measured labels are enough to mark the refrains.
- **A system serif only.** iOS has no Garamond, so the page would be a different publication — not the
  Batyu's typography, which is what was asked for.

It amends ADR-0001's screen model, ADR-0002's references-only v1, ADR-0003's one drag surface and
ADR-0005's one-way-out reasoning. It opens the door ADR-0002 kept shut for v1: the full text ships,
read from the per-day JSON at runtime.
