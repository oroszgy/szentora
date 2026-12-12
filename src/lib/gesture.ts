/**
 * The gesture reducer: pointer input in, state and one intent out.
 *
 * Everything here is pure — no DOM, no timers, no clock. The shell feeds it
 * `pointerdown`/`pointermove`/`pointerup`/`pointercancel` and the wall clock it
 * reads itself, and acts on the intent it is handed. That keeps the thresholds
 * (ADR-0003, spec "Gesture") testable without a browser.
 *
 * The long press cannot be noticed by movement alone, so the shell starts a
 * LONG_PRESS_MS timer on `down` and delivers `hold(now)` when it fires. `hold`
 * ignores a press that already moved or that did not start on a long-press
 * surface (the clock's date, or the reading pane's strip).
 *
 * One press follows one axis and keeps it: once a horizontal drag is
 * recognised it can never dim, and once a vertical drag is recognised it can
 * never swipe (ADR-0001: the axes mean different things). A surface that does
 * not dim — the reading body, the feed's top band — ignores a vertical drag
 * and stays pressed, so the page's own scroll can take it and a later
 * horizontal move can still become a swipe (ADR-0011).
 *
 * Intents, and who consumes them:
 *   dim       the shell paints `level` and persists it on release
 *   swipe     the track follows `dx`; `commit` is the 25% release decision (#8).
 *             Its sign says which wing: left to the feed, right to the pane (#15)
 *   longPress opens the settings sheet (#7)
 *   tap       the shell opens the reading line the press started on (#15)
 *   doubleTap the shell toggles the night step
 *
 * On release the reducer reports the gesture's final `dim` or `swipe` intent
 * again, so the shell can persist a dim on `up` without reaching into state.
 */

import { clampLevel, levelAfterDrag } from "./dim";

/** A press becomes a drag once the finger has moved this far. */
export const MOVE_THRESHOLD_PX = 8;

/**
 * How long a still press on a long-press surface must last to open the settings
 * sheet: the clock's date, or the reading pane's strip (#11).
 */
export const LONG_PRESS_MS = 600;

/** The longest gap between two taps that still counts as a double tap. */
export const DOUBLE_TAP_MS = 300;

/** A drag released past this share of the viewport width commits, either way. */
export const SWIPE_COMMIT_FRACTION = 0.25;

export type GestureIntent =
  | { type: "dim"; level: number }
  | { type: "swipe"; dx: number; commit: boolean }
  | { type: "longPress" }
  | { type: "tap" }
  | { type: "doubleTap" };

/** `held` is a press whose long press already fired; release is then silent. */
export type GesturePhase = "idle" | "pressed" | "held" | "dim" | "swipe";

export type GestureState = {
  phase: GesturePhase;
  viewportWidth: number;
  viewportHeight: number;
  startX: number;
  startY: number;
  startLevel: number;
  /** The level this press has reached so far (the starting level while pressed). */
  level: number;
  /** Horizontal delta of the current press, in px (negative is leftwards). */
  dx: number;
  downAt: number;
  /**
   * Whether the press began on a long-press surface: the clock's date or the
   * reading pane's strip (#11).
   */
  onDate: boolean;
  /** Whether a vertical drag may dim; the reading body and the feed's band never dim (ADR-0011). */
  dimAllowed: boolean;
  /** Release time of the last unpaired tap, for double-tap pairing. */
  lastTapUpAt: number | null;
};

export type GestureResult = { state: GestureState; intent: GestureIntent | null };

/**
 * The state before the first press. The viewport is measured once per launch
 * and carried by the state; the app is portrait-locked, so it cannot change
 * under a gesture.
 */
export function initialGestureState(viewportWidth: number, viewportHeight: number): GestureState {
  return {
    phase: "idle",
    viewportWidth,
    viewportHeight,
    startX: 0,
    startY: 0,
    startLevel: 0,
    level: 0,
    dx: 0,
    downAt: 0,
    onDate: false,
    dimAllowed: true,
    lastTapUpAt: null,
  };
}

