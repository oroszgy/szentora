# Glossary

The vocabulary of Szentóra, as the data, the app and the ADRs use it.

**Day** — the liturgical day the clock shows: the celebrations of one Europe/Budapest date, the one
Mass whose readings are shown, and the day's penance level.

**Celebration** — one Mass or office of a day, with its own title (e.g. `Karácsony – Éjféli mise`) and
its own readings. A weekday usually has one; an optional memorial adds a second; Christmas has four.

**Local celebration** — a celebration that exists in one diocese only, such as a cathedral's
consecration day. It is not part of the universal calendar, so the clock never chooses it.

**Reading** — one part of a celebration the clock can show: an olvasmány, szentlecke, zsoltár,
alleluja or evangélium, together with its reference. A part without a reference is not a reading.

**Kind** — which of the five parts a reading is. The order the liturgy reads them in is
olvasmány/szentlecke, zsoltár, alleluja, evangélium.

**Reference** — the citation that locates the passage, e.g. `Iz 48,17-19` or
`Zsolt 95,1-2a.2b-3.11-12.13`, in Hungarian spelling as upstream gives it, including any `vagy`
alternative.

**Penitential day** — a day the Hungarian bishops' conference marks for penance, at one of three
levels: an ordinary Friday, a Lent Friday (no meat), or a strict fast day (Ash Wednesday, Good
Friday). It is a property of the day, never of one celebration.
