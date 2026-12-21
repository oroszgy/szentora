import { formatHungarianDate } from "./time";

/**
 * Upstream's published day files, 2025-01-01 through 2027-12-31 inclusive
 * (ADR-0014). This is the one maintenance constant to bump when upstream
 * publishes a new calendar year.
 */
export const PUBLISHED_RANGE = { first: "2025-01-01", last: "2027-12-31" } as const;

/** Hungarian weekday initials, Monday first (ADR-0014). */
export const WEEKDAY_LABELS = ["H", "K", "Sze", "Cs", "P", "Szo", "V"] as const;

/** One day cell of the calendar grid. */
export type CalendarDay = {
  key: string;
  day: number;
  /** Accessible button label: the full Hungarian date of the cell. */
  label: string;
  selected: boolean;
  today: boolean;
  disabled: boolean;
};

/** One rendered calendar month. */
export type CalendarMonthView = {
  /** The calendar month as `YYYY-MM`. */
  monthKey: string;
  /** Hungarian month title, e.g. `2026. december`. */
  title: string;
  weekdays: readonly string[];
  /** Leading Monday-first blanks are `null`; every other entry is a day cell. */
  cells: readonly (CalendarDay | null)[];
  canPrevMonth: boolean;
  canNextMonth: boolean;
};

/** Everything the day sheet paints for one shown day and calendar month. */
export type CalendarView = {
  shownKey: string;
  todayKey: string;
  month: CalendarMonthView;
  /** The lowercase `ma` link is enabled only when the shown day is not today. */
  canGoToday: boolean;
  canStepPrev: boolean;
  canStepNext: boolean;
  prevDayKey: string | null;
  nextDayKey: string | null;
};

type ParsedDay = { year: number; month: number; day: number };

const monthTitle = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "UTC",
  year: "numeric",
  month: "long",
});

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

function parseDayKey(key: string): ParsedDay | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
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

function keyOf(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

function monthKeyOfParts(year: number, month: number): string {
  return `${pad(year, 4)}-${pad(month, 2)}`;
}

function parseMonthKey(monthKey: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (match === null) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

/** Whether a day key is one of upstream's published days (ADR-0014). */
export function isInPublishedRange(key: string): boolean {
  if (parseDayKey(key) === null) return false;
  return key >= PUBLISHED_RANGE.first && key <= PUBLISHED_RANGE.last;
}

/** The calendar month (`YYYY-MM`) a day key belongs to. */
export function monthKeyOf(dayKey: string): string {
  const parsed = parseDayKey(dayKey);
  return parsed === null ? "" : monthKeyOfParts(parsed.year, parsed.month);
}

/** The day key `delta` calendar days from `dayKey`; malformed input returns itself. */
export function addDays(dayKey: string, delta: number): string {
  const parsed = parseDayKey(dayKey);
  if (parsed === null) return dayKey;
  const date = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + delta, 12));
  return keyOf(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/** Step one day within the published range, or null at an edge. */
export function stepDay(dayKey: string, delta: -1 | 1): string | null {
  if (parseDayKey(dayKey) === null) return null;
  const next = addDays(dayKey, delta);
  return isInPublishedRange(next) ? next : null;
}

/** Move the viewed calendar month within the published range, or null at an edge. */
export function moveMonth(monthKey: string, delta: -1 | 1): string | null {
  const parsed = parseMonthKey(monthKey);
  if (parsed === null) return null;
  const date = new Date(Date.UTC(parsed.year, parsed.month - 1 + delta, 1, 12));
  const next = monthKeyOfParts(date.getUTCFullYear(), date.getUTCMonth() + 1);
  const firstMonth = PUBLISHED_RANGE.first.slice(0, 7);
  const lastMonth = PUBLISHED_RANGE.last.slice(0, 7);
  return next >= firstMonth && next <= lastMonth ? next : null;
}

/**
 * Build the Monday-first Hungarian calendar view model for one shown day and
 * calendar month. Pure: no DOM, no clock; the shell passes the month it wants
 * to view (the shown day's month when the sheet opens or the day steps).
 */
export function buildCalendarView(
  monthKey: string,
  shownKey: string,
  todayKey: string,
): CalendarView {
  const parsedMonth =
    parseMonthKey(monthKey) ??
    (() => {
      const shown = parseDayKey(shownKey);
      return shown === null ? { year: 2025, month: 1 } : { year: shown.year, month: shown.month };
    })();
  const { year, month } = parsedMonth;
  const canonicalMonth = monthKeyOfParts(year, month);

  const firstDate = new Date(Date.UTC(year, month - 1, 1, 12));
  const firstWeekday = firstDate.getUTCDay();
  const leadingBlanks = (firstWeekday + 6) % 7;
  const dayCount = new Date(Date.UTC(year, month, 0, 12)).getUTCDate();

  const cells: (CalendarDay | null)[] = [];
  for (let blank = 0; blank < leadingBlanks; blank += 1) cells.push(null);
  for (let day = 1; day <= dayCount; day += 1) {
    const key = keyOf(year, month, day);
    cells.push({
      key,
      day,
      label: formatHungarianDate(key),
      selected: key === shownKey,
      today: key === todayKey,
      disabled: !isInPublishedRange(key),
    });
  }

  const prevDayKey = stepDay(shownKey, -1);
  const nextDayKey = stepDay(shownKey, 1);

  return {
    shownKey,
    todayKey,
    month: {
      monthKey: canonicalMonth,
      title: monthTitle.format(firstDate),
      weekdays: WEEKDAY_LABELS,
      cells,
      canPrevMonth: moveMonth(canonicalMonth, -1) !== null,
      canNextMonth: moveMonth(canonicalMonth, 1) !== null,
    },
    canGoToday: shownKey !== todayKey,
    canStepPrev: prevDayKey !== null,
    canStepNext: nextDayKey !== null,
    prevDayKey,
    nextDayKey,
  };
}