/** A press begins. A press arriving while one is unfinished replaces it. */
export function down(
  state: GestureState,
  startX: number,
  startY: number,
  startLevel: number,
  onDate: boolean,
  now: number,
  dimAllowed = true,
): GestureResult {
  const level = clampLevel(startLevel);
  return {
    state: {
      ...state,
      phase: "pressed",
      startX,
      startY,
      startLevel: level,
      level,
      dx: 0,
      downAt: now,
      onDate,
      dimAllowed,
    },
    intent: null,
  };
}

/**
 * The finger moved. Below MOVE_THRESHOLD_PX it is still a press; at or past it
 * the press locks onto an axis, and only a vertical drag yields a dim level.
 */
export function move(state: GestureState, x: number, y: number): GestureResult {
  if (state.phase === "idle" || state.phase === "held") return { state, intent: null };

  const dx = x - state.startX;
  const dy = y - state.startY;

  if (state.phase === "pressed") {
    if (Math.hypot(dx, dy) < MOVE_THRESHOLD_PX) return { state, intent: null };
    if (Math.abs(dx) > Math.abs(dy)) {
      return {
        state: { ...state, phase: "swipe", dx },
        intent: { type: "swipe", dx, commit: false },
      };
    }
    if (!state.dimAllowed) return { state, intent: null };
    const level = levelAfterDrag(state.startLevel, dy, state.viewportHeight);
    return {
      state: { ...state, phase: "dim", level },
      intent: { type: "dim", level },
    };
  }

  if (state.phase === "dim") {
    const level = levelAfterDrag(state.startLevel, dy, state.viewportHeight);
    return { state: { ...state, level }, intent: { type: "dim", level } };
  }

  return {
    state: { ...state, dx },
    intent: { type: "swipe", dx, commit: false },
  };
}

/**
 * The finger lifted. A press that never moved is a tap, or the second half of a
 * double tap when the previous tap's release was at most DOUBLE_TAP_MS ago.
 * A dim or swipe drag reports its final intent with the commit decision.
 */
export function up(state: GestureState, now: number): GestureResult {
  if (state.phase === "pressed") {
    const previousTap = state.lastTapUpAt;
    if (previousTap !== null && now - previousTap <= DOUBLE_TAP_MS) {
      return {
        state: { ...state, phase: "idle", lastTapUpAt: null },
        intent: { type: "doubleTap" },
      };
    }
    return {
      state: { ...state, phase: "idle", lastTapUpAt: now },
      intent: { type: "tap" },
    };
  }

  if (state.phase === "dim") {
    return {
      state: { ...state, phase: "idle", lastTapUpAt: null },
      intent: { type: "dim", level: state.level },
    };
  }

  if (state.phase === "swipe") {
    // Either direction can commit past the threshold: leftwards to the feed,
    // rightwards to the reading pane (#15). The feed owns its own touches, so
    // there is no swipe back from it.
    const commit =
      state.viewportWidth > 0 && Math.abs(state.dx) >= state.viewportWidth * SWIPE_COMMIT_FRACTION;
    return {
      state: { ...state, phase: "idle", lastTapUpAt: null },
      intent: { type: "swipe", dx: state.dx, commit },
    };
  }

  return { state: { ...state, phase: "idle" }, intent: null };
}

/**
 * The shell's long-press timer fired. It only lands while the press is still
 * still, it started on a long-press surface, and LONG_PRESS_MS has really
 * passed. A held press is not a tap, so release produces nothing.
 */
export function hold(state: GestureState, now: number): GestureResult {
  if (state.phase !== "pressed" || !state.onDate) return { state, intent: null };
  if (now - state.downAt < LONG_PRESS_MS) return { state, intent: null };
  return {
    state: { ...state, phase: "held", lastTapUpAt: null },
    intent: { type: "longPress" },
  };
}

/** The pointer was cancelled and no release intent should be produced. */
export function cancel(state: GestureState): GestureResult {
  return { state: { ...state, phase: "idle", dx: 0 }, intent: null };
}
