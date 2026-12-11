import { ADORATION_VIDEO_ID, ADORATION_WATCH_URL } from "./config";
import { adorationEmbedUrl, adorationView } from "./lib/adoration";
import * as dim from "./lib/dim";
import * as gesture from "./lib/gesture";
import type { GestureIntent, GestureResult } from "./lib/gesture";
import {
  colorToken,
  DAY_STORAGE_KEY,
  nextDayState,
  normalizeDay,
  parseStoredDay,
  readingsMessage,
  readingsUrl,
  serializeDay,
  startDayState,
  type Day,
  type DayEvent,
  type DayState,
} from "./lib/readings";
import * as settings from "./lib/settings";
import { formatClock, formatHungarianDate, liturgicalDateKey } from "./lib/time";
import { clampTrackDx } from "./lib/track";
import { wakeLockHint, type WakeLockStatus } from "./lib/wakelock";
import { mountSheet } from "./sheet";

const TICK_MS = 5_000;

/** One readings attempt may not hang forever; a timed-out attempt counts as failed (ADR-0002). */
const FETCH_TIMEOUT_MS = 8_000;

/** The slide between the two screens; reduced motion drops it in the stylesheet. */
const TRACK_TRANSITION = "transform 240ms ease";

/** The iframe's Hungarian accessible name (ADR-0005). */
const ADORATION_FRAME_TITLE = "Élő szentségimádás – EWTN";

