import { READINGS_BASE_URL } from "../config";

/** The per-day JSON file Napi Lelki Batyu publishes (ADR-0002). */
export function readingsUrl(dayKey: string): string {
  return `${READINGS_BASE_URL}/${dayKey}.json`;
}

export type ReadingKind = "olvasmány" | "szentlecke" | "zsoltár" | "alleluja" | "evangélium";

/**
 * One line of the clock and one screen of the pane. `texts` holds the upstream
 * `text` of every part that matches this kind and citation, in `parts[]` order:
 * the Christmas Vigil carries two evangélium parts under one citation, and both
 * are shown under the one header (#10). A part that upstream left without text
 * contributes nothing, so `texts` can be empty.
 */
export type Reading = {
  kind: ReadingKind;
  ref: string;
  texts: string[];
};

/**
 * How `<br>` reads in a kind of reading (#10): a paragraph break in an
 * olvasmány, szentlecke, alleluja or evangélium, a line break in a zsoltár's
 * flattened text. The sanitizer splits on the same tag either way; only the
 * block the pane sets differs.
 */
export type BreakStyle = "paragraph" | "line";

/** How the pane sets one reading's text (#10). */
export function breakStyle(kind: ReadingKind): BreakStyle {
  return kind === "zsoltár" ? "line" : "paragraph";
}

/**
 * The day's penance level, as upstream documents it (ADR-0008): 1 an ordinary
 * Friday, 2 a Lent Friday (no meat), 3 a strict fast day. It belongs to the day,
 * not to one celebration.
 */
export type PenanceLevel = 0 | 1 | 2 | 3;

/**
 * What the app paints for a day: one Mass's references, the day's penance, and
 * — for the pane — each reading's text (#14).
 *
 * `readings` is in the app's own order: **the gospel first**, then the alleluja,
 * the psalm and the earlier readings outward, because the reading run opens on
 * the gospel and the clock lists the same order (ADR-0013). It is the reverse of
 * the liturgy's order, which is the order upstream publishes.
 */
export type Day = {
  key: string;
  penance: PenanceLevel;
  readings: Reading[];
};

/**
 * The liturgy's order, as the five kinds this clock understands. olvasmány and
 * szentlecke share a rank so upstream's order between them survives the sort.
 */
const KIND_RANK: Record<ReadingKind, number> = {
  olvasmány: 0,
  szentlecke: 0,
  zsoltár: 1,
  alleluja: 2,
  evangélium: 3,
};

const CANONICAL_KINDS: Record<string, ReadingKind> = {
  olvasmány: "olvasmány",
  szentlecke: "szentlecke",
  zsoltár: "zsoltár",
  alleluja: "alleluja",
  evangélium: "evangélium",
};

/** The one day-neutral Hungarian line used when there is genuinely nothing to show (ADR-0014). */
const READINGS_EMPTY = "A nap olvasmányai nem érhetők el.";

/** The quiet line a penitential day carries; an ordinary day carries none. */
const PENANCE_LABELS: Record<PenanceLevel, string | null> = {
  0: null,
  1: "bűnbánati nap",
  2: "hústilalmi nap",
  3: "szigorú böjti nap",
};

