/**
 * The gesture reducer: pointer input in, state and one intent out.
 *
 * Everything here is pure — no DOM, no timers, no clock. The shell feeds it
 * `pointerdown`/`pointermove`/`pointerup`/`pointercancel` and the wall clock it
 * reads itself, and acts on the intent it is handed. That keeps the thresholds
 * (ADR-0003, ADR-0012, spec "Gesture") testable without a browser.
 *
 * The long press cannot be noticed by movement alone, so the shell starts a
 * LONG_PRESS_MS timer on `down` and delivers `hold(now)` when it fires. `hold`
 * ignores a press that already moved or that did not start on a long-press
 * surface (the clock's date, or the reading pane's strip). Every press carries
 * its start target so the date can answer a tap and own the long press without
 * changing the dim/swipe rules of the surface it sits on (#28).
 *
 * One press follows one axis and keeps it: once a horizontal drag is
 * recognised it can never dim, and once a vertical drag is recognised it can
 * never swipe (ADR-0001: the axes mean different things). The lock is iOS's,
 * not a bare comparison: MOVE_THRESHOLD_PX of travel before either axis is
 * decided, then one axis must lead the other by AXIS_LEAD_PX, so a diagonal
 * drift stays undecided and the reading pane's own scroll is never stolen by a
 * twitch. A surface that does not dim — the reading body, the feed's top band —
 * ignores a vertical drag and stays pressed, so the page's own scroll can take
 * it and a later horizontal move can still become a swipe (ADR-0011).
 *
 * A swipe carries the release's speed, not a commit decision: whether the throw
 * lands is the track's call, because the threshold depends on which screen the
 * drag began on (ADR-0012). The speed is measured over the last
 * VELOCITY_WINDOW_MS of samples, so an old slow stretch cannot water down a
 * final flick, and a finger that stopped before lifting reports almost nothing.
 *
 * Intents, and who consumes them:
 *   dim       the shell paints `level` and persists it on release
 *   swipe     the track follows `dx`; `velocity` is px/s, 0 while dragging, and
 *             the release decides which screen it lands on. Its sign says which
 *             wing: left to the feed, right to the pane (#15)
 *   longPress opens the settings sheet (#7)
 *   tap       the shell opens the reading line the press started on (#15)
 *   dateTap   the shell opens the day sheet (#28)
 *   doubleTap the shell toggles the night step
 *
 * On release the reducer reports the gesture's final `dim` or `swipe` intent
 * again, so the shell can persist a dim on `up` without reaching into state.
 */

import { clampLevel, levelAfterDrag } from "./dim";

/** A press becomes a drag once the finger has moved this far — iOS's pan slop. */
export const MOVE_THRESHOLD_PX = 16;

/** How far one axis must lead the other before the press picks it (ADR-0012). */
export const AXIS_LEAD_PX = 6;

/**
 * How long a still press on a long-press surface must last to open the settings
 * sheet: the clock's date, or the reading pane's strip (#11).
 */
export const LONG_PRESS_MS = 600;

/** The longest gap between two taps that still counts as a double tap. */
export const DOUBLE_TAP_MS = 300;

/** The smallest comfortable tap target around the date text (ADR-0014). */
export const DATE_HIT_MIN_PX = 44;

/** A screen-space rectangle, in CSS pixels. */
export type HitBox = { left: number; top: number; right: number; bottom: number };

/** The edges of the date's siblings that bound its hidden tap target. */
export type DateHitBounds = {
  /** Bottom edge of the neighbour above the date (the time), or null if none. */
  aboveBottom: number | null;
  /** Top edge of the neighbour below (penance line or references), or null if none. */
  belowTop: number | null;
};

/**
 * The date's hidden hit box (ADR-0014): the rendered date text box — wrapped
 * lines included — expanded toward at least DATE_HIT_MIN_PX in each dimension,
 * centred on the text, then clamped to the gap between the time above and the
 * penance line or references below. So the time, the penance line and the
 * references are never part of the date target; when the gap is shorter than
 * the minimum, the box fills that gap, as close to 44×44 pt as the layout
 * allows.
 */
export function dateHitBox(
  rect: HitBox,
  bounds: DateHitBounds = { aboveBottom: null, belowTop: null },
  minSize = DATE_HIT_MIN_PX,
): HitBox {
  const width = Math.max(rect.right - rect.left, minSize);
  const height = Math.max(rect.bottom - rect.top, minSize);
  const centerX = (rect.left + rect.right) / 2;
  const centerY = (rect.top + rect.bottom) / 2;
  let top = centerY - height / 2;
  let bottom = centerY + height / 2;
  if (bounds.aboveBottom !== null) top = Math.max(top, Math.min(bounds.aboveBottom, rect.top));
  if (bounds.belowTop !== null) bottom = Math.min(bottom, Math.max(bounds.belowTop, rect.bottom));
  return {
    left: centerX - width / 2,
    right: centerX + width / 2,
    top,
    bottom,
  };
}

