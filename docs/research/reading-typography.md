# The Batyu's reading typography, measured

Research for wayfinder ticket [#12](https://github.com/oroszgy/szentora/issues/12). No decision is
taken here; the numbers are, so a reading pane can be specified against them.

## Sources and method

| What                      | Where                                                                                                                                                                                  | Size             |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Live stylesheet           | `https://szentjozsefhackathon.github.io/napi-lelki-batyu/_astro/Konyv.DNG4jGuH.css`                                                                                                    | 3,317 B          |
| Sample readings page      | `.../2026-12-11/olvasmanyok/adventi-ido-2-het-pentek/`                                                                                                                                 | 2,251 B          |
| Source CSS and components | `szentjozsefhackathon/napi-lelki-batyu` @ `b4590de` (2026-12-10), `web/src/styles/konyv.css`, `web/src/components/Tetel.astro`, `web/src/layouts/Konyv.astro`, `web/src/lib/szoveg.ts` | 608 lines of CSS |
| Day file, same date       | `.../2026-12-11.json`                                                                                                                                                                  | 19,865 B         |

Computed values were read from the live page in headless Chrome (revision bundled with the local
Playwright cache) at **390 × 844, DPR 3, mobile emulation**; the desktop comparison is 1280 × 900.
Nothing below is inferred from the CSS alone where a measurement was possible. Font byte counts are
HTTP `content-length` from the live host; the subset sizes are `pyftsubset` (fontTools 4.65) runs
against the Google Fonts variable masters, with `--flavor=woff2` and the glyph set described in
[§7](#7-eb-garamond-licence-subset-size-and-whether-it-ships).

## 1. The type scale at 390 pt

The root font-size is never set, so **every `rem` token resolves against 16 px**, while the body is
bumped to 18 px below 600 px wide (`@media (width<=600px) { :root { --betumeret-alap: 1.125rem } }`).
The "scale" is therefore a mix of two bases, and the heading does not scale with the text: on the
phone the h1/body ratio is 1.69, on the desktop 1.52.

| Element                          | Rule                                                | Computed at 390                                       | Base       |
| -------------------------------- | --------------------------------------------------- | ----------------------------------------------------- | ---------- |
| Running head `.elofej`           | `0.85rem`, 600, uppercase, `letter-spacing .08em`   | 13.6 px / 21.76 px, tracking 1.088 px                 | 16 px root |
| Day title `.nap-cime`            | `1.9rem`, 600, centred                              | 30.4 px / 48.64 px                                    | 16 px root |
| Reading head `.tetel-cim`        | `1em`, 600, uppercase, `letter-spacing .04em`       | **18 px / 28.8 px**, tracking 0.72 px                 | body       |
| Reference `.tetel-hely`          | `1em`, 600, `white-space: nowrap`                   | 18 px, right-aligned, 83.17 px wide for `Iz 48,17-19` | body       |
| Source line `.tetel-forras`      | `1em`, 400, pale ink                                | 18 px, margin-bottom 13.5 px                          | body       |
| Teaser `.tetel-teaser`           | `1em`, `<em>` italic, parens added by the component | 18 px, italic, **ink** (not pale)                     | body       |
| Reading body `.tetel-bekezdes`   | `1em`, `margin: 0`                                  | 18 px / 28.8 px                                       | body       |
| Closing formula `.tetel-zaradek` | `1em`, **400** (deliberately not bold)              | 18 px, margin-top 13.5 px                             | body       |
| Psalm response `.zsoltar-valasz` | `1em`, `<strong>` 700, `<small>` ref                | 18 px, bold 700; ref **15 px**                        | body       |
| Psalm verse `.zsoltar-vers`      | `1em`                                               | 18 px, margin-bottom 4.5 px                           | body       |
| Tone note `.tetel-tonus`         | `1em` wrapper, `<small>` inside                     | 15 px / 24 px, pale                                   | body       |
| Footer nav `.navigacio`          | `0.95rem`                                           | 15.2 px                                               | 16 px root |

The heading is **the same size as the reading** (18 px), set apart by uppercase, 600 weight and
rubric red — the missal convention the source comments name (`konyv.css`, lines 3–10). Any dark pane
that enlarges headings breaks that convention.

## 2. Measure and leading

Leading is one number everywhere: `line-height: 1.6` → **28.8 px at 18 px**, 32 px at the desktop
20 px. Paragraphs are separated by first-line indent, not space: `.tetel-torzs p.tetel-bekezdes
{margin: 0}`, subsequent paragraphs `text-indent: 1.5em` = **27 px**.

The measure token is `--mertek: 42em` — 756 px at 18 px, 840 px at 20 px. At 390 px wide it never
bites: `.tetel` is 390 px wide with `padding: 0 1rem`, so the text column is **358 px = 19.89 em**.
Measured line lengths in the sample reading (8 lines, 393 characters):

| Line       | 1   | 2   | 3   | 4   | 5   | 6   | 7   | 8   |
| ---------- | --- | --- | --- | --- | --- | --- | --- | --- |
| Characters | 50  | 52  | 54  | 48  | 47  | 50  | 45  | 47  |

Mean **49.1 characters per line**; the psalm's verse lines run 43. At 1280 px the same paragraph is
**808 px = 40.4 em** and the four lines carry 112, 106, 103 and 72 characters — **103–112 per line**.
So the source comment "kb. 66–75 karakter" beside `--mertek` does not describe what ships: EB Garamond
is narrow (about 0.41 em per character), and 42 em buys ~100 characters, not 70. The 42 em cap only
starts binding above roughly a 790 px viewport.

Consequence for a 390 pt pane: 45–54 characters is what the face gives at 18 px, and shrinking the
type to reach Bringhurst's 66 is not an option (65 characters at 358 px needs ≈ 13.6 px). **Treat
~50 characters as the honest phone measure**, which is exactly what the Batyu accepts.

## 3. Margins and the vertical rhythm

| Space                               | Token                                      | At 390          |
| ----------------------------------- | ------------------------------------------ | --------------- |
| Text column inset                   | `.tetel { padding: 0 1rem }`               | 16 px each side |
| Between two readings                | `.tetel { margin-bottom: 2rem }`           | **32 px**       |
| Header row → body                   | `.tetel-torzs { margin-top: .5em }`        | 8 px            |
| Source line / teaser → text         | `margin-bottom: .75em`                     | 13.5 px         |
| Closing formula                     | `margin-top: .75em`                        | 13.5 px         |
| Psalm group → group                 | `.zsoltar-versszak { margin-bottom: 1em }` | **18 px**       |
| Psalm verse → its response          | `.zsoltar-vers { margin-bottom: .25em }`   | **4.5 px**      |
| Psalm "Válasz" block → first stanza | group margin                               | 18 px           |

Measured item heights on the sample day (one screen = 844 px):

| Item                | Height        | Screens  |
| ------------------- | ------------- | -------- |
| Reading (olvasmány) | 409.36 px     | 0.48     |
| Psalm (zsoltár)     | **782.83 px** | **0.93** |
| Alleluia            | 94.39 px      | 0.11     |
| Gospel              | 466.95 px     | 0.55     |
| Whole page          | 2,015.83 px   | 2.39     |

One psalm stanza costs roughly a third of a screen; the psalm is a screen in itself.

## 4. The psalm's structural rhythm

Markup, from `Tetel.astro#zsoltarHtml()` and confirmed in the served HTML:

```
.zsoltar-versszak (response block)
  p.zsoltar-valasz      "Válasz: " + <strong>response</strong> + " " + <small>(Vö. Jn 8,12)</small>
.zsoltar-versszak (per stanza)
  p.zsoltar-vers        "Előénekes: " / "E: " + verse text
  p.zsoltar-valasz-ismetles  "Hívek: " / "H: " + <strong>same response</strong>
p.zsoltar-valasz… or p.tetel-tonus  "5. tónus"
```

Facts that matter for a redesign:

- The response is printed **before the first stanza and repeated after every stanza** — four times in
  the sample's three-stanza psalm. It is bold 700; the label in front of it is plain.
- The first stanza spells the labels out (`Előénekes:`, `Hívek:`), later stanzas abbreviate (`E:`,
  `H:`). The preview mode on the daily page drops all labels and prints the bare bold response.
- Each stanza is one `<p>` with the two halves of the verse separated by `<br>`; the mediant is a
  literal `*`, the flex a literal `†`, both in the text, not generated content.
- The tone note is last, 15 px pale, e.g. `5. tónus`. Its `margin-top: .5em` never applies: the
  earlier `.tetel-torzs p { margin: 0 0 .75em }` is more specific, so the note sits 18 px under the
  last response line (the group's bottom margin) and carries 13.5 px under itself.
- Measured at 390: response block 57.59 px (2 lines), each stanza group 215.08 / 186.28 / 186.28 px,
  gaps exactly 18 px.

## 5. `<u>` stress marks and `<small>` references at phone width

Neither element has a rule anywhere in `konyv.css` or `print.css`. Everything is the user agent's
default, measured at 390 px:

- **`<u>`** — `text-decoration-line: underline`, `solid`, `text-decoration-color: currentColor`
  (so rubric-free, ink `rgb(28,26,23)`, and bold where it sits inside the response). Thickness and
  offset are `auto`: rendered at DPR 3 the rule is **3 device px = 1 CSS px thick**, starting ~1.3 px
  below the lowest ink of the glyph (measured rows 69–71 under ink ending at row 65 in the crop).
  The element wraps one **stressed syllable**, not a word — `U` in "Uram" (13.2 px), `ná` in
  "tanácsát" (16.7 px) — so it changes no line breaks and adds no legibility problem, even at 390 px.
- **`<small>`** — `font-size: smaller` → **15 px**, line-height 24 px, colour inherited: ink for the
  scripture reference after a response, pale `#5a564e` for the tone note. At 390 px the sample's
  `(Vö. Jn 8,12)` is 72.61 px wide and lands on the **second line of the response, right after
  "világossága."** (x 106.7 → 179.3 of a 374 px column). It costs no extra line here, but it leaves
  only ~195 px of slack: a longer reference (e.g. `(Vö. Zsolt 26,1a. 2a. vers)`) would wrap to a third
  line. Nothing shrinks or hides the reference at phone width.

## 6. Colour: what is load-bearing, and the dark mapping

Token usage in `konyv.css` (occurrences of `var(...)`):

| Token                          | Value                 | Uses  | Load-bearing?                                                                                                                                                                 |
| ------------------------------ | --------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--rubrika`                    | `#a3281e`             | 10    | **Yes** — the only structural colour: every heading (`.tetel-cim`, `.nap-cime`, `.elofej`), the "vagy" choice marker, optional/alternative labels, `.bunbanat`-adjacent marks |
| `--tinta-halvany`              | `#5a564e`             | 8     | **Yes, as a level** — "this is not read aloud / secondary": source line, tone note, propria note, alleluia alternative, help text                                             |
| `--tinta`                      | `#1c1a17`             | 2     | **Yes** — the reading itself, and `.liturgikus-jelzes`                                                                                                                        |
| `--szegely`                    | `#ddd5c0`             | 4     | No — hairlines (header rule, nav underline, variant divider), 1.43:1 on paper                                                                                                 |
| `--papir` / `--papir-sotetebb` | `#fdfcfa` / `#f6f3ec` | 2 / 1 | Ground; the darker paper is only the directory card, not readings                                                                                                             |
| `--rubrika-halvany`            | `#c77a73`             | **0** | **No — declared, never used**                                                                                                                                                 |
| `--ter-xl`                     | `3rem`                | **0** | No — declared, never used                                                                                                                                                     |

Contrast measured with WCAG 2.x relative luminance:

| Pair                                         | Ratio                |
| -------------------------------------------- | -------------------- |
| Upstream ink `#1c1a17` on paper `#fdfcfa`    | 16.93 : 1            |
| Upstream pale ink `#5a564e` on paper         | 7.12 : 1             |
| Upstream rubric `#a3281e` on paper           | 7.11 : 1             |
| Upstream border `#ddd5c0` on paper           | 1.43 : 1             |
| **Rubric `#a3281e` on our ground `#08080a`** | **2.74 : 1 — fails** |
| Our ink `#f2ece1` on `#08080a`               | 17.02 : 1            |
| Our muted `#8f887c` on `#08080a`             | 5.70 : 1             |
| Our gold `#c9a227` on `#08080a`              | 8.27 : 1             |

The rubric red cannot cross over as-is: it is the one upstream colour whose _hue_ is load-bearing and
whose _value_ is not. Lightened along the same hue (4.5° → 5.7°) it keeps the identity and passes:

| Candidate     | Ratio on `#08080a` | Note                                                    |
| ------------- | ------------------ | ------------------------------------------------------- |
| `#c9463a`     | 4.21 : 1           | AA for 18 px/600 (large-ish) text only                  |
| **`#d4574a`** | **5.01 : 1**       | passes AA for normal text; closest in feel to `#a3281e` |
| `#e07a6c`     | 6.83 : 1           | near AAA, visibly pinker                                |

Recommended mapping (gold stays the app's primary accent; rubric red is a **second** voice, used only
where upstream uses it — headings and choice markers — never for body text):

| Upstream              | Role                             | Dark token                                                           | Ratio                         |
| --------------------- | -------------------------------- | -------------------------------------------------------------------- | ----------------------------- |
| `#1c1a17` ink         | reading body                     | `--ink #f2ece1` (existing)                                           | 17.02 : 1 (vs 16.93 upstream) |
| `#5a564e` pale ink    | secondary / not read aloud       | `--muted #8f887c` (existing, 5.70) or `#9a938a` (6.59) to match 7.12 | —                             |
| `#a3281e` rubric      | headings, "vagy", optional marks | `#d4574a` (or `#e07a6c` at 6.83)                                     | 5.01 : 1                      |
| `#ddd5c0` border      | hairline only                    | `#2a2723`                                                            | 1.35 : 1 (vs 1.43 upstream)   |
| `#fdfcfa` paper       | ground                           | `--bg #08080a` (existing)                                            | —                             |
| `#c77a73`, `--ter-xl` | unused                           | do not port                                                          | —                             |

Two things to keep from upstream rather than re-invent: the **same-size heading** (rubric red plus
uppercase is what makes it a heading) and the **secondary level** (pale ink is a semantic level, not
decoration — it marks the text that is not read aloud). The gold `#c9a227` is 8.27 : 1 and warmer; a
rubric red beside it must be lighter than `#a3281e` or it reads as a printing error rather than a
second colour.

Also inherited from `body`: `font-variant-numeric: oldstyle-nums`. In EB Garamond that gives
descending 3, 4, 5, 7, 9 in references (`Zsolt 1,1-2.3.4`, `5. tónus`). It is a book cue, and it makes
numbers slower to scan; keep it off any surface where a number is data (the clock), on where it is
bibliography.

## 7. EB Garamond: licence, subset size, and whether it ships

**Licence.** EB Garamond is SIL Open Font License 1.1, "Copyright 2017 The EB Garamond Project Authors"
(`google/fonts/ofl/ebgaramond/OFL.txt`); the npm package `@fontsource/eb-garamond@5.3.1` that the
Batyu builds from declares `"license": "OFL-1.1"`. Subsetting and self-hosting are permitted; the
licence text must travel with the font (ship `OFL.txt` beside the woff2 and keep the credit the app
already gives upstream). No attribution is required in the UI, but the OFL notice must be included.

**What upstream pays.** The stylesheet declares eight `@font-face` blocks (400, 400 italic, 600 and
700, each in `latin` and `latin-ext`); this page fetched **7 woff2 files, 266,412 B**, on first load
(Hungarian `ő`/`ű` live in `latin-ext`, so both subsets are fetched, and no 700 `latin-ext` text
appeared):

| File                               | Bytes  |
| ---------------------------------- | ------ |
| `eb-garamond-latin-400-normal`     | 23,820 |
| `eb-garamond-latin-400-italic`     | 25,388 |
| `eb-garamond-latin-600-normal`     | 25,348 |
| `eb-garamond-latin-700-normal`     | 25,292 |
| `eb-garamond-latin-ext-400-normal` | 56,964 |
| `eb-garamond-latin-ext-400-italic` | 45,468 |
| `eb-garamond-latin-ext-600-normal` | 64,132 |

That is 97.8 % of the page's total first visit (HTML 2,251 B + CSS 3,317 B + fonts 266,412 B =
272,434 B). The `latin-ext` files are the expensive half because they carry every Latin Extended
glyph, not just the five Hungarian ones.

**What a Hungarian subset costs.** Glyph set taken from the corpus: the 1,095 day files
(`napi_batyuk/*.json`) use **121 distinct characters, 36 of them outside ASCII** — `á é í ó ö ő ú ü
ű`, `„ ” » «`, `– —`, `* †`, plus stray `ę`, `℟`, `℣`. Unioned with printable ASCII and no-break
space: **134 code points**. Subset with `kern, liga, onum, tnum, calt` retained, woff2:

| File                          | Bytes      |
| ----------------------------- | ---------- |
| Roman 400                     | **15,340** |
| Italic 400                    | **15,680** |
| Roman 600                     | 16,304     |
| Roman 700                     | 16,224     |
| Variable roman (wght 400–800) | 29,440     |
| Variable italic               | 30,128     |
| Roman 400, ASCII-only control | 13,652     |

The five Hungarian accented letters cost **1,688 B** over an ASCII-only subset — the 56 KB
`latin-ext` file is a fontsource packaging choice, not a Hungarian requirement.

**Recommended package.** Two static files, 400 and 400 italic: **31,020 B, 2 requests**, 11.6 % of
upstream's font bytes. Add 700 (+16,224 B) only if the psalm response is to be real bold rather than
browser-synthesised; 600 can be folded into 700 (headings at 700 read fine at 18 px uppercase with
tracking). The variable pair (59,568 B) buys nothing here — the pane needs three weights at most, and
two statics are cheaper than two variables.

**Strategy.**

- `@font-face` in the one stylesheet, `font-display: swap` (the text is the content, but a precached
  local file resolves before first paint anyway); no `unicode-range` needed on a single subset.
- `<link rel="preload" as="font" type="font/woff2" crossorigin>` for the 400 file only.
- The workbox `globPatterns` already includes `woff2`, so the files enter the precache automatically;
  add `OFL.txt` to `includeAssets` so the licence ships.
- Fallback stack `ui-serif, "New York", Georgia, "Times New Roman", serif` with a metric shim:
  measured at 40 px on the same string, Georgia is **12.4 % wider** than EB Garamond (674.63 vs
  600.36 px) and Times **5.1 % wider** (630.98 px), so a `local("Georgia")` fallback wants
  `size-adjust: 89%` to avoid a visible reflow when the woff2 arrives.

**First-visit cost against the day files.** A font pair of 31,020 B is:

- 0.25 s on a 1 Mbit/s link, 0.03 s on 10 Mbit/s;
- 1.4–2.2 of the measured day files (see below), not the 6–10 the brief assumed;
- 78 % of the PNG icon bytes the precache already carries (39,619 B), and it is cached once, forever,
  while the day file is refetched.

**Verdict.** Ship EB Garamond — but only the two-file Hungarian subset, never the fontsource
`latin`/`latin-ext` pairs. The licence allows it, 31 KB is affordable next to a 14–22 KB day file, and
it is the only way a reading pane looks like the Batyu it borrows its text from. A system serif is the
honest fallback, not the honest default: iOS has Georgia and Times, neither is Garamond, Georgia is
12 % wider and its oldstyle figures and x-height change the page's colour; the app would look like a
different publication on the one device it is built for.

## 8. A stale premise worth recording

The brief, and `AGENTS.md`, say a day file is "~3–5 KB". Measured today from the live host:

| Day        | Bytes  |
| ---------- | ------ |
| 2027-03-01 | 10,748 |
| 2026-11-01 | 13,551 |
| 2026-12-24 | 13,136 |
| 2026-02-14 | 13,999 |
| 2026-12-11 | 19,865 |
| 2026-03-15 | 20,652 |
| 2026-12-10 | 22,148 |
| 2026-04-05 | 61,279 |
| 2026-12-25 | 57,096 |

A day is **11–61 KB**, typically ~14–22 KB — three to five times the stated figure. Any "font vs day
file" argument has to use these numbers: 31 KB is about one and a half ordinary days, not six.

## Sources

- Batyu stylesheet, live: <https://szentjozsefhackathon.github.io/napi-lelki-batyu/_astro/Konyv.DNG4jGuH.css>
- Batyu source CSS: <https://github.com/szentjozsefhackathon/napi-lelki-batyu/blob/b4590de/web/src/styles/konyv.css>
- Psalm and reading markup: <https://github.com/szentjozsefhackathon/napi-lelki-batyu/blob/b4590de/web/src/components/Tetel.astro>
- Sample page: <https://szentjozsefhackathon.github.io/napi-lelki-batyu/2026-12-11/olvasmanyok/adventi-ido-2-het-pentek/>
- Day file: <https://szentjozsefhackathon.github.io/napi-lelki-batyu/2026-12-11.json>
- EB Garamond licence and masters: <https://github.com/google/fonts/tree/main/ofl/ebgaramond>
- Fontsource package metadata: <https://registry.npmjs.org/@fontsource/eb-garamond/latest>
- App palette: `src/styles.css` (`--bg`, `--ink`, `--muted`, `--gold`), `vite.config.ts` (workbox globs)
