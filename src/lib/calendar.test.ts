import { describe, expect, it } from "vitest";
import {
  PUBLISHED_RANGE,
  WEEKDAY_LABELS,
  addDays,
  buildCalendarView,
  isInPublishedRange,
  monthKeyOf,
  moveMonth,
  stepDay,
} from "./calendar";

const TODAY = "2026-12-21";

describe("the published range", () => {
  it("is upstream's known 2025-01-01 through 2027-12-31 range", () => {
    expect(PUBLISHED_RANGE).toEqual({ first: "2025-01-01", last: "2027-12-31" });
  });

  it("bounds day keys inclusively and rejects malformed or outside keys", () => {
    expect(isInPublishedRange("2025-01-01")).toBe(true);
    expect(isInPublishedRange("2027-12-31")).toBe(true);
    expect(isInPublishedRange("2024-12-31")).toBe(false);
    expect(isInPublishedRange("2028-01-01")).toBe(false);
    expect(isInPublishedRange("2026-02-30")).toBe(false);
    expect(isInPublishedRange("nope")).toBe(false);
  });
});

describe("the Monday-first Hungarian month grid", () => {
  it("puts Monday first and starts December 2026 with one blank", () => {
    const view = buildCalendarView("2026-12", "2026-12-25", TODAY);

    expect(WEEKDAY_LABELS).toEqual(["H", "K", "Sze", "Cs", "P", "Szo", "V"]);
    expect(view.month.weekdays).toEqual(WEEKDAY_LABELS);
    expect(view.month.title).toBe("2026. december");
    // 2026-12-01 is a Tuesday: one leading blank before the 1st.
    expect(view.month.cells[0]).toBeNull();
    expect(view.month.cells[1]).toMatchObject({ key: "2026-12-01", day: 1 });
    expect(view.month.cells.filter((cell) => cell !== null)).toHaveLength(31);
  });

  it("starts a month that begins on Monday with no blank", () => {
    // 2026-06-01 is a Monday.
    const view = buildCalendarView("2026-06", "2026-06-01", TODAY);
    expect(view.month.cells[0]).toMatchObject({ key: "2026-06-01", day: 1 });
  });

  it("marks each day separately as selected and as today", () => {
    const view = buildCalendarView("2026-12", "2026-12-25", TODAY);
    const selected = view.month.cells.find((cell) => cell?.key === "2026-12-25");
    const today = view.month.cells.find((cell) => cell?.key === TODAY);
    const other = view.month.cells.find((cell) => cell?.key === "2026-12-24");

    expect(selected).toMatchObject({ selected: true, today: false, disabled: false });
    expect(today).toMatchObject({ selected: false, today: true, disabled: false });
    expect(other).toMatchObject({ selected: false, today: false, disabled: false });
  });

  it("marks today as both selected and today when the clock is on today", () => {
    const view = buildCalendarView("2026-12", TODAY, TODAY, null);
    const today = view.month.cells.find((cell) => cell?.key === TODAY);
    expect(today).toMatchObject({ selected: true, today: true, disabled: false });
  });

  it("gives every day cell the full Hungarian date as its accessible label", () => {
    const view = buildCalendarView("2026-12", "2026-12-25", TODAY);
    const first = view.month.cells.find((cell) => cell?.key === "2026-12-01");
    expect(first?.label).toBe("2026. december 1., kedd");
    const christmas = view.month.cells.find((cell) => cell?.key === "2026-12-25");
    expect(christmas?.label).toBe("2026. december 25., péntek");
  });

  it("disables days outside the published range", () => {
    const past = buildCalendarView("2024-12", "2024-12-01", TODAY);
    expect(past.month.cells.filter((cell) => cell !== null).every((cell) => cell?.disabled)).toBe(
      true,
    );

    const future = buildCalendarView("2028-01", "2028-01-01", TODAY);
    expect(future.month.cells.filter((cell) => cell !== null).every((cell) => cell?.disabled)).toBe(
      true,
    );
  });
});

describe("month navigation", () => {
  it("crosses year boundaries inside the range", () => {
    expect(moveMonth("2025-12", 1)).toBe("2026-01");
    expect(moveMonth("2026-01", -1)).toBe("2025-12");
    expect(moveMonth("2027-01", -1)).toBe("2026-12");
  });

  it("stops at the published range's edge months", () => {
    expect(moveMonth("2025-01", -1)).toBeNull();
    expect(moveMonth("2027-12", 1)).toBeNull();

    const first = buildCalendarView("2025-01", "2025-01-01", TODAY);
    expect(first.month.canPrevMonth).toBe(false);
    expect(first.month.canNextMonth).toBe(true);

    const last = buildCalendarView("2027-12", "2027-12-31", TODAY);
    expect(last.month.canPrevMonth).toBe(true);
    expect(last.month.canNextMonth).toBe(false);
  });
});

describe("day stepping", () => {
  it("steps to the previous or next day across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(stepDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(stepDay("2026-01-01", -1)).toBe("2025-12-31");
    expect(stepDay("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("stops at the published range edges", () => {
    expect(stepDay("2025-01-01", -1)).toBeNull();
    expect(stepDay("2027-12-31", 1)).toBeNull();

    const first = buildCalendarView("2025-01", "2025-01-01", TODAY);
    expect(first.canStepPrev).toBe(false);
    expect(first.canStepNext).toBe(true);
    expect(first.prevDayKey).toBeNull();
    expect(first.nextDayKey).toBe("2025-01-02");

    const last = buildCalendarView("2027-12", "2027-12-31", TODAY);
    expect(last.canStepPrev).toBe(true);
    expect(last.canStepNext).toBe(false);
    expect(last.prevDayKey).toBe("2027-12-30");
    expect(last.nextDayKey).toBeNull();
  });
});

describe("the `ma` link", () => {
  it("is enabled only for a chosen day other than today", () => {
    expect(buildCalendarView("2026-12", "2026-12-25", TODAY, "2026-12-25").canGoToday).toBe(true);
    expect(buildCalendarView("2026-12", TODAY, TODAY, TODAY).canGoToday).toBe(false);
    expect(buildCalendarView("2026-12", TODAY, TODAY, null).canGoToday).toBe(false);
  });

  it("is disabled when a failed midnight leaves a stale today painted with no chosen day", () => {
    const staleToday = "2026-12-20";
    const newToday = "2026-12-21";
    const view = buildCalendarView("2026-12", staleToday, newToday, null);
    expect(view.canGoToday).toBe(false);
  });
});

describe("the calendar month follows the shown day", () => {
  it("derives the shown day's month", () => {
    expect(monthKeyOf("2026-12-25")).toBe("2026-12");
    expect(monthKeyOf("2027-01-01")).toBe("2027-01");
  });

  it("leaves no cell selected when the viewed month is not the shown day's month", () => {
    const view = buildCalendarView("2026-11", "2026-12-25", TODAY);
    expect(view.month.cells.some((cell) => cell?.selected)).toBe(false);
    expect(view.month.cells.some((cell) => cell?.today)).toBe(false);
  });
});
