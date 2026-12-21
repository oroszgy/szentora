/**
 * The app's two sheets, mounted once into `#sheet-host`: the night-step sheet
 * (ADR-0003) and the day sheet's dark calendar (ADR-0014).
 *
 * This module owns only the DOM, the calendar's local viewed month and
 * dismissal; the night step's persistence, the chosen day's fetch state and
 * the clock's painting stay in the shell. The host is inert
 * (`pointer-events: none`) while both sheets are closed and accepts touches
 * only while one is open. Only one sheet is ever open at a time.
 */

import { READINGS_PROJECT_URL } from "./config";
import { buildCalendarView, monthKeyOf, moveMonth } from "./lib/calendar";
import {
  NIGHT_STEP_MAX,
  NIGHT_STEP_MIN,
  NIGHT_STEP_STEP,
  clampNightStep,
  formatNightStep,
} from "./lib/settings";

export type SheetOptions = {
  /** The picked value, already clamped to the slider's range. */
  onNightStep: (nightStep: number) => void;
  /** A grid day or the previous/next row picked a day to show. */
  onSelectDay: (dayKey: string) => void;
  /** The lowercase `ma` link returned to today. */
  onGoToday: () => void;
};

export type Sheet = {
  open(nightStep: number): void;
  openDay(shownKey: string, todayKey: string): void;
  /** Refresh the open day sheet when the shown day or Budapest today changes. */
  syncDay(shownKey: string, todayKey: string): void;
  isOpen(): boolean;
  isDayOpen(): boolean;
};

type OpenSheet = "night" | "day" | null;

