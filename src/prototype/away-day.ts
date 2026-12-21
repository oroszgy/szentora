/**
 * PROTOTYPE — answers wayfinder ticket #21: how does the away-day journey look
 * and feel when the reader leaves today from the clock?
 *
 * Throwaway on purpose: no tests, no persistence, no gesture reducer rework.
 * The clock time keeps ticking; choosing another day replaces the clock's whole
 * day (date, penance, references and reading run), while the adoration screen
 * stays untouched. Tapping the date opens the picker; a day is loaded live from
 * upstream on demand and cached in memory only.
 *
 * Run:  npm run prototype:away-day   →   /?prototype=away-day&variant=A
 *
 * Three structurally different journeys, switched with `?variant=A|B|C` (or
 * the arrows in the floating bar, or ←/→):
 *
 *   A · Natív lap   a bottom sheet led by the OS date input, with a small
 *                   previous/next row; return via an inline `ma` after the date
 *   B · Naptárlap   (chosen) a dark app-owned calendar grid in the sheet, with
 *                   day stepping and `ma` inside it; the clock itself stays
 *                   exactly as today's screen — no extra controls on it
 *   C · Léptető     a big previous/next day stepper plus three selects in the
 *                   sheet, no calendar; clock marks `másik nap · ma` inline
 *
 * The prototype also opens a reading screen from a reference line to check how
 * a chosen day's date reads in the header. Drag right from the reading to come
 * back to the clock.
 */

import {
  breakStyle,
  normalizeDay,
  penanceLabel,
  readingsUrl,
  type Day,
  type Reading,
} from "../lib/readings";
import { readingBlocks, type InlineNode } from "../lib/sanitize";
import { formatClock, formatShortDay, liturgicalDateKey } from "../lib/time";
import "./away-day.css";

type VariantId = "A" | "B" | "C";

type Variant = { id: VariantId; name: string; note: string };

const VARIANTS: readonly Variant[] = [
  {
    id: "A",
    name: "Natív lap",
    note: "Alul egy lap a rendszer dátumválasztójával; léptetés a lapon; „ma” a dátum után.",
  },
  {
    id: "B",
    name: "Naptárlap",
    note: "Sötét naptárrács az appban; a főképernyő ugyanaz, mint ma; minden választás a lapon.",
  },
  {
    id: "C",
    name: "Léptető",
    note: "Nagy előző/következő nap gombok és három választó; naptárrács nélkül.",
  },
];

/** Upstream's published range at the time of the research (#19). */
const RANGE_FIRST = "2025-01-01";
const RANGE_LAST = "2027-12-31";
const MONTH_NAMES = [
  "január",
  "február",
  "március",
  "április",
  "május",
  "június",
  "július",
  "augusztus",
  "szeptember",
  "október",
  "november",
  "december",
] as const;

const longDay = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "UTC",
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "long",
});

