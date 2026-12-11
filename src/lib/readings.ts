import { READINGS_BASE_URL } from "../config";

/** The per-day JSON file Napi Lelki Batyu publishes (ADR-0002). */
export function readingsUrl(dayKey: string): string {
  return `${READINGS_BASE_URL}/${dayKey}.json`;
}

export type ReadingKind = "olvasmány" | "szentlecke" | "zsoltár" | "alleluja" | "evangélium";

export type Reading = {
  kind: ReadingKind;
  ref: string;
};

export type Group = {
  title: string;
  readings: Reading[];
};

export type Day = {
  key: string;
  color: string;
  groups: Group[];
};

/** A colour word reduced to the token the stylesheet paints. */
export type ColorToken = "white" | "purple" | "green" | "red" | "rose" | "gold" | "black";

const COLOR_TOKENS: Record<string, ColorToken> = {
  fehér: "white",
  lila: "purple",
  zöld: "green",
  piros: "red",
  rózsaszín: "rose",
  arany: "gold",
  fekete: "black",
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

/** The one Hungarian line used when there is genuinely nothing to show (story 20). */
const READINGS_EMPTY = "A mai olvasmányok nem érhetők el.";

/** One reading's identity, shared by the dedupe set and the equality check. */
function readingKey(reading: Reading): string {
  return JSON.stringify([reading.kind, reading.ref]);
}

/** The seven known Hungarian colour words; anything else is the app's gold. */
export function colorToken(color: string): ColorToken {
  return COLOR_TOKENS[colorWord(color).toLowerCase()] ?? "gold";
}

/** Upstream can send `lila|fehér`; the first word is the one the dot paints. */
function colorWord(raw: string): string {
  return raw.split("|")[0]?.trim() ?? "";
}

/** One celebration's usable readings: deduped, in liturgical order. */
function readingsOf(celebration: Record<string, unknown>): Reading[] {
  const seen = new Set<string>();
  const collected: Reading[] = [];

  for (const part of flattenParts(celebration["parts"])) {
    const kind = readingKind(part["short_title"]);
    const ref = readingRef(part);
    if (kind === null || ref === null) continue;

    const identity = readingKey({ kind, ref });
    if (seen.has(identity)) continue;
    seen.add(identity);
    collected.push({ kind, ref });
  }

  return collected
    .map((reading, index) => ({ reading, index }))
    .sort((a, b) => KIND_RANK[a.reading.kind] - KIND_RANK[b.reading.kind] || a.index - b.index)
    .map((entry) => entry.reading);
}

/** `title` carries upstream's rank suffix; `name` is the stripped fallback. */
function titleOf(celebration: Record<string, unknown>): string {
  for (const key of ["title", "name"] as const) {
    const value = celebration[key];
    if (typeof value === "string" && value.trim().length > 0) return value.trim();
  }
  return "";
}

/** The day's colour is the first celebration's word, before any `|`. */
function colorOf(celebrations: unknown[]): string {
  const first = celebrations.find(isRecord);
  if (first === undefined) return "";
  const colorText = first["colorText"];
  if (typeof colorText !== "string") return "";
  return colorWord(colorText);
}

function sameReadings(a: Reading[], b: Reading[]): boolean {
  return (
    a.length === b.length &&
    a.every((reading, index) => {
      const other = b[index];
      return other !== undefined && readingKey(other) === readingKey(reading);
    })
  );
}

function joinedTitles(left: string, right: string): string {
  if (left.length === 0) return right;
  if (right.length === 0) return left;
  return `${left} · ${right}`;
}

/**
 * How long a failed attempt waits before the clock tick retries it (ADR-0002).
 * Visible again, or a new Budapest day, retries immediately regardless.
 */
export const RETRY_AFTER_MS = 60 * 60 * 1000;

/**
 * The fetch policy's whole memory. `key` is the Budapest day the clock is on;
 * `shown` is what is painted and may still belong to an earlier day after a
 * night offline. Nothing here announces staleness: open question 1 is open, so
 * a failure only decides when the next attempt happens.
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
    return state.shown.groups.length === 0 ? READINGS_EMPTY : null;
  }
  return state.failed ? READINGS_EMPTY : null;
}

/** Two painted days are the same reading; a reload must not repaint them. */
function sameDay(a: Day, b: Day): boolean {
  if (a.key !== b.key || a.color !== b.color || a.groups.length !== b.groups.length) return false;
  return a.groups.every((group, index) => {
    const other = b.groups[index];
    return (
      other !== undefined &&
      group.title === other.title &&
      sameReadings(group.readings, other.readings)
    );
  });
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

/**
 * The only code that knows upstream's day-file shape (ADR-0002). Malformed or
 * empty input yields a day without groups; it never throws.
 */
export function normalizeDay(raw: unknown, dayKey: string): Day {
  if (!isRecord(raw)) return { key: dayKey, color: "", groups: [] };

  const celebration = raw["celebration"];
  const celebrations = Array.isArray(celebration) ? celebration : [];
  const groups: Group[] = [];

  for (const value of celebrations) {
    if (!isRecord(value)) continue;

    const readings = readingsOf(value);
    if (readings.length === 0) continue;

    const title = titleOf(value);
    const merged = groups.find((group) => sameReadings(group.readings, readings));
    if (merged === undefined) {
      groups.push({ title, readings });
    } else {
      merged.title = joinedTitles(merged.title, title);
    }
  }

  return { key: dayKey, color: colorOf(celebrations), groups };
}

/** Where the shell keeps the last good day for an offline launch (ADR-0002). */
export const DAY_STORAGE_KEY = "szentora.day";

function storedReading(value: unknown): Reading | null {
  if (!isRecord(value)) return null;
  const kind = value["kind"];
  const ref = value["ref"];
  if (typeof kind !== "string") return null;
  const canonical = CANONICAL_KINDS[kind];
  if (canonical === undefined) return null;
  if (typeof ref !== "string" || ref.trim().length === 0) return null;
  return { kind: canonical, ref };
}

function storedGroup(value: unknown): Group | null {
  if (!isRecord(value)) return null;
  const title = value["title"];
  const readings = value["readings"];
  if (typeof title !== "string" || !Array.isArray(readings)) return null;

  const parsed: Reading[] = [];
  for (const raw of readings) {
    const reading = storedReading(raw);
    if (reading === null) return null;
    parsed.push(reading);
  }
  return { title, readings: parsed };
}

function storedDay(value: unknown): Day | null {
  if (!isRecord(value)) return null;
  const key = value["key"];
  const color = value["color"];
  const groups = value["groups"];
  if (typeof key !== "string" || key.trim().length === 0) return null;
  if (typeof color !== "string" || !Array.isArray(groups)) return null;

  const parsed: Group[] = [];
  for (const raw of groups) {
    const group = storedGroup(raw);
    if (group === null) return null;
    parsed.push(group);
  }
  return { key, color, groups: parsed };
}

/**
 * Reads the day remembered from an earlier launch. localStorage outlives the
 * code that wrote it, so anything short of the normalised shape is no day at
 * all: the shell then starts with nothing painted and fetches.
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
  return JSON.stringify(day);
}
