export const LITURGICAL_TIME_ZONE = "Europe/Budapest";

/** An ISO calendar day in Europe/Budapest, formatted `YYYY-MM-DD`. */
export type DayKey = string;

export type ParsedDayKey = { year: number; month: number; day: number };

const twoDigits = new Intl.NumberFormat("hu-HU", {
  minimumIntegerDigits: 2,
  useGrouping: false,
});

export function formatClock(date: Date): string {
  return `${twoDigits.format(date.getHours())}:${twoDigits.format(date.getMinutes())}`;
}

/**
 * Parse a `YYYY-MM-DD` day key into its calendar parts, or null when it is not
 * a real calendar date. This is the one place day keys are validated.
 */
export function parseDayKey(dayKey: DayKey): ParsedDayKey | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/**
 * A day key as noon UTC on that calendar day, or null when it is not a
 * calendar date. A key is a calendar day, not an instant, so noon UTC stays
 * clear of every time zone's midnight drift.
 */
function dayKeyAtNoon(dayKey: DayKey): Date | null {
  const parsed = parseDayKey(dayKey);
  if (parsed === null) return null;
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12));
}

const hungarianDate = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "UTC",
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "long",
});

/** The clock's date line: the full Hungarian date of a Budapest day key. */
export function formatHungarianDate(dayKey: DayKey): string {
  const date = dayKeyAtNoon(dayKey);
  return date === null ? "" : hungarianDate.format(date);
}

const shortHungarianDay = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "UTC",
  year: "numeric",
  month: "short",
  day: "numeric",
});

/**
 * A day key as the year-bearing short Hungarian date (`2025. dec. 25.`) a
 * reading screen's date tail carries.
 */
export function formatShortDay(dayKey: DayKey): string {
  const date = dayKeyAtNoon(dayKey);
  return date === null ? "" : shortHungarianDay.format(date);
}

const isoDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: LITURGICAL_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The liturgical day follows Europe/Budapest, not the device's time zone. */
export function liturgicalDateKey(date: Date): string {
  return isoDate.format(date);
}
