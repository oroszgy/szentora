import * as dim from "./lib/dim";
import * as gesture from "./lib/gesture";
import type { GestureIntent, GestureResult } from "./lib/gesture";
import * as settings from "./lib/settings";
import { formatClock, formatHungarianDate } from "./lib/time";

const TICK_MS = 5_000;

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

export function startApp(): void {
  const clock = document.querySelector<HTMLElement>("#clock");
  const date = document.querySelector<HTMLElement>("#date");
  const clockScreen = document.querySelector<HTMLElement>("#clock-screen");
  const dimLayer = document.querySelector<HTMLElement>("#dim-layer");
  if (clock === null || date === null || clockScreen === null || dimLayer === null) {
    throw new Error("clock markup missing");
  }

  const appSettings = settings.parseSettings(readStorage(settings.SETTINGS_STORAGE_KEY));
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
      default:
        // tap, longPress (#7) and swipe (#8) have no consumer in this ticket.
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

  clockScreen.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    // Capture keeps the drag alive past the edge of the clock screen. It throws
    // when the pointer is already gone, which must not lose the press.
    try {
      clockScreen.setPointerCapture(event.pointerId);
    } catch {
      // Without capture the drag still works inside the screen's bounds.
    }
    apply(
      gesture.down(
        gestureState,
        event.clientX,
        event.clientY,
        level,
        isOnDate(event),
        performance.now(),
      ),
    );
  });

  clockScreen.addEventListener("pointermove", (event) => {
    if (!event.isPrimary) return;
    apply(gesture.move(gestureState, event.clientX, event.clientY, performance.now()));
  });

  clockScreen.addEventListener("pointerup", (event) => {
    if (!event.isPrimary) return;
    apply(gesture.up(gestureState, performance.now()), true);
  });

  clockScreen.addEventListener("pointercancel", (event) => {
    if (!event.isPrimary) return;
    apply(gesture.cancel(gestureState));
  });

  // The viewport height sets the drag span. Refresh it while no press is live;
  // the app is portrait-locked, so this only settles the first layout.
  window.addEventListener("resize", () => {
    if (gestureState.phase === "idle") {
      gestureState = gesture.initialGestureState(window.innerWidth, window.innerHeight);
    }
  });

  const render = (): void => {
    const now = new Date();
    clock.textContent = formatClock(now);
    date.textContent = formatHungarianDate(now);
  };

  render();
  window.setInterval(render, TICK_MS);
}
