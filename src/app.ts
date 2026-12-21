import { ADORATION_VIDEO_ID, ADORATION_WATCH_URL } from "./config";
import { adorationEmbedUrl, adorationView } from "./lib/adoration";
import * as dim from "./lib/dim";
import * as gesture from "./lib/gesture";
import type { GestureIntent, GestureResult } from "./lib/gesture";
import { HINT_SEEN_VALUE, HINT_STORAGE_KEY, parseHintSeen } from "./lib/hint";
import { currentReading, foregroundEntersNewDay, hasDateTail, type HeldRun } from "./lib/pane";
import {
  breakStyle,
  chosenDayKey,
  DAY_STORAGE_KEY,
  displayedDay,
  displayedDayKey,
  nextDayState,
  normalizeDay,
  parseStoredDay,
  penanceLabel,
  readingsMessage,
  readingsUrl,
  serializeDay,
  startDayState,
  type Day,
  type DayEvent,
  type DaySource,
  type DayState,
  type Reading,
} from "./lib/readings";
import { readingBlocks, type InlineNode } from "./lib/sanitize";
import * as settings from "./lib/settings";
import { SETTLE_SPRING, settleTransition } from "./lib/spring";
import { formatClock, formatHungarianDate, formatShortDay, liturgicalDateKey } from "./lib/time";
import {
  CLOCK,
  commitStop,
  dragTrackDx,
  restingDx,
  trackOffset,
  type TrackStop,
} from "./lib/track";
import { createWakeLockKeeper } from "./lib/wake-lock";
import { mountSheet } from "./sheet";

const TICK_MS = 5_000;

/** One readings attempt may not hang forever; a timed-out attempt counts as failed (ADR-0002). */
const FETCH_TIMEOUT_MS = 8_000;

/**
 * The settle between the screens: a damped spring, generated once as a CSS
 * easing. A browser without `linear()` would drop the whole declaration and
 * jump, so it gets the plain slide instead (ADR-0012). Reduced motion drops
 * either one in the stylesheet.
 */
const TRACK_TRANSITION = CSS.supports("transition-timing-function", "linear(0, 1)")
  ? settleTransition(SETTLE_SPRING)
  : "transform 240ms ease";

/** The iframe's Hungarian accessible name (ADR-0005). */
const ADORATION_FRAME_TITLE = "Élő szentségimádás – EWTN";

/**
 * localStorage can be absent or throw (private mode); the app works without it.
 */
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
 * One generated reading screen and the pieces the shell paints into it. The
 * screen carries its own reading, so its header and its text never depend on
 * the clock's current day (#14, ADR-0010).
 */