export function mountSheet(host: HTMLElement, options: SheetOptions): Sheet {
  // ---------- night-step sheet (ADR-0003) ----------

  const nightBackdrop = document.createElement("div");
  nightBackdrop.className = "sheet-backdrop";
  nightBackdrop.hidden = true;

  const panel = document.createElement("section");
  panel.className = "sheet";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "éjszakai lépés");

  const label = document.createElement("label");
  label.className = "sheet-label";
  label.htmlFor = "night-step";
  label.textContent = "éjszakai lépés";

  const row = document.createElement("div");
  row.className = "sheet-row";

  const slider = document.createElement("input");
  slider.type = "range";
  slider.id = "night-step";
  slider.min = String(NIGHT_STEP_MIN);
  slider.max = String(NIGHT_STEP_MAX);
  slider.step = String(NIGHT_STEP_STEP);

  const value = document.createElement("output");
  value.id = "night-step-value";
  value.className = "sheet-value";
  value.setAttribute("for", "night-step");

  const done = document.createElement("button");
  done.type = "button";
  done.className = "sheet-done";
  done.textContent = "kész";

  // ADR-0008: the credit moved off the clock screen into the sheet. Upstream has
  // no licence, so the record of provenance stays, just out of the way.
  const credit = document.createElement("p");
  credit.className = "sheet-credit";
  const creditLink = document.createElement("a");
  creditLink.href = READINGS_PROJECT_URL;
  creditLink.target = "_blank";
  creditLink.rel = "noreferrer";
  creditLink.textContent = "Napi Lelki Batyu";
  credit.append("Adat: ", creditLink);

  // ---------- day sheet (ADR-0014) ----------

  const dayBackdrop = document.createElement("div");
  dayBackdrop.className = "sheet-backdrop";
  dayBackdrop.hidden = true;

  const dayPanel = document.createElement("section");
  dayPanel.className = "sheet calendar-sheet";
  dayPanel.setAttribute("role", "dialog");
  dayPanel.setAttribute("aria-modal", "true");
  dayPanel.setAttribute("aria-label", "naptár");
  dayBackdrop.append(dayPanel);

  let openSheet: OpenSheet = null;
  let dayShownKey = "";
  let dayTodayKey = "";
  let dayMonthKey = "";

  const syncHost = (): void => {
    host.style.pointerEvents = openSheet === null ? "none" : "auto";
  };

  const closeNight = (): void => {
    if (openSheet !== "night") return;
    openSheet = null;
    nightBackdrop.hidden = true;
    slider.blur();
    syncHost();
  };

  const closeDay = (): void => {
    if (openSheet !== "day") return;
    openSheet = null;
    dayBackdrop.hidden = true;
    syncHost();
  };

  const showNight = (nightStep: number): void => {
    const clamped = clampNightStep(nightStep);
    slider.value = String(clamped);
    value.textContent = formatNightStep(clamped);
  };

  const renderDaySheet = (): void => {
    const view = buildCalendarView(dayMonthKey, dayShownKey, dayTodayKey);
    dayMonthKey = view.month.monthKey;

    const head = document.createElement("div");
    head.className = "calendar-sheet-head";

    const heading = document.createElement("span");
    heading.className = "sheet-label";
    heading.textContent = "dátum";

    const todayButton = document.createElement("button");
    todayButton.type = "button";
    todayButton.className = "calendar-today";
    todayButton.textContent = "ma";
    todayButton.disabled = !view.canGoToday;
    todayButton.addEventListener("click", () => {
      options.onGoToday();
      closeDay();
    });
    head.append(heading, todayButton);

    const monthHead = document.createElement("div");
    monthHead.className = "calendar-head";

    const prevMonth = document.createElement("button");
    prevMonth.type = "button";
    prevMonth.className = "calendar-month-nav";
    prevMonth.textContent = "‹";
    prevMonth.setAttribute("aria-label", "Előző hónap");
    prevMonth.disabled = !view.month.canPrevMonth;
    prevMonth.addEventListener("click", () => {
      const next = moveMonth(dayMonthKey, -1);
      if (next === null) return;
      dayMonthKey = next;
      renderDaySheet();
    });

    const title = document.createElement("div");
    title.className = "calendar-title";
    title.textContent = view.month.title;

    const nextMonth = document.createElement("button");
    nextMonth.type = "button";
    nextMonth.className = "calendar-month-nav";
    nextMonth.textContent = "›";
    nextMonth.setAttribute("aria-label", "Következő hónap");
    nextMonth.disabled = !view.month.canNextMonth;
    nextMonth.addEventListener("click", () => {
      const next = moveMonth(dayMonthKey, 1);
      if (next === null) return;
      dayMonthKey = next;
      renderDaySheet();
    });

    monthHead.append(prevMonth, title, nextMonth);

    const weekdays = document.createElement("div");
    weekdays.className = "calendar-weekdays";
    for (const weekday of view.month.weekdays) {
      const span = document.createElement("span");
      span.textContent = weekday;
      weekdays.append(span);
    }

    const grid = document.createElement("div");
    grid.className = "calendar-grid";
    for (const cell of view.month.cells) {
      if (cell === null) {
        const blank = document.createElement("span");
        blank.className = "calendar-empty";
        blank.setAttribute("aria-hidden", "true");
        grid.append(blank);
        continue;
      }

      const dayButton = document.createElement("button");
      dayButton.type = "button";
      dayButton.className = "calendar-day";
      dayButton.textContent = String(cell.day);
      dayButton.setAttribute("aria-label", cell.label);
      dayButton.disabled = cell.disabled;
      if (cell.selected) {
        dayButton.classList.add("is-selected");
        dayButton.setAttribute("aria-pressed", "true");
      }
      if (cell.today) {
        dayButton.classList.add("is-today");
        dayButton.setAttribute("aria-current", "date");
      }
      dayButton.addEventListener("click", () => {
        options.onSelectDay(cell.key);
        closeDay();
      });
      grid.append(dayButton);
    }

    const stepRow = document.createElement("div");
    stepRow.className = "calendar-step-row";

    const prevDay = document.createElement("button");
    prevDay.type = "button";
    prevDay.className = "calendar-step";
    prevDay.textContent = "← előző nap";
    prevDay.disabled = !view.canStepPrev;
    prevDay.addEventListener("click", () => {
      const next = view.prevDayKey;
      if (next === null) return;
      dayShownKey = next;
      dayMonthKey = monthKeyOf(next);
      options.onSelectDay(next);
      renderDaySheet();
    });

    const nextDay = document.createElement("button");
    nextDay.type = "button";
    nextDay.className = "calendar-step";
    nextDay.textContent = "következő nap →";
    nextDay.disabled = !view.canStepNext;
    nextDay.addEventListener("click", () => {
      const next = view.nextDayKey;
      if (next === null) return;
      dayShownKey = next;
      dayMonthKey = monthKeyOf(next);
      options.onSelectDay(next);
      renderDaySheet();
    });

    stepRow.append(prevDay, nextDay);
    dayPanel.replaceChildren(head, monthHead, weekdays, grid, stepRow);
  };

  slider.addEventListener("input", () => {
    const nightStep = clampNightStep(Number(slider.value));
    value.textContent = formatNightStep(nightStep);
    options.onNightStep(nightStep);
  });

  done.addEventListener("click", closeNight);

  // The backdrop is the whole screen behind the panel; a press that started on
  // it dismisses the sheet. A press on the slider that ends outside the panel
  // never passes this check, so a drag cannot dismiss.
  nightBackdrop.addEventListener("pointerdown", (event) => {
    if (event.target === nightBackdrop) closeNight();
  });

  dayBackdrop.addEventListener("pointerdown", (event) => {
    if (event.target === dayBackdrop) closeDay();
  });

  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || openSheet === null) return;
    event.preventDefault();
    if (openSheet === "night") closeNight();
    else closeDay();
  });

  row.append(slider, value);
  panel.append(label, row, done, credit);
  nightBackdrop.append(panel);
  host.append(nightBackdrop, dayBackdrop);

  return {
    open(nightStep: number): void {
      if (openSheet === "day") closeDay();
      showNight(nightStep);
      openSheet = "night";
      nightBackdrop.hidden = false;
      syncHost();
      slider.focus({ preventScroll: true });
    },
    openDay(shownKey: string, todayKey: string): void {
      if (openSheet === "night") closeNight();
      dayShownKey = shownKey;
      dayTodayKey = todayKey;
      dayMonthKey = monthKeyOf(shownKey);
      renderDaySheet();
      openSheet = "day";
      dayBackdrop.hidden = false;
      syncHost();
    },
    syncDay(shownKey: string, todayKey: string): void {
      if (openSheet !== "day") return;
      const shownChanged = shownKey !== dayShownKey;
      if (!shownChanged && todayKey === dayTodayKey) return;
      dayShownKey = shownKey;
      dayTodayKey = todayKey;
      if (shownChanged) dayMonthKey = monthKeyOf(shownKey);
      renderDaySheet();
    },
    isOpen(): boolean {
      return openSheet !== null;
    },
    isDayOpen(): boolean {
      return openSheet === "day";
    },
  };
}