/** What the clock says about the day's penance, if anything (ADR-0008). */
export function penanceLabel(level: PenanceLevel): string | null {
  return PENANCE_LABELS[level];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Upstream spells `szent lecke` in places; match without relying on spacing. */
function readingKind(shortTitle: unknown): ReadingKind | null {
  if (typeof shortTitle !== "string") return null;
  const compact = shortTitle.toLowerCase().replace(/\s+/g, "");
  return CANONICAL_KINDS[compact] ?? null;
}

function readingRef(part: Record<string, unknown>): string | null {
  const ref = part["ref"];
  if (typeof ref !== "string") return null;
  const trimmed = ref.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/**
 * The part's scripture text, exactly as upstream wrote it — HTML in a JSON
 * string, sanitised only at render time (#16). `teaser`, `title`, `ending`,
 * `response`, `responseRef`, `tone` and `verses` are deliberately not read
 * (#10): the pane shows the text and nothing else.
 */
function readingText(part: Record<string, unknown>): string | null {
  const text = part["text"];
  if (typeof text !== "string") return null;
  return text.trim().length === 0 ? null : text;
}

/**
 * Elements of `parts[]` are usually objects but can be raw arrays of
 * alternatives (Christmas, the Easter Vigil); flatten them rather than drop
 * them or throw.
 */
function flattenParts(parts: unknown): Record<string, unknown>[] {
  if (!Array.isArray(parts)) return [];
  const flat: Record<string, unknown>[] = [];
  const visit = (items: unknown[]): void => {
    for (const item of items) {
      if (Array.isArray(item)) visit(item);
      else if (isRecord(item)) flat.push(item);
    }
  };
  visit(parts);
  return flat;
}

/** One reading's identity, shared by the dedupe map and the equality check. */
function readingKey(reading: Pick<Reading, "kind" | "ref">): string {
  return JSON.stringify([reading.kind, reading.ref]);
}

/**
 * One celebration's usable readings: one entry per kind and citation, each
 * carrying every text its parts hold, in the app's order — the liturgy's order
 * reversed, so the gospel is first and the olvasmány last (ADR-0013). A part
 * upstream repeats is kept once so a literal repeat does not print the same
 * passage twice. A day's two readings that share the olvasmány/szentlecke rank
 * reverse with the rest: walking back from the gospel is walking backwards
 * through the Mass.
 */
function readingsOf(celebration: Record<string, unknown>): Reading[] {
  const byIdentity = new Map<string, Reading>();
  const collected: Reading[] = [];

  for (const part of flattenParts(celebration["parts"])) {
    const kind = readingKind(part["short_title"]);
    const ref = readingRef(part);
    if (kind === null || ref === null) continue;

    const identity = readingKey({ kind, ref });
    let reading = byIdentity.get(identity);
    if (reading === undefined) {
      reading = { kind, ref, texts: [] };
      byIdentity.set(identity, reading);
      collected.push(reading);
    }

    const text = readingText(part);
    if (text !== null && !reading.texts.includes(text)) reading.texts.push(text);
  }

  return collected
    .map((reading, index) => ({ reading, index }))
    .sort((a, b) => KIND_RANK[a.reading.kind] - KIND_RANK[b.reading.kind] || a.index - b.index)
    .map((entry) => entry.reading)
    .reverse();
}

function sameTexts(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((text, index) => text === b[index]);
}

/** Two readings are the same when identity and text both match. */
function sameReading(a: Reading, b: Reading): boolean {
  return readingKey(a) === readingKey(b) && sameTexts(a.texts, b.texts);
}

function sameReadings(a: Reading[], b: Reading[]): boolean {
  return (
    a.length === b.length &&
    a.every((reading, index) => {
      const other = b[index];
      return other !== undefined && sameReading(other, reading);
    })
  );
}

/** `typeLocal` marks a celebration that only exists in one diocese. */
function isLocal(celebration: Record<string, unknown>): boolean {
  const value = celebration["typeLocal"];
  return typeof value === "string" && value.trim().length > 0;
}

/** A celebration reduced to what the clock needs: its readings and whether it is local. */
type Candidate = { readings: Reading[]; local: boolean };

/**
 * The Mass the clock shows (ADR-0008): the last universal celebration of the
 * day, because upstream lists a vigil ahead of the Mass of the day itself —
 * Christmas Day, the Easter Vigil, Holy Thursday's chrism Mass. A diocesan
 * celebration is never picked; a day where every celebration is local falls
 * back to the last one.
 */
function principalOf(candidates: Candidate[]): Candidate | null {
  const universal = candidates.filter((candidate) => !candidate.local);
  const pool = universal.length > 0 ? universal : candidates;
  return pool[pool.length - 1] ?? null;
}

function penanceOf(value: unknown): PenanceLevel {
  const raw = typeof value === "string" ? Number(value) : value;
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0 || raw > 3) return 0;
  return raw as PenanceLevel;
}

/** The day's penance belongs to the day, so any celebration carries the same value. */
function dayPenance(celebrations: unknown[]): PenanceLevel {
  const first = celebrations.find(isRecord);
  if (first === undefined) return 0;
  return penanceOf(first["dayOfPenance"]);
}

/**
 * The only code that knows upstream's day-file shape (ADR-0002). Malformed or
 * empty input yields a day without readings; it never throws.
 */
export function normalizeDay(raw: unknown, dayKey: string): Day {
  if (!isRecord(raw)) return { key: dayKey, penance: 0, readings: [] };

  const celebration = raw["celebration"];
  const celebrations = Array.isArray(celebration) ? celebration : [];
  const candidates: Candidate[] = [];

  for (const value of celebrations) {
    if (!isRecord(value)) continue;
    const readings = readingsOf(value);
    if (readings.length === 0) continue;
    candidates.push({ readings, local: isLocal(value) });
  }

  const principal = principalOf(candidates);
  return {
    key: dayKey,
    penance: dayPenance(celebrations),
    readings: principal?.readings ?? [],
  };
}

/**
 * How long a failed attempt waits before the clock tick retries it (ADR-0002).
 * Visible again, or a new Budapest day, retries immediately regardless.
 */
export const RETRY_AFTER_MS = 60 * 60 * 1000;

/**
 * The fetch policy's whole memory. `key` is the Budapest day the clock is on;
 * `shown` is what is painted and may still belong to an earlier day after a
 * night offline. Nothing here announces staleness — the date tail is derived
 * from these keys at paint time (#14), so a failure only decides when the next
 * attempt happens.
 */
export type DayState = {
  key: string;
  shown: Day | null;
  attemptedKey: string | null;
  lastAttemptAt: number | null;
  failed: boolean;
};

export type DayEvent =
  | { type: "tick"; key: string; now: number }
  | { type: "visible"; key: string; now: number }
  | { type: "loaded"; day: Day; now: number }
  | { type: "failed"; now: number; key: string };

export type DayTransition = { state: DayState; fetch: boolean };

/** The state the shell starts from, with an optional day read from storage. */
export function startDayState(key: string, shown: Day | null = null): DayState {
  return { key, shown, attemptedKey: null, lastAttemptAt: null, failed: false };
}

/**
 * What the readings region should say beyond the day itself (story 20). A cold
 * launch with nothing stored and a fetch still in flight says nothing; the
 * empty line belongs to a day that really has no readings, or to a failure that
 * left nothing to paint. A painted day always speaks for itself.
 */
export function readingsMessage(state: DayState): string | null {
  if (state.shown !== null) {
    return state.shown.readings.length === 0 ? READINGS_EMPTY : null;
  }
  return state.failed ? READINGS_EMPTY : null;
}

/** Two painted days are the same reading; a reload must not repaint them. */
function sameDay(a: Day, b: Day): boolean {
  return a.key === b.key && a.penance === b.penance && sameReadings(a.readings, b.readings);
}

/**
 * Decides, for one event, whether the shell must fetch. A day is attempted at
 * most once until an event says otherwise, so an in-flight request is not
 * duplicated by the next clock tick.
 */
export function nextDayState(state: DayState, event: DayEvent): DayTransition {
  switch (event.type) {
    case "tick": {
      // Midnight: fetch the new day, keep painting the old one until it lands.
      if (event.key !== state.key) {
        return {
          state: {
            key: event.key,
            shown: state.shown,
            attemptedKey: event.key,
            lastAttemptAt: event.now,
            failed: false,
          },
          fetch: true,
        };
      }

      const retryDue =
        state.failed &&
        state.lastAttemptAt !== null &&
        event.now - state.lastAttemptAt >= RETRY_AFTER_MS;
      if (state.attemptedKey !== state.key || retryDue) {
        // `failed` stays true while the retry is in flight: a request that never
        // resolves must not stop the hourly tick from trying again.
        return {
          state: { ...state, attemptedKey: state.key, lastAttemptAt: event.now },
          fetch: true,
        };
      }

      return { state, fetch: false };
    }

    case "visible":
      return {
        state: {
          key: event.key,
          shown: state.shown,
          attemptedKey: event.key,
          lastAttemptAt: event.now,
          failed: event.key === state.key ? state.failed : false,
        },
        fetch: true,
      };

    case "loaded": {
      // The shell only fetches the current day, so a different key is a response
      // from before midnight: the clock has moved on, and painting yesterday
      // after midnight would be wrong.
      if (event.day.key !== state.key) return { state, fetch: false };

      const unchanged = state.shown !== null && sameDay(state.shown, event.day);
      if (unchanged && !state.failed) return { state, fetch: false };

      return {
        state: {
          ...state,
          shown: unchanged && state.shown !== null ? state.shown : event.day,
          attemptedKey: state.key,
          lastAttemptAt: event.now,
          failed: false,
        },
        fetch: false,
      };
    }

    case "failed":
      // A failure for a day the clock has left says nothing about today.
      if (event.key !== state.key) return { state, fetch: false };
      return {
        state: { ...state, attemptedKey: event.key, lastAttemptAt: event.now, failed: true },
        fetch: false,
      };
  }
}

/** Where the shell keeps the last good day for an offline launch (ADR-0002). */
export const DAY_STORAGE_KEY = "szentora.day";

/**
 * The stored day's shape version. ADR-0013 reversed `readings` to put the
 * gospel first, so a day written before it is in an order the app no longer
 * means; it fails validation and is fetched once, exactly as ADR-0008's shape
 * change was handled.
 */
const STORED_DAY_VERSION = 2;

function storedReading(value: unknown): Reading | null {
  if (!isRecord(value)) return null;
  const kind = value["kind"];
  const ref = value["ref"];
  const texts = value["texts"];
  if (typeof kind !== "string") return null;
  const canonical = CANONICAL_KINDS[kind];
  if (canonical === undefined) return null;
  if (typeof ref !== "string" || ref.trim().length === 0) return null;
  // The text is required (#14): a day stored before it existed cannot open a
  // reading, so it fails validation and is fetched once instead (ADR-0008's
  // shape change is the precedent).
  if (!Array.isArray(texts)) return null;
  if (!texts.every((text): text is string => typeof text === "string")) return null;
  return { kind: canonical, ref, texts };
}

function storedDay(value: unknown): Day | null {
  if (!isRecord(value)) return null;
  if (value["v"] !== STORED_DAY_VERSION) return null;
  const key = value["key"];
  const penance = value["penance"];
  const readings = value["readings"];
  if (typeof key !== "string" || key.trim().length === 0) return null;
  if (typeof penance !== "number" || !Number.isInteger(penance)) return null;
  if (penance < 0 || penance > 3) return null;
  if (!Array.isArray(readings)) return null;

  const parsed: Reading[] = [];
  for (const raw of readings) {
    const reading = storedReading(raw);
    if (reading === null) return null;
    parsed.push(reading);
  }
  return { key, penance: penance as PenanceLevel, readings: parsed };
}

/**
 * Reads the day remembered from an earlier launch. localStorage outlives the
 * code that wrote it, so anything short of the normalised shape is no day at
 * all: the shell then starts with nothing painted and fetches. That is also how
 * a day stored by the v1 shape is dropped after the ADR-0008 upgrade.
 */
export function parseStoredDay(raw: string | null): Day | null {
  if (raw === null || raw.trim().length === 0) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  return storedDay(parsed);
}

/** The JSON the shell writes once a fetched day is painted. */
export function serializeDay(day: Day): string {
  return JSON.stringify({ v: STORED_DAY_VERSION, ...day });
}