/** Whether a pointer position lies inside a hit box. */
export function hitBoxContains(box: HitBox, x: number, y: number): boolean {
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

/** The stretch of a drag the release speed is measured over (ADR-0012). */
export const VELOCITY_WINDOW_MS = 100;

/** How many recent samples are kept; enough for a window at 120 Hz, and then some. */
const SAMPLE_LIMIT = 12;

export type GestureIntent =
  | { type: "dim"; level: number }
  | { type: "swipe"; dx: number; velocity: number }
  | { type: "longPress" }
  | { type: "tap" }
  | { type: "dateTap" }
  | { type: "doubleTap" };

/** The surface or element a press started on. */
export type GestureStartTarget = "clock" | "date" | "strip" | "body" | "band";

/** Whether a press starting on this target owns the 600 ms settings long press. */
export function isLongPressSurface(target: GestureStartTarget): boolean {
  return target === "date" || target === "strip";
}

/** `held` is a press whose long press already fired; release is then silent. */
export type GesturePhase = "idle" | "pressed" | "held" | "dim" | "swipe";

/** One horizontal position of a live press, with the time it was seen. */
export type SwipeSample = { dx: number; at: number };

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
  /** Where this press started: the clock page or its date, or a wing's surface (#11, #28). */
  startTarget: GestureStartTarget;
  /** Whether a vertical drag may dim; the reading body and the feed's band never dim (ADR-0011). */
  dimAllowed: boolean;
  /** Release time of the last unpaired tap, for double-tap pairing. */
  lastTapUpAt: number | null;
  /** Recent horizontal positions of this press, oldest first, for the release speed. */
  samples: SwipeSample[];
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
    startTarget: "clock",
    dimAllowed: true,
    lastTapUpAt: null,
    samples: [],
  };
}

/** A press begins. A press arriving while one is unfinished replaces it. */
export function down(
  state: GestureState,
  startX: number,
  startY: number,
  startLevel: number,
  startTarget: GestureStartTarget,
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
      startTarget,
      dimAllowed,
      samples: [{ dx: 0, at: now }],
    },
    intent: null,
  };
}

/** This press's samples plus a new one; the oldest falls off past the limit. */
function withSample(samples: SwipeSample[], dx: number, now: number): SwipeSample[] {
  return [...samples, { dx, at: now }].slice(-SAMPLE_LIMIT);
}

/**
 * The release speed in px/s (negative is leftwards), measured from the oldest
 * sample still inside the window to the newest. A press whose window holds one
 * sample reaches back one further, so a sparse but real flick still counts. A
 * finger that stopped before lifting has no movement inside the window and so
 * reports whatever little its last stretch carried.
 */
function releaseVelocity(samples: SwipeSample[]): number {
  const newest = samples[samples.length - 1];
  if (newest === undefined) return 0;

  const windowStart = newest.at - VELOCITY_WINDOW_MS;
  let index = samples.length - 1;
  while (index > 0 && samples[index - 1]!.at >= windowStart) index -= 1;
  if (index === samples.length - 1 && index > 0) index -= 1;

  const oldest = samples[index];
  if (oldest === undefined) return 0;
  const elapsed = newest.at - oldest.at;
  if (elapsed <= 0) return 0;
  return ((newest.dx - oldest.dx) / elapsed) * 1000;
}

/**
 * The finger moved. Below MOVE_THRESHOLD_PX it is still a press; at or past it
 * the press waits for one axis to lead, and only a vertical lead yields a dim.
 */
export function move(state: GestureState, x: number, y: number, now: number): GestureResult {
  if (state.phase === "idle" || state.phase === "held") return { state, intent: null };

  const dx = x - state.startX;
  const dy = y - state.startY;

  if (state.phase === "pressed") {
    if (Math.hypot(dx, dy) < MOVE_THRESHOLD_PX) return { state, intent: null };

    const lead = Math.abs(dx) - Math.abs(dy);
    if (lead >= AXIS_LEAD_PX) {
      return {
        state: { ...state, phase: "swipe", dx, samples: withSample(state.samples, dx, now) },
        intent: { type: "swipe", dx, velocity: 0 },
      };
    }
    if (lead > -AXIS_LEAD_PX) return { state, intent: null };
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
    state: { ...state, dx, samples: withSample(state.samples, dx, now) },
    intent: { type: "swipe", dx, velocity: 0 },
  };
}

/**
 * The finger lifted. A press that never moved is a tap, or the second half of a
 * double tap when the previous tap's release was at most DOUBLE_TAP_MS ago.
 * A still press on the date is a date tap instead: it never pairs into a double
 * tap and forgets any pending pairing, so a date press cannot toggle the night
 * step with a clock tap (#28). A dim or swipe drag reports its final intent,
 * the swipe carrying the speed the track needs to decide where its throw lands
 * (ADR-0012).
 */
export function up(state: GestureState, now: number): GestureResult {
  if (state.phase === "pressed") {
    if (state.startTarget === "date") {
      return {
        state: { ...state, phase: "idle", lastTapUpAt: null, samples: [] },
        intent: { type: "dateTap" },
      };
    }
    const previousTap = state.lastTapUpAt;
    if (previousTap !== null && now - previousTap <= DOUBLE_TAP_MS) {
      return {
        state: { ...state, phase: "idle", lastTapUpAt: null, samples: [] },
        intent: { type: "doubleTap" },
      };
    }
    return {
      state: { ...state, phase: "idle", lastTapUpAt: now, samples: [] },
      intent: { type: "tap" },
    };
  }

  if (state.phase === "dim") {
    return {
      state: { ...state, phase: "idle", lastTapUpAt: null, samples: [] },
      intent: { type: "dim", level: state.level },
    };
  }

  if (state.phase === "swipe") {
    return {
      state: { ...state, phase: "idle", lastTapUpAt: null, samples: [] },
      intent: { type: "swipe", dx: state.dx, velocity: releaseVelocity(state.samples) },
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
  if (state.phase !== "pressed" || !isLongPressSurface(state.startTarget)) {
    return { state, intent: null };
  }
  if (now - state.downAt < LONG_PRESS_MS) return { state, intent: null };
  return {
    state: { ...state, phase: "held", lastTapUpAt: null, samples: [] },
    intent: { type: "longPress" },
  };
}

/** The pointer was cancelled and no release intent should be produced. */
export function cancel(state: GestureState): GestureResult {
  return { state: { ...state, phase: "idle", dx: 0, samples: [] }, intent: null };
}
