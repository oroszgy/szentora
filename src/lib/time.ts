export const LITURGICAL_TIME_ZONE = "Europe/Budapest";

const twoDigits = new Intl.NumberFormat("hu-HU", {
  minimumIntegerDigits: 2,
  useGrouping: false,
});

export function formatClock(date: Date): string {
  return `${twoDigits.format(date.getHours())}:${twoDigits.format(date.getMinutes())}`;
}

/**
 * A day key as noon UTC on that calendar day, or null when it is not a
 * calendar date. A key is a calendar day, not an instant, so noon UTC stays
 * clear of every time zone's midnight drift.
 */
function dayKeyAtNoon(dayKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (match === null) return null;
  const [, year, month, day] = match;
  const yearNumber = Number(year);
  const monthNumber = Number(month);
  const dayNumber = Number(day);
  const date = new Date(Date.UTC(yearNumber, monthNumber - 1, dayNumber, 12));
  if (
    date.getUTCFullYear() !== yearNumber ||
    date.getUTCMonth() !== monthNumber - 1 ||
    date.getUTCDate() !== dayNumber
  ) {
    return null;
  }
  return date;
}

const hungarianDate = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "UTC",
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "long",
});

/** The clock's date line: the full Hungarian date of a Budapest day key. */
export function formatHungarianDate(dayKey: string): string {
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
export function formatShortDay(dayKey: string): string {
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
