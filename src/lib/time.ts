export const LITURGICAL_TIME_ZONE = "Europe/Budapest";

const twoDigits = new Intl.NumberFormat("hu-HU", {
  minimumIntegerDigits: 2,
  useGrouping: false,
});

export function formatClock(date: Date): string {
  return `${twoDigits.format(date.getHours())}:${twoDigits.format(date.getMinutes())}`;
}

const hungarianDate = new Intl.DateTimeFormat("hu-HU", {
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "long",
});

export function formatHungarianDate(date: Date): string {
  return hungarianDate.format(date);
}

const shortHungarianDay = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});

/**
 * A day key as the short Hungarian date (`febr. 27.`) the stale marker shows
 * (#14). The key is a calendar day, not an instant, so it is formatted from
 * noon UTC: noon stays clear of every time zone's midnight drift.
 */
export function formatShortDay(dayKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (match === null) return "";
  const [, year, month, day] = match;
  return shortHungarianDay.format(
    new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12)),
  );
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
