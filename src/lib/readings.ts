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

/** The seven known Hungarian colour words; anything else is the app's gold. */
export function colorToken(color: string): ColorToken {
  const word = color.split("|")[0]?.trim().toLowerCase() ?? "";
  return COLOR_TOKENS[word] ?? "gold";
}

/** One celebration's usable readings: deduped, in liturgical order. */
function readingsOf(celebration: Record<string, unknown>): Reading[] {
  const seen = new Set<string>();
  const collected: Reading[] = [];

  for (const part of flattenParts(celebration["parts"])) {
    const kind = readingKind(part["short_title"]);
    const ref = readingRef(part);
    if (kind === null || ref === null) continue;

    const identity = JSON.stringify([kind, ref]);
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

/** The day's colour is the first celebration's word; `|` picks the first. */
function colorOf(celebrations: unknown[]): string {
  const first = celebrations.find(isRecord);
  if (first === undefined) return "";
  const colorText = first["colorText"];
  if (typeof colorText !== "string") return "";
  return colorText.split("|")[0]?.trim() ?? "";
}

function sameReadings(a: Reading[], b: Reading[]): boolean {
  return (
    a.length === b.length &&
    a.every((reading, index) => {
      const other = b[index];
      return other !== undefined && other.kind === reading.kind && other.ref === reading.ref;
    })
  );
}

function joinedTitles(left: string, right: string): string {
  if (left.length === 0) return right;
  if (right.length === 0) return left;
  return `${left} · ${right}`;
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
