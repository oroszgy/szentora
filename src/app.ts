import * as dim from "./lib/dim";
import * as gesture from "./lib/gesture";
import type { GestureIntent, GestureResult } from "./lib/gesture";
import {
  colorToken,
  DAY_STORAGE_KEY,
  nextDayState,
  normalizeDay,
  parseStoredDay,
  readingsUrl,
  serializeDay,
  startDayState,
  type Day,
  type DayState,
  type Event as DayEvent,
} from "./lib/readings";
import * as settings from "./lib/settings";
import { formatClock, formatHungarianDate, liturgicalDateKey } from "./lib/time";
import { wakeLockHint, type WakeLockStatus } from "./lib/wakelock";
import { mountSheet } from "./sheet";

const TICK_MS = 5_000;

const EMPTY_READINGS = "A mai olvasmányok nem érhetők el.";

/** localStorage can be absent or throw (private mode); the app works without it. */
function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // A failed write only costs the level across relaunches.
  }
}

/**
 * The clock shell. It paints the time and date synchronously, paints the day
 * remembered from an earlier launch before touching the network, then lets the
 * fetch policy in `readings` decide when the Budapest day must be fetched. A
 * failed fetch never touches the clock or the readings already shown; the
 * policy retries within the hour, at midnight and when the app returns.
 */