const monthTitle = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "UTC",
  year: "numeric",
  month: "long",
});

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function parseKey(key: string): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (match === null) return [2026, 12, 21];
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function keyOf(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatLongDay(key: string): string {
  const [year, month, day] = parseKey(key);
  return longDay.format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function formatMonthYear(key: string): string {
  const [year, month] = parseKey(key);
  return monthTitle.format(new Date(Date.UTC(year, month - 1, 1, 12)));
}

function addDays(key: string, delta: number): string {
  const [year, month, day] = parseKey(key);
  const date = new Date(Date.UTC(year, month - 1, day + delta, 12));
  return keyOf(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function clampKey(key: string): string {
  if (key < RANGE_FIRST) return RANGE_FIRST;
  if (key > RANGE_LAST) return RANGE_LAST;
  return key;
}

function canStep(key: string, delta: number): boolean {
  const next = addDays(key, delta);
  return next >= RANGE_FIRST && next <= RANGE_LAST;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0, 12)).getUTCDate();
}

function todayKey(): string {
  return liturgicalDateKey(new Date());
}

function inlineNodes(nodes: InlineNode[]): DocumentFragment {
  const fragment = document.createDocumentFragment();
  for (const node of nodes) {
    if (node.type === "text") {
      fragment.append(document.createTextNode(node.value));
    } else if (node.type === "br") {
      fragment.append(document.createElement("br"));
    } else {
      const element = document.createElement(node.tag);
      element.append(inlineNodes(node.children));
      fragment.append(element);
    }
  }
  return fragment;
}

function renderReadingBody(reading: Reading, body: HTMLElement): void {
  const flat = breakStyle(reading.kind) === "line";
  const texts: HTMLElement[] = [];

  for (const text of reading.texts) {
    const blocks = readingBlocks(text);
    if (blocks.length === 0) continue;

    const group = el("div", "reading-text");
    for (const block of blocks) {
      const paragraph = el("p", flat ? "reading-line" : "reading-p");
      paragraph.append(inlineNodes(block));
      group.append(paragraph);
    }
    texts.push(group);
  }

  body.replaceChildren(...texts);
}

export function startAwayDayPrototype(): void {
  document.body.classList.add("proto-body");
  document.getElementById("app")?.remove();

  const params = new URLSearchParams(window.location.search);
  const initial = params.get("variant")?.toUpperCase();
  let variant: VariantId =
    initial === "B" || initial === "C" ? initial : initial === "A" ? "A" : "A";

  const cache = new Map<string, Day>();
  const pending = new Set<string>();
  const failed = new Set<string>();

  const requestedDay = params.get("day");
  let current: string =
    requestedDay !== null && /^\d{4}-\d{2}-\d{2}$/.test(requestedDay)
      ? clampKey(requestedDay)
      : todayKey();
  let viewReading: number | null = null;
  let sheetOpen = false;
  let calendarKey = `${current.slice(0, 7)}-01`;

  // ---------- shell ----------

  const app = el("main");
  app.id = "app";
  app.className = "proto-away";

  const track = el("div");
  track.id = "track";

  // The adoration wing stays untouched; it is here only to keep the real
  // track geometry (adoration | clock | reading).
  const adoration = el("section");
  adoration.id = "adoration-screen";
  const adorationNote = el("div", "proto-adoration-note", "Élő szentségimádás · változatlan");
  adoration.append(adorationNote);

  const clockScreen = el("section");
  clockScreen.id = "clock-screen";
  clockScreen.setAttribute("aria-label", "Óra");

  const clockMain = el("div");
  clockMain.className = "clock-main";

  const clockEl = el("h1");
  clockEl.id = "clock";
  clockEl.textContent = formatClock(new Date());

  const dateHost = el("div", "proto-date-host");

  const penanceLine = el("p");
  penanceLine.id = "penance";
  penanceLine.className = "penance";
  penanceLine.hidden = true;

  const readings = el("section");
  readings.id = "readings";
  readings.className = "readings";
  readings.setAttribute("aria-label", "A nap olvasmányai");

  clockMain.append(clockEl, dateHost, penanceLine, readings);
  clockScreen.append(clockMain);

  const readingSection = el("section");
  readingSection.className = "reading-screen proto-reading-screen";
  readingSection.setAttribute("aria-label", "Olvasmány");

  const readingStrip = el("header");
  readingStrip.className = "reading-strip";
  const readingHeader = el("p");
  readingHeader.className = "reading-header";
  const readingKind = el("span");
  readingKind.className = "reading-kind";
  const readingRef = el("span");
  readingRef.className = "reading-ref";
  const readingStale = el("span");
  readingStale.className = "reading-stale";
  readingHeader.append(readingKind, readingRef, readingStale);
  readingStrip.append(readingHeader);

  const readingBody = el("div");
  readingBody.className = "reading-body";
  const readingFade = el("div");
  readingFade.className = "reading-fade";
  readingSection.append(readingStrip, readingBody, readingFade);

  track.append(adoration, clockScreen, readingSection);

  const dimLayer = el("div");
  dimLayer.id = "dim-layer";
  dimLayer.setAttribute("aria-hidden", "true");

  const sheetHost = el("div");
  sheetHost.id = "sheet-host";

  const bar = el("div");
  bar.className = "proto-bar";
  const barRow = el("div", "proto-bar-row");
  const prevVariant = el("button", "proto-bar-arrow", "←");
  prevVariant.type = "button";
  prevVariant.setAttribute("aria-label", "előző változat");
  const barMid = el("div", "proto-bar-mid");
  const barTitle = el("p", "proto-bar-title");
  const barKey = el("span", "proto-bar-key", variant);
  const barName = el("span", "proto-bar-name", "");
  barTitle.append(barKey, barName);
  const barNote = el("p", "proto-bar-note", "");
  barMid.append(barTitle, barNote);
  const nextVariant = el("button", "proto-bar-arrow", "→");
  nextVariant.type = "button";
  nextVariant.setAttribute("aria-label", "következő változat");
  const collapse = el("button", "proto-bar-arrow", "▾");
  collapse.type = "button";
  collapse.setAttribute("aria-label", "sáv összecsukása");
  barRow.append(prevVariant, barMid, nextVariant, collapse);
  const barState = el("p", "proto-bar-state", "");
  bar.append(barRow, barState);

  app.append(track, dimLayer, sheetHost, bar);
  document.body.append(app);

  const setBarHeight = (): void => {
    const height = Math.round(bar.getBoundingClientRect().height);
    if (height > 0) {
      document.documentElement.style.setProperty("--proto-bar", `${height + 14}px`);
    }
  };

  // ---------- data ----------

  const loadDay = (key: string): void => {
    if (cache.has(key) || pending.has(key)) return;
    pending.add(key);
    failed.delete(key);
    fetch(readingsUrl(key))
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<unknown>;
      })
      .then((raw) => {
        cache.set(key, normalizeDay(raw, key));
      })
      .catch(() => {
        failed.add(key);
      })
      .finally(() => {
        pending.delete(key);
        if (current === key) render();
      });
  };

  // ---------- state changes ----------

  const setDay = (rawKey: string): void => {
    const next = clampKey(rawKey);
    if (next === current) return;
    current = next;
    viewReading = null;
    loadDay(current);
    render();
  };

  const stepDay = (delta: number): void => {
    const next = addDays(current, delta);
    if (next < RANGE_FIRST || next > RANGE_LAST) return;
    setDay(next);
  };

  /** Variant B steps inside the calendar sheet, so the shown month follows. */
  const stepInSheet = (delta: number): void => {
    const next = addDays(current, delta);
    if (next < RANGE_FIRST || next > RANGE_LAST) return;
    setDay(next);
    if (variant === "B" && sheetOpen) {
      calendarKey = `${current.slice(0, 7)}-01`;
      renderSheet();
    }
  };

  const goToday = (): void => {
    setDay(todayKey());
  };

  const openSheet = (): void => {
    sheetOpen = true;
    calendarKey = `${current.slice(0, 7)}-01`;
    renderSheet();
    sheetHost.style.pointerEvents = "auto";
    requestAnimationFrame(setBarHeight);
  };

  const closeSheet = (): void => {
    if (!sheetOpen) return;
    sheetOpen = false;
    sheetHost.replaceChildren();
    sheetHost.style.pointerEvents = "none";
  };

  const openReading = (index: number): void => {
    const day = cache.get(current);
    const reading = day?.readings[index];
    if (reading === undefined) return;
    viewReading = index;
    readingSection.setAttribute("aria-label", reading.kind);
    readingKind.textContent = reading.kind;
    readingRef.textContent = reading.ref;
    readingStale.textContent = current !== todayKey() ? `· ${formatShortDay(current)}` : "";
    renderReadingBody(reading, readingBody);
    readingBody.scrollTop = 0;
    paintTrack();
    renderBar();
    requestAnimationFrame(paintFold);
  };

  const closeReading = (): void => {
    if (viewReading === null) return;
    viewReading = null;
    paintTrack();
    renderBar();
  };

  const paintFold = (): void => {
    const atEnd = readingBody.scrollTop + readingBody.clientHeight >= readingBody.scrollHeight - 4;
    readingFade.style.opacity = atEnd ? "0" : "1";
  };

  readingBody.addEventListener("scroll", paintFold);

  // ---------- painting ----------

  const paintTrack = (): void => {
    track.style.transform = viewReading === null ? "translateX(-100%)" : "translateX(-200%)";
  };

  const paintClockChrome = (): void => {
    // Date line and its variant chrome.
    dateHost.replaceChildren();
    const away = current !== todayKey();
    const dateButton = el("button", "proto-date-btn", formatLongDay(current));
    dateButton.type = "button";
    dateButton.setAttribute("aria-haspopup", "dialog");
    dateButton.setAttribute("aria-label", `Nap választása: ${formatLongDay(current)}`);
    dateButton.addEventListener("click", openSheet);

    if (variant === "A") {
      const row = el("div", "proto-date-line");
      row.append(dateButton);
      if (away) {
        row.append(el("span", "proto-date-sep", "·"));
        const ma = el("button", "proto-ma-inline", "ma");
        ma.type = "button";
        ma.setAttribute("aria-label", "Vissza a mai naphoz");
        ma.addEventListener("click", goToday);
        row.append(ma);
      }
      dateHost.append(row);
    } else if (variant === "B") {
      // The chosen direction: no extra controls on the clock. It stays time,
      // date, penance and references exactly as today's screen; the date is
      // still a button, and everything else lives in the date sheet.
      dateHost.append(dateButton);
    } else {
      dateHost.append(dateButton);
      if (away) {
        const mark = el("p", "proto-away-mark");
        mark.append("másik nap · ");
        const ma = el("button", "proto-ma-inline", "ma");
        ma.type = "button";
        ma.setAttribute("aria-label", "Vissza a mai naphoz");
        ma.addEventListener("click", goToday);
        mark.append(ma);
        dateHost.append(mark);
      }
    }

    // Penance and references of the current day.
    const day = cache.get(current);
    const penance = day === undefined ? null : penanceLabel(day.penance);
    penanceLine.hidden = penance === null;
    penanceLine.textContent = penance ?? "";

    readings.replaceChildren();
    if (day === undefined) {
      const message = el(
        "p",
        "readings-empty",
        failed.has(current) ? "A nap olvasmányai nem érhetők el." : "betöltés…",
      );
      readings.append(message);
    } else if (day.readings.length === 0) {
      readings.append(el("p", "readings-empty", "A nap olvasmányai nem érhetők el."));
    } else {
      const list = el("ul", "reading-list");
      day.readings.forEach((reading, index) => {
        const item = el("li", "reading-item");
        const button = el("button", "proto-reading-btn", reading.ref);
        button.type = "button";
        button.addEventListener("click", () => openReading(index));
        item.append(button);
        list.append(item);
      });
      readings.append(list);
    }

    readingStale.textContent = current !== todayKey() ? `· ${formatShortDay(current)}` : "";
  };

  const renderSheet = (): void => {
    if (!sheetOpen) return;
    sheetHost.replaceChildren();

    const backdrop = el("div", "sheet-backdrop");
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) closeSheet();
    });

    if (variant === "A") {
      const panel = el("section", "sheet proto-sheet");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-label", "dátum");

      const head = el("div", "proto-sheet-head");
      head.append(el("span", "sheet-label", "dátum"));
      const ma = el("button", "proto-link", "ma");
      ma.type = "button";
      ma.addEventListener("click", () => {
        goToday();
        closeSheet();
      });
      head.append(ma);

      const input = el("input", "proto-native-date");
      input.type = "date";
      input.id = "proto-native-date";
      input.min = RANGE_FIRST;
      input.max = RANGE_LAST;
      input.value = current;
      input.setAttribute("aria-label", "Dátum");
      input.addEventListener("change", () => {
        if (input.value !== "") {
          setDay(input.value);
          closeSheet();
        }
      });

      const stepRow = el("div", "proto-step-row");
      const prev = el("button", "proto-step", "← előző nap");
      prev.type = "button";
      prev.dataset["dir"] = "-1";
      prev.disabled = !canStep(current, -1);
      prev.addEventListener("click", () => {
        stepDay(-1);
      });
      const next = el("button", "proto-step", "következő nap →");
      next.type = "button";
      next.dataset["dir"] = "1";
      next.disabled = !canStep(current, 1);
      next.addEventListener("click", () => {
        stepDay(1);
      });
      stepRow.append(prev, next);

      const done = el("button", "sheet-done", "kész");
      done.type = "button";
      done.addEventListener("click", closeSheet);

      panel.append(head, input, stepRow, done);
      backdrop.append(panel);
    } else if (variant === "B") {
      const panel = el("section", "sheet proto-sheet proto-calendar-sheet");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-label", "naptár");

      const sheetHead = el("div", "proto-sheet-head");
      sheetHead.append(el("span", "sheet-label", "dátum"));
      const ma = el("button", "proto-link", "ma");
      ma.type = "button";
      ma.addEventListener("click", () => {
        goToday();
        closeSheet();
      });
      sheetHead.append(ma);

      const head = el("div", "proto-cal-head");
      const prevMonth = el("button", "proto-month-nav", "‹");
      prevMonth.type = "button";
      prevMonth.setAttribute("aria-label", "Előző hónap");
      prevMonth.disabled = !canMoveMonth(-1);
      prevMonth.addEventListener("click", () => moveMonth(-1));
      const nextMonth = el("button", "proto-month-nav", "›");
      nextMonth.type = "button";
      nextMonth.setAttribute("aria-label", "Következő hónap");
      nextMonth.disabled = !canMoveMonth(1);
      nextMonth.addEventListener("click", () => moveMonth(1));
      head.append(
        prevMonth,
        el("div", "proto-month-title", formatMonthYear(calendarKey)),
        nextMonth,
      );

      const weekdays = el("div", "proto-weekdays");
      for (const label of ["H", "K", "Sze", "Cs", "P", "Szo", "V"]) {
        weekdays.append(el("span", "", label));
      }

      const grid = el("div", "proto-cal-grid");
      const [year, month] = parseKey(calendarKey);
      const firstWeekday = new Date(Date.UTC(year, month - 1, 1, 12)).getUTCDay();
      const offset = (firstWeekday + 6) % 7;
      for (let blank = 0; blank < offset; blank += 1) {
        grid.append(el("span", "proto-cal-empty"));
      }
      const today = todayKey();
      for (let day = 1; day <= daysInMonth(year, month); day += 1) {
        const key = keyOf(year, month, day);
        const cell = el("button", "proto-cal-day", String(day));
        cell.type = "button";
        cell.setAttribute("aria-label", formatLongDay(key));
        cell.disabled = key < RANGE_FIRST || key > RANGE_LAST;
        if (key === current) {
          cell.classList.add("is-selected");
          cell.setAttribute("aria-pressed", "true");
        }
        if (key === today) {
          cell.classList.add("is-today");
          cell.setAttribute("aria-current", "date");
        }
        cell.addEventListener("click", () => {
          setDay(key);
          closeSheet();
        });
        grid.append(cell);
      }

      const stepRow = el("div", "proto-step-row");
      const prev = el("button", "proto-step", "← előző nap");
      prev.type = "button";
      prev.dataset["dir"] = "-1";
      prev.disabled = !canStep(current, -1);
      prev.addEventListener("click", () => stepInSheet(-1));
      const next = el("button", "proto-step", "következő nap →");
      next.type = "button";
      next.dataset["dir"] = "1";
      next.disabled = !canStep(current, 1);
      next.addEventListener("click", () => stepInSheet(1));
      stepRow.append(prev, next);

      panel.append(sheetHead, head, weekdays, grid, stepRow);
      backdrop.append(panel);
    } else {
      const panel = el("section", "sheet proto-sheet proto-select-sheet");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-label", "nap");

      const head = el("div", "proto-sheet-head");
      head.append(el("span", "sheet-label", "nap"));
      const ma = el("button", "proto-link", "ma");
      ma.type = "button";
      ma.addEventListener("click", () => {
        goToday();
        closeSheet();
      });
      head.append(ma);

      const bigDate = el("p", "proto-big-date", formatLongDay(current));
      bigDate.id = "proto-big-date";

      const stepRow = el("div", "proto-big-step");
      const prev = el("button", "proto-big-btn", "← előző nap");
      prev.type = "button";
      prev.dataset["dir"] = "-1";
      prev.disabled = !canStep(current, -1);
      prev.addEventListener("click", () => {
        stepDay(-1);
      });
      const next = el("button", "proto-big-btn", "következő nap →");
      next.type = "button";
      next.dataset["dir"] = "1";
      next.disabled = !canStep(current, 1);
      next.addEventListener("click", () => {
        stepDay(1);
      });
      stepRow.append(prev, next);

      const selectRow = el("div", "proto-select-row");
      const [year, month, dayNum] = parseKey(current);
      const yearField = selectField("év", "proto-sel-year");
      for (let y = Number(RANGE_FIRST.slice(0, 4)); y <= Number(RANGE_LAST.slice(0, 4)); y += 1) {
        const option = document.createElement("option");
        option.value = String(y);
        option.textContent = String(y);
        yearField.select.append(option);
      }
      yearField.select.value = String(year);

      const monthField = selectField("hónap", "proto-sel-month");
      MONTH_NAMES.forEach((name, index) => {
        const option = document.createElement("option");
        option.value = String(index + 1);
        option.textContent = name;
        monthField.select.append(option);
      });
      monthField.select.value = String(month);

      const dayField = selectField("nap", "proto-sel-day");
      for (let d = 1; d <= daysInMonth(year, month); d += 1) {
        const option = document.createElement("option");
        option.value = String(d);
        option.textContent = String(d);
        dayField.select.append(option);
      }
      dayField.select.value = String(dayNum);

      const onSelectChange = (): void => {
        const y = Number(yearField.select.value);
        const m = Number(monthField.select.value);
        const maxDay = daysInMonth(y, m);
        const requestedDay = Number(dayField.select.value);
        const d = Math.min(Number.isFinite(requestedDay) ? requestedDay : 1, maxDay);
        setDay(keyOf(y, m, d));
      };
      yearField.select.addEventListener("change", onSelectChange);
      monthField.select.addEventListener("change", onSelectChange);
      dayField.select.addEventListener("change", onSelectChange);

      selectRow.append(yearField.label, monthField.label, dayField.label);

      const done = el("button", "sheet-done", "kész");
      done.type = "button";
      done.addEventListener("click", closeSheet);

      panel.append(head, bigDate, stepRow, selectRow, done);
      backdrop.append(panel);
    }

    sheetHost.append(backdrop);
    paintSheetLive();
  };

  const canMoveMonth = (delta: number): boolean => {
    const [year, month] = parseKey(calendarKey);
    const next = new Date(Date.UTC(year, month - 1 + delta, 1, 12));
    const nextKey = keyOf(next.getUTCFullYear(), next.getUTCMonth() + 1, 1);
    return nextKey >= `${RANGE_FIRST.slice(0, 7)}-01` && nextKey <= `${RANGE_LAST.slice(0, 7)}-01`;
  };

  const moveMonth = (delta: number): void => {
    if (!canMoveMonth(delta)) return;
    const [year, month] = parseKey(calendarKey);
    const next = new Date(Date.UTC(year, month - 1 + delta, 1, 12));
    calendarKey = keyOf(next.getUTCFullYear(), next.getUTCMonth() + 1, 1);
    renderSheet();
  };

  function selectField(
    labelText: string,
    id: string,
  ): { label: HTMLElement; select: HTMLSelectElement } {
    const label = el("label", "proto-select-field");
    label.append(el("span", "", labelText));
    const select = document.createElement("select");
    select.id = id;
    label.append(select);
    return { label, select };
  }

  const paintSheetLive = (): void => {
    if (!sheetOpen) return;
    const ma = sheetHost.querySelector<HTMLButtonElement>(".proto-link");
    if (ma !== null) {
      ma.disabled = current === todayKey();
    }
    if (variant === "B") {
      for (const button of Array.from(
        sheetHost.querySelectorAll<HTMLButtonElement>(".proto-step"),
      )) {
        const dir = Number(button.dataset["dir"]);
        button.disabled = !canStep(current, dir);
      }
      return;
    }
    if (variant === "A") {
      const input = sheetHost.querySelector<HTMLInputElement>(".proto-native-date");
      if (input !== null) input.value = current;
      for (const button of Array.from(
        sheetHost.querySelectorAll<HTMLButtonElement>(".proto-step"),
      )) {
        const dir = Number(button.dataset["dir"]);
        button.disabled = !canStep(current, dir);
      }
      return;
    }
    if (variant === "C") {
      const bigDate = sheetHost.querySelector<HTMLElement>("#proto-big-date");
      if (bigDate !== null) bigDate.textContent = formatLongDay(current);
      for (const button of Array.from(
        sheetHost.querySelectorAll<HTMLButtonElement>(".proto-big-btn"),
      )) {
        const dir = Number(button.dataset["dir"]);
        button.disabled = !canStep(current, dir);
      }
      const [year, month, dayNum] = parseKey(current);
      const yearSelect = sheetHost.querySelector<HTMLSelectElement>("#proto-sel-year");
      const monthSelect = sheetHost.querySelector<HTMLSelectElement>("#proto-sel-month");
      const daySelect = sheetHost.querySelector<HTMLSelectElement>("#proto-sel-day");
      if (yearSelect === null || monthSelect === null || daySelect === null) return;
      yearSelect.value = String(year);
      monthSelect.value = String(month);
      const maxDay = daysInMonth(year, month);
      if (daySelect.options.length !== maxDay) {
        daySelect.replaceChildren();
        for (let d = 1; d <= maxDay; d += 1) {
          const option = document.createElement("option");
          option.value = String(d);
          option.textContent = String(d);
          daySelect.append(option);
        }
      }
      daySelect.value = String(dayNum);
    }
  };

  const renderBar = (): void => {
    const info = VARIANTS.find((item) => item.id === variant) ?? VARIANTS[0];
    if (info === undefined) return;
    barKey.textContent = info.id;
    barName.textContent = ` · ${info.name}`;
    barNote.textContent = info.note;
    const status = current === todayKey() ? "ma" : "másik nap";
    barState.textContent = `nap: ${formatLongDay(current)} · ${status}${
      viewReading === null ? "" : " · olvasmány megnyitva"
    }`;
  };

  function render(): void {
    paintClockChrome();
    paintSheetLive();
    renderBar();
  }

  // ---------- variant switcher and keys ----------

  function setVariant(next: VariantId): void {
    if (next === variant) return;
    variant = next;
    closeSheet();
    closeReading();
    const url = new URL(window.location.href);
    url.searchParams.set("prototype", "away-day");
    url.searchParams.set("variant", variant);
    window.history.replaceState(null, "", url);
    render();
    setBarHeight();
  }

  function cycleVariant(delta: number): void {
    const index = VARIANTS.findIndex((item) => item.id === variant);
    const next = VARIANTS[(index + delta + VARIANTS.length) % VARIANTS.length];
    if (next !== undefined) setVariant(next.id);
  }

  prevVariant.addEventListener("click", () => cycleVariant(-1));
  nextVariant.addEventListener("click", () => cycleVariant(1));
  collapse.addEventListener("click", () => {
    const mini = bar.dataset["mini"] === "true";
    bar.dataset["mini"] = mini ? "false" : "true";
    requestAnimationFrame(setBarHeight);
  });

  window.addEventListener("keydown", (event) => {
    const target = event.target as HTMLElement | null;
    const editing =
      target !== null &&
      (target.tagName === "INPUT" ||
        target.tagName === "SELECT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable);
    if (event.key === "Escape") {
      if (sheetOpen) {
        event.preventDefault();
        closeSheet();
      } else if (viewReading !== null) {
        event.preventDefault();
        closeReading();
      }
      return;
    }
    if (editing) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      cycleVariant(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      cycleVariant(1);
    }
  });

  // Reading back-swipe: drag right on the reading screen to reach the clock.
  let readDownX: number | null = null;
  let readDownY: number | null = null;
  readingSection.addEventListener("pointerdown", (event) => {
    if (viewReading === null) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    readDownX = event.clientX;
    readDownY = event.clientY;
  });
  window.addEventListener("pointerup", (event) => {
    if (readDownX === null || readDownY === null || viewReading === null) return;
    const dx = event.clientX - readDownX;
    const dy = event.clientY - readDownY;
    readDownX = null;
    readDownY = null;
    if (dx > 70 && dx > Math.abs(dy)) closeReading();
  });

  // ---------- start ----------

  const tick = (): void => {
    clockEl.textContent = formatClock(new Date());
  };
  window.setInterval(tick, 1000);

  const barObserver = new ResizeObserver(() => setBarHeight());
  barObserver.observe(bar);

  paintTrack();
  loadDay(current);
  render();
  if (params.get("open") === "sheet") openSheet();
  requestAnimationFrame(setBarHeight);
}