type ReadingScreen = {
  /** Where the screen sits in the run, counted from the gospel as 1 (ADR-0013). */
  index: number;
  reading: Reading;
  section: HTMLElement;
  strip: HTMLElement;
  kind: HTMLElement;
  ref: HTMLElement;
  stale: HTMLElement;
  hint: HTMLElement;
  body: HTMLElement;
  fade: HTMLElement;
};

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
  const penanceLine = document.querySelector<HTMLElement>("#penance");
  const readings = document.querySelector<HTMLElement>("#readings");
  const clockScreen = document.querySelector<HTMLElement>("#clock-screen");
  const wakeHint = document.querySelector<HTMLElement>("#wake-hint");
  const dimLayer = document.querySelector<HTMLElement>("#dim-layer");
  const track = document.querySelector<HTMLElement>("#track");
  const readingTemplate = document.querySelector<HTMLTemplateElement>("#reading-screen-template");
  const feed = document.querySelector<HTMLElement>("#adoration-feed");
  const offlineBox = document.querySelector<HTMLElement>("#adoration-offline");
  const watchLink = document.querySelector<HTMLAnchorElement>("#adoration-watch-link");
  const adorationSwipe = document.querySelector<HTMLElement>("#adoration-swipe");
  const adorationHint = document.querySelector<HTMLElement>("#adoration-hint");
  const feedClock = document.querySelector<HTMLElement>("#adoration-clock");
  const feedDate = document.querySelector<HTMLElement>("#adoration-date");
  const sheetHost = document.querySelector<HTMLElement>("#sheet-host");
  if (
    clock === null ||
    date === null ||
    penanceLine === null ||
    readings === null ||
    clockScreen === null ||
    wakeHint === null ||
    dimLayer === null ||
    track === null ||
    readingTemplate === null ||
    feed === null ||
    offlineBox === null ||
    watchLink === null ||
    adorationSwipe === null ||
    adorationHint === null ||
    feedClock === null ||
    feedDate === null ||
    sheetHost === null
  ) {
    throw new Error("clock markup missing");
  }

  let appSettings = settings.parseSettings(readStorage(settings.SETTINGS_STORAGE_KEY));
  let level = dim.parseLevel(readStorage(dim.DIM_STORAGE_KEY));
  let hintSeen = parseHintSeen(readStorage(HINT_STORAGE_KEY));
  let gestureState = gesture.initialGestureState(window.innerWidth, window.innerHeight);
  let stop: TrackStop = CLOCK;
  let feedMounted = false;

  /**
   * The reading run: the day the clock was painting when the run opened, its
   * readings in the app's order, and the screen the reader is on. It is a
   * value, not a lookup into the clock's current day: a date change never
   * re-keys it (#14, ADR-0010). Reaching the clock drops it.
   */
  let run: HeldRun | null = null;

  /** The generated reading screens, one per reading, in the run's order (ADR-0013). */
  let screens: ReadingScreen[] = [];

  /** The day `screens` were built from; a different day or none means they are stale. */
  let screensDay: Day | null = null;

  /** Which surface owns the press: the clock, a screen's strip or body, the feed's top band. */
  type GestureSurface = "clock" | "strip" | "body" | "band";
  let gestureSurface: GestureSurface = "clock";

  /** The line the current press started on, by its place in the day's readings (#15). */
  let pressedReading: number | null = null;

  /** One rendered line and the reading's place in the day; the DOM keeps only the ref. */
  const readingItems = new WeakMap<HTMLElement, number>();

  // The inline script in index.html painted this same remembered level before
  // first paint; painting it again keeps the app's copy and the veil in step.
  const paintLevel = (next: number): void => {
    level = dim.clampLevel(next);
    dimLayer.style.opacity = String(level);
  };
  const rememberLevel = (): void => writeStorage(dim.DIM_STORAGE_KEY, String(level));
  paintLevel(level);

  /**
   * The one-time back-swipe hint on both wings (ADR-0011). One flag serves
   * both: whichever wing is left by a drag teaches that the clock is a drag
   * away, and neither hint returns. The reading's hint lives on the gospel
   * screen alone, where a rightward drag reaches the clock in one gesture
   * (ADR-0013).
   */
  const paintHints = (): void => {
    adorationHint.hidden = hintSeen;
    for (const screen of screens) screen.hint.hidden = hintSeen || screen.index !== 1;
  };
  const markHintSeen = (): void => {
    if (hintSeen) return;
    hintSeen = true;
    writeStorage(HINT_STORAGE_KEY, HINT_SEEN_VALUE);
    paintHints();
  };
  paintHints();

  /**
   * Put the track `dx` px from the clock: positive reveals the adoration
   * screen, negative the reading run (ADR-0013). The adoration screen is the
   * first section in the markup, so the clock is the second child and one
   * viewport width of base offset keeps it in view at dx 0. With `animate`
   * false the track follows the finger; a commit or a snap-back settles it with
   * the spring (ADR-0012).
   */
  const paintTrack = (dx: number, animate: boolean): void => {
    track.style.transition = animate ? TRACK_TRANSITION : "none";
    track.style.transform = `translateX(${trackOffset(dx, window.innerWidth)}px)`;
  };

  /** Where the track rests, measured from the clock, for the committed stop. */
  const restingTrackDx = (): number => restingDx(stop, window.innerWidth);

  /** The fallback is the feed's stand-in: never shown on the clock or while mounted. */
  const paintAdoration = (): void => {
    offlineBox.hidden = stop.kind !== "adoration" || feedMounted;
  };

  /**
   * Upstream's reading text as DOM (#16). The sanitizer has already decided
   * what survives, so this only turns its tree into nodes: a text node, a
   * `<br>`, or an emphasis element wrapping its children. Nothing upstream
   * text is ever assigned to `innerHTML`.
   */
  const inlineNodes = (nodes: InlineNode[]): DocumentFragment => {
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
  };

  /**
   * One reading's body: one paragraph per `<br>`, or one line per `<br>` in a
   * flattened psalm (#10). Two texts under the one header follow each other
   * with a paragraph gap; a text upstream left empty shows nothing at all
   * rather than an invented line (#16).
   */
  const renderReadingBody = (reading: Reading, body: HTMLElement): void => {
    const flat = breakStyle(reading.kind) === "line";
    const texts: HTMLElement[] = [];

    for (const text of reading.texts) {
      const blocks = readingBlocks(text);
      if (blocks.length === 0) continue;

      const group = document.createElement("div");
      group.className = "reading-text";
      for (const block of blocks) {
        const paragraph = document.createElement("p");
        paragraph.className = flat ? "reading-line" : "reading-p";
        paragraph.append(inlineNodes(block));
        group.append(paragraph);
      }
      texts.push(group);
    }

    body.replaceChildren(...texts);
  };

  /**
   * The fold fade (#13): it says the page continues, and goes when the reader
   * reaches the end. The scroller owns the scroll; this only reads where it is.
   */
  const paintFold = (screen: ReadingScreen): void => {
    const atEnd = screen.body.scrollTop + screen.body.clientHeight >= screen.body.scrollHeight - 4;
    screen.fade.style.opacity = atEnd ? "0" : "1";
  };

  const paintFolds = (): void => {
    for (const screen of screens) paintFold(screen);
  };

  window.addEventListener("resize", paintFolds);
  // A swapped-in font changes the page's height, and with it where the fold is.
  document.fonts?.addEventListener("loadingdone", paintFolds);

  /**
   * Every screen's header line: the clock's voice (#10), plus the held day's
   * own year-bearing short date whenever that day is not Budapest today
   * (#14, ADR-0014). The tail is derived from the screens' day, never from the
   * clock's current day or from a failed fetch, so it appears within one tick
   * of midnight and goes with the readings it names.
   */
  const paintReadingChrome = (now: Date): void => {
    const dayKey = run?.dayKey ?? screensDay?.key;
    const tail =
      dayKey !== undefined && hasDateTail(dayKey, now) ? `· ${formatShortDay(dayKey)}` : "";
    for (const screen of screens) {
      screen.kind.textContent = screen.reading.kind;
      screen.ref.textContent = screen.reading.ref;
      screen.stale.textContent = tail;
    }
  };

  /**
   * The run's screens, generated from the template one per reading and always
   * in the day's own order (ADR-0013). A day with no readings has no run to
   * open.
   */
  const removeScreens = (): void => {
    for (const screen of screens) screen.section.remove();
    screens = [];
    screensDay = null;
  };

  const buildScreens = (day: Day): void => {
    for (const screen of screens) screen.section.remove();
    screens = [];
    screensDay = day;

    for (const [offset, reading] of day.readings.entries()) {
      const index = offset + 1;
      const fragment = readingTemplate.content.cloneNode(true) as DocumentFragment;
      const section = fragment.querySelector<HTMLElement>(".reading-screen");
      const strip = fragment.querySelector<HTMLElement>(".reading-strip");
      const kind = fragment.querySelector<HTMLElement>(".reading-kind");
      const ref = fragment.querySelector<HTMLElement>(".reading-ref");
      const stale = fragment.querySelector<HTMLElement>(".reading-stale");
      const hint = fragment.querySelector<HTMLElement>(".reading-hint");
      const body = fragment.querySelector<HTMLElement>(".reading-body");
      const fade = fragment.querySelector<HTMLElement>(".reading-fade");
      if (
        section === null ||
        strip === null ||
        kind === null ||
        ref === null ||
        stale === null ||
        hint === null ||
        body === null ||
        fade === null
      ) {
        throw new Error("reading markup missing");
      }

      section.setAttribute("aria-label", reading.kind);
      const screen: ReadingScreen = {
        index,
        reading,
        section,
        strip,
        kind,
        ref,
        stale,
        hint,
        body,
        fade,
      };
      wireScreen(screen);
      track.append(section);
      screens.push(screen);
      renderReadingBody(reading, body);
    }

    paintReadingChrome(new Date());
    paintHints();
    window.requestAnimationFrame(paintFolds);
  };

  /**
   * The screens a drag or a tap is about to reveal. They are built from the
   * day the clock is painting, and an open run is never rebuilt: a midnight or
   * a refetch must not replace the text the reader is on (ADR-0010). Returns
   * how many reading screens the row holds.
   */
  const ensureScreens = (): number => {
    if (run !== null) return run.readings.length;
    const day = displayedDay(dayState);
    if (day === null) {
      if (screens.length > 0 || screensDay !== null) removeScreens();
      return 0;
    }
    if (day !== screensDay) buildScreens(day);
    return screens.length;
  };

  const showAdoration = (): void => {
    stop = { kind: "adoration" };
    run = null;
    paintTrack(restingTrackDx(), true);
    watchLink.hidden = false;
    syncFeed();
    paintAdoration();
  };

  const showClock = (): void => {
    stop = CLOCK;
    // The run is dropped with its scroll: the next open rebuilds it from the
    // day, so a reading always starts at the top (ADR-0010, ADR-0011).
    run = null;
    screensDay = null;
    paintTrack(restingTrackDx(), true);
    watchLink.hidden = true;
    paintAdoration();
  };

  /**
   * Put the reader on one screen of the run: the gospel from a drag, the
   * tapped line from the clock, the neighbouring reading from a swipe. A run
   * that is already open keeps its day and its screens, so a step never
   * re-keys the text (ADR-0010).
   */
  const showReading = (index: number): void => {
    const held = run;
    const dayKey = held?.dayKey ?? displayedDayKey(dayState);
    const readingsOfRun = held?.readings ?? displayedDay(dayState)?.readings;
    if (dayKey === undefined || readingsOfRun === undefined) {
      paintTrack(restingTrackDx(), true);
      return;
    }
    const reading = currentReading({ dayKey, readings: readingsOfRun, index });
    if (reading === null) {
      paintTrack(restingTrackDx(), true);
      return;
    }

    // Opening from the clock builds the screens from the day being painted.
    if (held === null) ensureScreens();
    run = { dayKey, readings: readingsOfRun, index };
    stop = { kind: "reading", index };
    paintReadingChrome(new Date());
    paintHints();
    paintTrack(restingTrackDx(), true);
    watchLink.hidden = true;
    paintAdoration();

    const screen = screens[index - 1];
    if (held === null && screen !== undefined) {
      window.requestAnimationFrame(() => paintFold(screen));
    }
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
    if (stop.kind === "adoration") mountFeed();
  };

  watchLink.href = ADORATION_WATCH_URL;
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

  const sheet = mountSheet(sheetHost, {
    onNightStep: chooseNightStep,
    onSelectDay: (key) => chooseDay(key),
    onGoToday: () => chooseDay(liturgicalDateKey(new Date())),
  });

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
      case "swipe": {
        // Every screen follows a drag toward its neighbour, giving at its edges
        // rather than stopping dead (ADR-0012). A leftward release moves forward
        // along the row, a rightward one back; a wing's drag can only ever
        // settle on the clock or the neighbouring reading (ADR-0011, ADR-0013).
        if (!persist) {
          paintTrack(dragTrackDx(stop, intent.dx, window.innerWidth, ensureScreens()), false);
          break;
        }
        const next = commitStop(
          stop,
          intent.dx,
          intent.velocity,
          window.innerWidth,
          ensureScreens(),
        );
        if (next === null) {
          paintTrack(restingTrackDx(), true);
        } else if (next.kind === "adoration") {
          showAdoration();
        } else if (next.kind === "clock") {
          markHintSeen();
          showClock();
        } else {
          showReading(next.index);
        }
        break;
      }
      case "doubleTap":
        // The night toggle stays the clock's; a screen's dim is its strip drag (#11).
        if (gestureSurface !== "clock") break;
        paintLevel(dim.toggleNight(level, appSettings.nightStep));
        rememberLevel();
        break;
      case "longPress":
        sheet.open(appSettings.nightStep);
        break;
      case "tap": {
        const index = pressedReading;
        pressedReading = null;
        if (gestureSurface === "clock" && index !== null) showReading(index);
        break;
      }
      case "dateTap":
        sheet.openDay(
          displayedDayKey(dayState),
          liturgicalDateKey(new Date()),
          chosenDayKey(dayState),
        );
        break;
    }
  };

  /**
   * Whether the press began inside the date's hidden hit box: the date text's
   * rendered box, wrapped lines included, expanded toward 44 by 44 pt and
   * clamped to the gap between the time above and the penance line or
   * references below, so no neighbour is ever the date target (ADR-0014).
   */
  const isOnDate = (event: PointerEvent): boolean => {
    const rect = date.getBoundingClientRect();
    const above = clock.getBoundingClientRect();
    const below = (penanceLine.hidden ? readings : penanceLine).getBoundingClientRect();
    const box = gesture.dateHitBox(rect, { aboveBottom: above.bottom, belowTop: below.top });
    return gesture.hitBoxContains(box, event.clientX, event.clientY);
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

  /**
   * The reading line a press started on, by its place in the day's readings.
   * The DOM line shows only the reference, so the rendered list remembers which
   * reading it stands for (#15).
   */
  const readingFromTarget = (event: PointerEvent): number | null => {
    const target = event.target;
    if (!(target instanceof Element)) return null;
    const item = target.closest<HTMLElement>(".reading-item");
    return item === null ? null : (readingItems.get(item) ?? null);
  };

  /**
   * One press starts on one surface: the clock's page, a reading screen's strip
   * or body, or the feed's top band. A clock press inside the date box carries
   * the `date` target. The clock and a strip dim; the date and the strip keep
   * the long press. A body and the band never dim and have no long press, and a
   * body's vertical axis stays the browser's (ADR-0011, #28).
   */
  const beginPress = (event: PointerEvent, surface: GestureSurface, element: HTMLElement): void => {
    if (!event.isPrimary || event.button !== 0) return;
    // While the sheet is open nothing takes a gesture: no dim, no double tap,
    // no second long press. The slider's own touches never reach here.
    if (sheet.isOpen()) return;
    // Capture keeps the drag alive past the edge of the surface. It throws when
    // the pointer is already gone, which must not lose the press.
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // Without capture the drag still works inside the surface's bounds.
    }
    gestureSurface = surface;
    const startTarget: gesture.GestureStartTarget =
      surface === "clock" && isOnDate(event) ? "date" : surface;
    const longPressSurface = gesture.isLongPressSurface(startTarget);
    const dimAllowed = surface === "clock" || surface === "strip";
    pressedReading = surface === "clock" ? readingFromTarget(event) : null;
    apply(
      gesture.down(
        gestureState,
        event.clientX,
        event.clientY,
        level,
        startTarget,
        performance.now(),
        dimAllowed,
      ),
    );
    if (!longPressSurface) return;
    longPressTimer = window.setTimeout(() => {
      longPressTimer = null;
      apply(gesture.hold(gestureState, performance.now()));
    }, gesture.LONG_PRESS_MS);
  };

  const movePress = (event: PointerEvent): void => {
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
  };

  const endPress = (event: PointerEvent): void => {
    if (!event.isPrimary) return;
    stopLongPress();
    if (sheet.isOpen()) {
      // The press that opened the sheet must not reopen it or toggle on release.
      pressedReading = null;
      apply(gesture.cancel(gestureState));
      return;
    }
    apply(gesture.up(gestureState, performance.now()), true);
    pressedReading = null;
  };

  const cancelPress = (event: PointerEvent): void => {
    if (!event.isPrimary) return;
    stopLongPress();
    pressedReading = null;
    apply(gesture.cancel(gestureState));
    // A cancelled drag leaves the track part-way; settle it on the current screen.
    paintTrack(restingTrackDx(), true);
  };

  /** A generated reading screen takes its own gestures: the strip dims, the body scrolls. */
  function wireScreen(screen: ReadingScreen): void {
    screen.body.addEventListener("scroll", () => paintFold(screen), { passive: true });

    screen.strip.addEventListener("pointerdown", (event) =>
      beginPress(event, "strip", screen.strip),
    );
    screen.strip.addEventListener("pointermove", movePress);
    screen.strip.addEventListener("pointerup", endPress);
    screen.strip.addEventListener("pointercancel", cancelPress);

    screen.body.addEventListener("pointerdown", (event) => beginPress(event, "body", screen.body));
    screen.body.addEventListener("pointermove", movePress);
    screen.body.addEventListener("pointerup", endPress);
    screen.body.addEventListener("pointercancel", cancelPress);
  }

  clockScreen.addEventListener("pointerdown", (event) => beginPress(event, "clock", clockScreen));
  clockScreen.addEventListener("pointermove", movePress);
  clockScreen.addEventListener("pointerup", endPress);
  clockScreen.addEventListener("pointercancel", cancelPress);

  adorationSwipe.addEventListener("pointerdown", (event) =>
    beginPress(event, "band", adorationSwipe),
  );
  adorationSwipe.addEventListener("pointermove", movePress);
  adorationSwipe.addEventListener("pointerup", endPress);
  adorationSwipe.addEventListener("pointercancel", cancelPress);

  // The viewport width sets both the drag span and the track's far edge. Refresh
  // it while no press is live; the app is portrait-locked, so this only settles
  // the first layout.
  window.addEventListener("resize", () => {
    if (gestureState.phase !== "idle") return;
    gestureState = gesture.initialGestureState(window.innerWidth, window.innerHeight);
    paintTrack(restingTrackDx(), false);
  });

  /**
   * The clock's date line: the shown day's own full Hungarian date formatted
   * from its Budapest day key, for today and a stale or chosen day alike
   * (ADR-0014). The clock's stale tail is retired: a failed midnight keeps the
   * old day's own date, which already names it.
   */
  const paintDate = (): void => {
    date.textContent = formatHungarianDate(displayedDayKey(dayState));
  };

  const paintTime = (): void => {
    const now = new Date();
    const time = formatClock(now);
    clock.textContent = time;
    feedClock.textContent = time;
    // The feed's overlay keeps today's Budapest day while the clock shows a
    // chosen or stale day, and ticks on its own (ADR-0014).
    feedDate.textContent = formatHungarianDate(liturgicalDateKey(now));
    paintDate();
  };

  const renderMessage = (text: string): void => {
    const message = document.createElement("p");
    message.className = "readings-empty";
    message.textContent = text;
    readings.replaceChildren(message);
  };

  const renderDay = (day: Day): void => {
    const list = document.createElement("ul");
    list.className = "reading-list";
    day.readings.forEach((reading, index) => {
      const item = document.createElement("li");
      item.className = "reading-item";
      item.textContent = reading.ref;
      readingItems.set(item, index + 1);
      list.append(item);
    });
    readings.replaceChildren(list);
  };

  /**
   * The one place the readings region is written. Story 20: a cold start with
   * nothing stored and a fetch still in flight leaves the region empty; the
   * empty line appears only for a day that really has no readings, or a failure
   * that left nothing behind. A painted day always wins.
   */
  const paintReadings = (): void => {
    const shown = displayedDay(dayState);
    // ADR-0008: the day's penance is one line under the date, or nothing.
    const penance = shown === null ? null : penanceLabel(shown.penance);
    penanceLine.hidden = penance === null;
    penanceLine.textContent = penance ?? "";

    const message = readingsMessage(dayState);
    if (message !== null) {
      renderMessage(message);
    } else if (shown !== null) {
      renderDay(shown);
    } else {
      readings.replaceChildren();
    }

    // The run's screens follow the day the clock paints, unless the reader is
    // on one of them (ADR-0010).
    if (run === null) ensureScreens();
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

  /** The Budapest day the app last observed while in front; foreground entry compares against it. */
  let observedDayKey = dayState.key;

  /**
   * Choose the day the clock shows (a grid day, a step, or `ma` for today).
   * The state machine switches immediately: the date line moves at once, the
   * old penance and references clear and a chosen day says `betöltés…` until
   * its file lands (ADR-0014). Stepping inside the open sheet also refreshes
   * its selection.
   */
  const chooseDay = (key: string): void => {
    dispatchDay({ type: "choose", key, now: Date.now() });
  };

  const dispatchDay = (event: DayEvent): void => {
    const beforePainted = displayedDay(dayState);
    const beforeDisplayedKey = displayedDayKey(dayState);
    const beforeMessage = readingsMessage(dayState);
    const beforeTodayShown = dayState.shown;
    const transition = nextDayState(dayState, event);
    dayState = transition.state;

    const afterPainted = displayedDay(dayState);
    const afterMessage = readingsMessage(dayState);
    if (afterPainted !== beforePainted || afterMessage !== beforeMessage) {
      paintReadings();
    }
    // The shown day key drives the date line, whether today moved or a chosen
    // day was picked or stepped.
    if (displayedDayKey(dayState) !== beforeDisplayedKey) paintDate();
    // Only today's normalised day is ever persisted (ADR-0014), even while a
    // chosen day is what the clock paints.
    if (dayState.shown !== beforeTodayShown && dayState.shown !== null) {
      writeStorage(DAY_STORAGE_KEY, serializeDay(dayState.shown));
    }
    if (transition.fetch) void fetchDay(dayState.key, "today");
    if (transition.fetchChosen && dayState.chosen.key !== null) {
      void fetchDay(dayState.chosen.key, "chosen");
    }
    sheet.syncDay(displayedDayKey(dayState), liturgicalDateKey(new Date()), chosenDayKey(dayState));
  };

  const fetchDay = async (key: string, source: DaySource): Promise<void> => {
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
      dispatchDay({ type: "loaded", day: normalizeDay(raw, key), now: Date.now(), source });
    } catch {
      dispatchDay({ type: "failed", key, now: Date.now(), source });
    } finally {
      window.clearTimeout(timeout);
    }
  };

  /** The clock's own tick: paint the time, then let midnight and the retry check. */
  const tick = (): void => {
    const now = new Date();
    const dayKey = liturgicalDateKey(now);
    // A timer that fires while hidden is not the app observing the new day:
    // returning to the foreground into that day is still an entry.
    if (document.visibilityState === "visible") observedDayKey = dayKey;
    paintTime();
    // A held run is not re-rendered at midnight, but its date tail is a fact
    // about the day and appears within one tick (#14).
    if (stop.kind === "reading") paintReadingChrome(now);
    dispatchDay({ type: "tick", key: dayKey, now: now.getTime() });
  };

  // The remembered day is painted before any fetch, so an offline launch is
  // instant and still tells what to read. With nothing remembered the region
  // stays empty: the first fetch is in flight, not a result (story 20).
  paintReadings();
  paintTrack(restingTrackDx(), false);

  tick();
  window.setInterval(tick, TICK_MS);

  // ADR-0004: hold the screen awake while the app is in front. The browser
  // drops the lock when the app backgrounds, so every return to the foreground
  // asks again. On iOS the permission is granted only inside a user gesture, so
  // this first request, made while the page loads, is refused; the gesture
  // listeners below are what actually wins the lock, and the one line the clock
  // shows for it asks the user to make one. Everything else stays invisible
  // (ADR-0008): a missing API, a refusal or a system release costs only the lock.
  const wakeLockApi = navigator.wakeLock;
  const wakeLock = createWakeLockKeeper(
    typeof wakeLockApi?.request === "function"
      ? (type: "screen") => wakeLockApi.request(type)
      : undefined,
  );

  wakeLock.onChange((needsGesture) => {
    wakeHint.hidden = !needsGesture;
  });

  // Every gesture asks, cheaply: the first one is the only chance to be granted
  // and a later one recovers a lock the system dropped without a foreground
  // return. A capture listener on the window sees the app's own surfaces; a
  // touch inside the feed's iframe never reaches it, and does not need to.
  const requestWakeLock = (): void => {
    void wakeLock.acquire();
  };
  for (const type of ["pointerdown", "keydown", "click"] as const) {
    window.addEventListener(type, requestWakeLock, { capture: true, passive: true });
  }

  // A foreground return has three jobs: a night left open is corrected
  // (ADR-0002), the browser's dropped wake lock is asked for again (ADR-0004),
  // and a return into a new Budapest day lands on today's clock, dropping any
  // chosen day and held run (#31, ADR-0014). A return inside the same Budapest
  // day leaves the chosen day and open reading and scroll exactly where they
  // were — never decided by the held day's key, which on a chosen day differs
  // from today.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const now = new Date();
    const dayKey = liturgicalDateKey(now);
    const entersNewDay = foregroundEntersNewDay(observedDayKey, now);
    const lastObservedDayKey = observedDayKey;
    observedDayKey = dayKey;
    if (entersNewDay) showClock();
    dispatchDay({
      type: "visible",
      key: dayKey,
      now: now.getTime(),
      observedKey: lastObservedDayKey,
    });
    paintTime();
    requestWakeLock();
  });
  requestWakeLock();
}