export function startApp(): void {
  const clock = document.querySelector<HTMLElement>("#clock");
  const date = document.querySelector<HTMLElement>("#date");
  const readings = document.querySelector<HTMLElement>("#readings");
  const colourDot = document.querySelector<HTMLElement>("#liturgical-colour");
  const clockScreen = document.querySelector<HTMLElement>("#clock-screen");
  const dimLayer = document.querySelector<HTMLElement>("#dim-layer");
  const wakeLockHintEl = document.querySelector<HTMLElement>("#wakelock-hint");
  const sheetHost = document.querySelector<HTMLElement>("#sheet-host");
  const credit = document.querySelector<HTMLElement>(".credit");
  if (
    clock === null ||
    date === null ||
    readings === null ||
    colourDot === null ||
    clockScreen === null ||
    dimLayer === null ||
    wakeLockHintEl === null ||
    sheetHost === null
  ) {
    throw new Error("clock markup missing");
  }

  // The clock captures the pointer for its dim drag, which would retarget a tap
  // on the credit link. A press on the credit is a link tap, not a gesture.
  credit?.addEventListener("pointerdown", (event) => event.stopPropagation());

  let appSettings = settings.parseSettings(readStorage(settings.SETTINGS_STORAGE_KEY));
  let level = dim.parseLevel(readStorage(dim.DIM_STORAGE_KEY));
  let gestureState = gesture.initialGestureState(window.innerWidth, window.innerHeight);

  // The inline script in index.html painted this same remembered level before
  // first paint; painting it again keeps the app's copy and the veil in step.
  const paintLevel = (next: number): void => {
    level = dim.clampLevel(next);
    dimLayer.style.opacity = String(level);
  };
  const rememberLevel = (): void => writeStorage(dim.DIM_STORAGE_KEY, String(level));
  paintLevel(level);

  /**
   * The sheet writes its value through here, so the next double tap and the
   * next launch both use the chosen step instead of the launch-time copy.
   */
  const chooseNightStep = (nightStep: number): void => {
    appSettings = { nightStep: settings.clampNightStep(nightStep) };
    writeStorage(settings.SETTINGS_STORAGE_KEY, settings.serializeSettings(appSettings));
  };

  const sheet = mountSheet(sheetHost, { onNightStep: chooseNightStep });

  /**
   * Act on one reducer result. `persist` is true on release, so a drag writes
   * localStorage once instead of on every move.
   */
  const apply = (result: GestureResult, persist = false): void => {
    gestureState = result.state;
    const intent: GestureIntent | null = result.intent;
    if (intent === null) return;

    switch (intent.type) {
      case "dim":
        paintLevel(intent.level);
        if (persist) rememberLevel();
        break;
      case "doubleTap":
        paintLevel(dim.toggleNight(level, appSettings.nightStep));
        rememberLevel();
        break;
      case "longPress":
        sheet.open(appSettings.nightStep);
        break;
      default:
        // tap and swipe (#8) have no consumer in this ticket.
        break;
    }
  };

  /** Whether the press began on the date, the only place the long press is heard. */
  const isOnDate = (event: PointerEvent): boolean => {
    const rect = date.getBoundingClientRect();
    return (
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    );
  };

  // The shell's half of the long press: `hold` can only notice that the finger
  // stayed still, so the timer lives here. A drag past MOVE_THRESHOLD_PX or a
  // release on the clock clears it before it can fire.
  let longPressTimer: number | null = null;
  const stopLongPress = (): void => {
    if (longPressTimer === null) return;
    window.clearTimeout(longPressTimer);
    longPressTimer = null;
  };

  clockScreen.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    // While the sheet is open the clock takes no gesture: no dim, no double
    // tap, no second long press. The slider's own touches never reach here.
    if (sheet.isOpen()) return;
    // Capture keeps the drag alive past the edge of the clock screen. It throws
    // when the pointer is already gone, which must not lose the press.
    try {
      clockScreen.setPointerCapture(event.pointerId);
    } catch {
      // Without capture the drag still works inside the screen's bounds.
    }
    const onDate = isOnDate(event);
    apply(
      gesture.down(gestureState, event.clientX, event.clientY, level, onDate, performance.now()),
    );
    if (!onDate) return;
    longPressTimer = window.setTimeout(() => {
      longPressTimer = null;
      apply(gesture.hold(gestureState, performance.now()));
    }, gesture.LONG_PRESS_MS);
  });

  clockScreen.addEventListener("pointermove", (event) => {
    if (!event.isPrimary) return;
    if (sheet.isOpen()) {
      stopLongPress();
      return;
    }
    apply(gesture.move(gestureState, event.clientX, event.clientY, performance.now()));
    // A drift under MOVE_THRESHOLD_PX keeps the press `pressed` — a real finger
    // never stays perfectly still — so the long-press timer must survive it.
    // Only a recognised drag (dim or swipe) clears the timer.
    if (gestureState.phase !== "pressed") stopLongPress();
  });

  clockScreen.addEventListener("pointerup", (event) => {
    if (!event.isPrimary) return;
    stopLongPress();
    if (sheet.isOpen()) {
      // The press that opened the sheet must not reopen it or toggle on release.
      apply(gesture.cancel(gestureState));
      return;
    }
    apply(gesture.up(gestureState, performance.now()), true);
  });

  clockScreen.addEventListener("pointercancel", (event) => {
    if (!event.isPrimary) return;
    stopLongPress();
    apply(gesture.cancel(gestureState));
  });

  // The viewport height sets the drag span. Refresh it while no press is live;
  // the app is portrait-locked, so this only settles the first layout.
  window.addEventListener("resize", () => {
    if (gestureState.phase === "idle") {
      gestureState = gesture.initialGestureState(window.innerWidth, window.innerHeight);
    }
  });

  const renderEmpty = (): void => {
    const message = document.createElement("p");
    message.className = "readings-empty";
    message.textContent = EMPTY_READINGS;
    readings.replaceChildren(message);
  };

  const renderDay = (day: Day): void => {
    colourDot.dataset["token"] = colorToken(day.color);

    if (day.groups.length === 0) {
      renderEmpty();
      return;
    }

    const blocks = day.groups.map((group) => {
      const block = document.createElement("div");
      block.className = "reading-group";

      if (group.title.length > 0) {
        const title = document.createElement("p");
        title.className = "reading-title";
        title.textContent = group.title;
        block.append(title);
      }

      const list = document.createElement("ul");
      list.className = "reading-list";
      for (const reading of group.readings) {
        const item = document.createElement("li");
        item.className = "reading-item";

        const kind = document.createElement("span");
        kind.className = "reading-kind";
        kind.textContent = reading.kind;

        const reference = document.createElement("span");
        reference.className = "reading-ref";
        reference.textContent = reading.ref;

        item.append(kind, " ", reference);
        list.append(item);
      }

      block.append(list);
      return block;
    });

    readings.replaceChildren(...blocks);
  };

  /**
   * The day's fetch policy (ADR-0002). The pure machine decides when an attempt
   * is due; the shell owns the network, the storage and the paint. Painting
   * happens only when `shown` is a new day, so a duplicate load or a failure
   * never re-renders (or blanks) what is on screen.
   */
  let dayState: DayState = startDayState(
    liturgicalDateKey(new Date()),
    parseStoredDay(readStorage(DAY_STORAGE_KEY)),
  );

  const dispatchDay = (event: DayEvent): void => {
    const before = dayState.shown;
    const transition = nextDayState(dayState, event);
    dayState = transition.state;

    if (dayState.shown !== before && dayState.shown !== null) {
      renderDay(dayState.shown);
      writeStorage(DAY_STORAGE_KEY, serializeDay(dayState.shown));
    }
    if (transition.fetch) void fetchDay(dayState.key);
  };

  const fetchDay = async (key: string): Promise<void> => {
    try {
      const response = await fetch(readingsUrl(key));
      if (!response.ok) throw new Error(`readings request failed: ${response.status}`);
      // Upstream answers a day it has not published with a 404 HTML page, so a
      // day only counts once its body parsed as JSON.
      const raw: unknown = await response.json();
      dispatchDay({ type: "loaded", day: normalizeDay(raw, key), now: Date.now() });
    } catch {
      dispatchDay({ type: "failed", key, now: Date.now() });
    }
  };

  /** The clock's own tick: paint the time, then let midnight and the retry check. */
  const tick = (): void => {
    const now = new Date();
    clock.textContent = formatClock(now);
    date.textContent = formatHungarianDate(now);
    dispatchDay({ type: "tick", key: liturgicalDateKey(now), now: now.getTime() });
  };

  // The remembered day is painted before any fetch, so an offline launch is
  // instant and still tells what to read. With nothing remembered, the honest
  // empty line is what shows and what a failure leaves untouched.
  if (dayState.shown !== null) renderDay(dayState.shown);
  else renderEmpty();

  tick();
  window.setInterval(tick, TICK_MS);

  // A night left open is corrected as soon as the app is looked at again.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    dispatchDay({ type: "visible", key: liturgicalDateKey(new Date()), now: Date.now() });
  });

  // ADR-0004: hold the screen awake while the app is in front. The browser
  // drops the lock when the app backgrounds, so every return to the foreground
  // asks again; a missing API, a rejected request or a system release leaves
  // exactly one quiet line under the readings, and a later grant removes it.
  let wakeLockStatus: WakeLockStatus = "unsupported";
  let wakeLockSentinel: WakeLockSentinel | null = null;
  let wakeLockRequestPending = false;

  const paintWakeLockHint = (): void => {
    const hint = wakeLockHint(wakeLockStatus);
    wakeLockHintEl.hidden = hint === null;
    wakeLockHintEl.textContent = hint ?? "";
  };

  const requestWakeLock = async (): Promise<void> => {
    if (wakeLockRequestPending) return;
    if (typeof navigator.wakeLock?.request !== "function") {
      wakeLockStatus = "unsupported";
      paintWakeLockHint();
      return;
    }

    wakeLockRequestPending = true;
    wakeLockStatus = "requesting";
    paintWakeLockHint();
    try {
      // Holding the sentinel in this closure keeps it from being garbage-collected.
      const sentinel = await navigator.wakeLock.request("screen");
      wakeLockSentinel = sentinel;
      wakeLockStatus = "granted";
      paintWakeLockHint();
      sentinel.addEventListener("release", () => {
        if (wakeLockSentinel !== sentinel) return;
        wakeLockSentinel = null;
        wakeLockStatus = "released";
        paintWakeLockHint();
      });
    } catch {
      wakeLockSentinel = null;
      wakeLockStatus = "rejected";
      paintWakeLockHint();
    } finally {
      wakeLockRequestPending = false;
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void requestWakeLock();
  });
  void requestWakeLock();
}
