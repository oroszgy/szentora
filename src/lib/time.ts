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