/** The screen the track is committed to. The feed owns its own touches. */
type Screen = "clock" | "adoration";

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
  const track = document.querySelector<HTMLElement>("#track");
  const feed = document.querySelector<HTMLElement>("#adoration-feed");
  const offlineBox = document.querySelector<HTMLElement>("#adoration-offline");
  const watchLink = document.querySelector<HTMLAnchorElement>("#adoration-watch-link");
  const back = document.querySelector<HTMLButtonElement>("#back-control");
  const feedClock = document.querySelector<HTMLElement>("#adoration-clock");
  const feedDate = document.querySelector<HTMLElement>("#adoration-date");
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
    track === null ||
    feed === null ||
    offlineBox === null ||
    watchLink === null ||
    back === null ||
    feedClock === null ||
    feedDate === null ||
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
  let screen: Screen = "clock";
  let feedMounted = false;

  // The inline script in index.html painted this same remembered level before
  // first paint; painting it again keeps the app's copy and the veil in step.
  const paintLevel = (next: number): void => {
    level = dim.clampLevel(next);
    dimLayer.style.opacity = String(level);
  };
  const rememberLevel = (): void => writeStorage(dim.DIM_STORAGE_KEY, String(level));
  paintLevel(level);

  /**
   * Put the track `dx` px from the clock. With `animate` false it tracks the
   * finger with no transition; a commit or a snap-back slides briefly.
   */
  const paintTrack = (dx: number, animate: boolean): void => {
    track.style.transition = animate ? TRACK_TRANSITION : "none";
    track.style.transform = `translateX(${clampTrackDx(dx, window.innerWidth)}px)`;
  };

  /** Where the track rests for the screen it is committed to. */
  const restingTrackDx = (): number => (screen === "adoration" ? -window.innerWidth : 0);

  /** The fallback is the feed's stand-in: never shown on the clock or while mounted. */
  const paintAdoration = (): void => {
    offlineBox.hidden = screen !== "adoration" || feedMounted;
  };

  /**
   * Mount the embed on the first visit and keep it mounted; returning to the
   * clock only translates the track, so the stream is not restarted. Offline
   * there is no iframe at all (ADR-0005).
   */
  const mountFeed = (): void => {
    if (feedMounted || adorationView(navigator.onLine) === "offline") return;
    const frame = document.createElement("iframe");
    frame.src = adorationEmbedUrl(ADORATION_VIDEO_ID);
    frame.title = ADORATION_FRAME_TITLE;
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    feed.append(frame);
    feedMounted = true;
    paintAdoration();
  };

  const unmountFeed = (): void => {
    feed.replaceChildren();
    feedMounted = false;
    paintAdoration();
  };

  /** Keep the screen honest about the network: no network, no iframe. */
  const syncFeed = (): void => {
    if (!navigator.onLine) {
      unmountFeed();
      return;
    }
    if (screen === "adoration") mountFeed();
  };

  const showAdoration = (): void => {
    screen = "adoration";
    paintTrack(restingTrackDx(), true);
    back.hidden = false;
    watchLink.hidden = false;
    syncFeed();
    paintAdoration();
  };

  const showClock = (): void => {
    screen = "clock";
    paintTrack(restingTrackDx(), true);
    back.hidden = true;
    watchLink.hidden = true;
    paintAdoration();
  };

  watchLink.href = ADORATION_WATCH_URL;
  back.addEventListener("click", showClock);
  window.addEventListener("online", syncFeed);
  window.addEventListener("offline", syncFeed);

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
      case "swipe":
        if (!persist) {
          paintTrack(intent.dx, false);
          break;
        }
        // Only release decides the screen; the reducer has already applied the
        // 25% threshold and refused a rightward commit.
        if (intent.commit) showAdoration();
        else paintTrack(0, true);
        break;
      case "doubleTap":
        paintLevel(dim.toggleNight(level, appSettings.nightStep));
        rememberLevel();
        break;
      case "longPress":
        sheet.open(appSettings.nightStep);
        break;
      default:
        // tap has no consumer.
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
    apply(gesture.move(gestureState, event.clientX, event.clientY));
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
    // A cancelled drag leaves the track part-way; settle it on the current screen.
    paintTrack(restingTrackDx(), true);
  });

  // The viewport width sets both the drag span and the track's far edge. Refresh
  // it while no press is live; the app is portrait-locked, so this only settles
  // the first layout.
  window.addEventListener("resize", () => {
    if (gestureState.phase !== "idle") return;
    gestureState = gesture.initialGestureState(window.innerWidth, window.innerHeight);
    paintTrack(restingTrackDx(), false);
  });

  const paintTime = (): void => {
    const now = new Date();
    const time = formatClock(now);
    const longDate = formatHungarianDate(now);
    clock.textContent = time;
    date.textContent = longDate;
    // The feed's overlay rides the same tick; the section itself stays labelled.
    feedClock.textContent = time;
    feedDate.textContent = longDate;
  };

  const renderMessage = (text: string): void => {
    const message = document.createElement("p");
    message.className = "readings-empty";
    message.textContent = text;
    readings.replaceChildren(message);
  };

  const renderDay = (day: Day): void => {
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
   * The one place the readings region is written. Story 20: a cold start with
   * nothing stored and a fetch still in flight leaves the region empty; the
   * empty line appears only for a day that really has no readings, or a failure
   * that left nothing behind. A painted day always wins.
   */
  const paintReadings = (): void => {
    const shown = dayState.shown;
    if (shown !== null) colourDot.dataset["token"] = colorToken(shown.color);

    const message = readingsMessage(dayState);
    if (message !== null) {
      renderMessage(message);
    } else if (shown !== null) {
      renderDay(shown);
    } else {
      readings.replaceChildren();
    }
  };

  /**
   * The day's fetch policy (ADR-0002). The pure machine decides when an attempt
   * is due; the shell owns the network, the storage and the paint. Painting
   * happens only when a new day is shown or the empty line's decision changes,
   * so a duplicate load or a failure never re-renders (or blanks) the screen.
   */
  let dayState: DayState = startDayState(
    liturgicalDateKey(new Date()),
    parseStoredDay(readStorage(DAY_STORAGE_KEY)),
  );

  const dispatchDay = (event: DayEvent): void => {
    const beforeShown = dayState.shown;
    const beforeMessage = readingsMessage(dayState);
    const transition = nextDayState(dayState, event);
    dayState = transition.state;

    if (dayState.shown !== beforeShown || readingsMessage(dayState) !== beforeMessage) {
      paintReadings();
    }
    if (dayState.shown !== beforeShown && dayState.shown !== null) {
      writeStorage(DAY_STORAGE_KEY, serializeDay(dayState.shown));
    }
    if (transition.fetch) void fetchDay(dayState.key);
  };

  const fetchDay = async (key: string): Promise<void> => {
    // A request that never settles must still end the attempt, or `failed` never
    // arms the hourly retry (story 18). Aborting rejects both the fetch and a
    // body read still in flight; the catch turns either into the same failure.
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(readingsUrl(key), { signal: controller.signal });
      if (!response.ok) throw new Error(`readings request failed: ${response.status}`);
      // Upstream answers a day it has not published with a 404 HTML page, so a
      // day only counts once its body parsed as JSON.
      const raw: unknown = await response.json();
      dispatchDay({ type: "loaded", day: normalizeDay(raw, key), now: Date.now() });
    } catch {
      dispatchDay({ type: "failed", key, now: Date.now() });
    } finally {
      window.clearTimeout(timeout);
    }
  };

  /** The clock's own tick: paint the time, then let midnight and the retry check. */
  const tick = (): void => {
    const now = new Date();
    paintTime();
    dispatchDay({ type: "tick", key: liturgicalDateKey(now), now: now.getTime() });
  };

  // The remembered day is painted before any fetch, so an offline launch is
  // instant and still tells what to read. With nothing remembered the region
  // stays empty: the first fetch is in flight, not a result (story 20).
  paintReadings();

  tick();
  window.setInterval(tick, TICK_MS);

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

  // One listener for both jobs a foreground return has to do: a night left open
  // is corrected (ADR-0002) and the browser's dropped wake lock is asked for
  // again (ADR-0004).
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    dispatchDay({ type: "visible", key: liturgicalDateKey(new Date()), now: Date.now() });
    void requestWakeLock();
  });
  void requestWakeLock();
}
