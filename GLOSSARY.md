# Glossary

The vocabulary of Szentóra, as the data, the app and the ADRs use it.

**Clock** — the middle screen and the app's entry point: the time, the day's date and penance, and one
Mass's **references**.

**Wing** — one of the two screens beside the **Clock**: the **Reading pane** on one side, the adoration
screen on the other.

**Day** — the liturgical day the clock shows: the celebrations of one Europe/Budapest date, the one
Mass whose readings are shown, and the day's penance level.

**Day key** — the ISO date (`YYYY-MM-DD`) of a day in Europe/Budapest. It is the identity by which the
clock's day and a reading's day are named.

**Celebration** — one Mass or office of a day, with its own title (e.g. `Karácsony – Éjféli mise`) and
its own readings. A weekday usually has one; an optional memorial adds a second; Christmas has four.

**Local celebration** — a celebration that exists in one diocese only, such as a cathedral's
consecration day. It is not part of the universal calendar, so the clock never chooses it.

**Reading** — one part of a celebration the clock can show: an olvasmány, szentlecke, zsoltár,
alleluja or evangélium, with its reference and its upstream text. A part without a reference is not a
reading. One reading can carry more than one text when two parts share its kind and citation.

**Reading pane** — the screen that shows one reading's full text, the **Clock**'s left **Wing**. It
opens from a line on the clock and is left by a drag back toward the **Clock**.

**Held reading** — the day key and the reading the pane captured when it opened. The pane keeps it for
as long as it is open, and it belongs to that day even after the clock has moved on.

**Stale day** — a day painted on a screen that is no longer the Budapest date. It is named by its own
date, never as "yesterday" and never as a network state.

**Kind** — which of the five parts a reading is. The order the liturgy reads them in is
olvasmány/szentlecke, zsoltár, alleluja, evangélium.

**Reference** — the citation that locates the passage, e.g. `Iz 48,17-19` or
`Zsolt 95,1-2a.2b-3.11-12.13`, in Hungarian spelling as upstream gives it, including any `vagy`
alternative.

**Penitential day** — a day the Hungarian bishops' conference marks for penance, at one of three
levels: an ordinary Friday, a Lent Friday (no meat), or a strict fast day (Ash Wednesday, Good
Friday). It is a property of the day, never of one celebration.
