import { describe, expect, it } from "vitest";
import {
  AXIS_LEAD_PX,
  DOUBLE_TAP_MS,
  LONG_PRESS_MS,
  MOVE_THRESHOLD_PX,
  VELOCITY_WINDOW_MS,
  cancel,
  down,
  hold,
  initialGestureState,
  move,
  up,
  type GestureIntent,
  type GestureResult,
} from "./gesture";

const VIEWPORT_WIDTH = 400;
const VIEWPORT_HEIGHT = 800;

/**
 * A small driver over the pure reducer: it keeps the threaded state and hands
 * back only the intent, so each test reads as the pointer sequence it is.
 */
function gesture() {
  let state = initialGestureState(VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
  const step = (result: GestureResult): GestureIntent | null => {
    state = result.state;
    return result.intent;
  };
  return {
    state: () => state,
    down: (x: number, y: number, level = 0, onDate = false, now = 1_000, dimAllowed = true) =>
      step(down(state, x, y, level, onDate, now, dimAllowed)),
    move: (x: number, y: number, now = 1_016) => step(move(state, x, y, now)),
    up: (now = 1_100) => step(up(state, now)),
    hold: (now = 1_600) => step(hold(state, now)),
    cancel: () => step(cancel(state)),
  };
}

describe("the constants", () => {
  it("are the spec's thresholds", () => {
    expect(MOVE_THRESHOLD_PX).toBe(16);
    expect(AXIS_LEAD_PX).toBe(6);
    expect(LONG_PRESS_MS).toBe(600);
    expect(DOUBLE_TAP_MS).toBe(300);
    expect(VELOCITY_WINDOW_MS).toBe(100);
  });
});

describe("tap", () => {
  it("stays a tap at 3 px", () => {
    const g = gesture();
    expect(g.down(100, 300)).toBeNull();
    expect(g.move(101, 302)).toBeNull();
    expect(g.up()).toEqual({ type: "tap" });
  });
});

describe("the axis lock", () => {
  it("waits for 16 px before deciding anything", () => {
    const g = gesture();
    g.down(100, 300);
    expect(g.move(108, 300)).toBeNull();
    expect(g.state().phase).toBe("pressed");
    expect(g.up()).toEqual({ type: "tap" });
  });

  it("lets a horizontal lead take the press", () => {
    const g = gesture();
    g.down(100, 300);
    expect(g.move(140, 300)).toMatchObject({ type: "swipe", dx: 40 });
  });

  it("stays undecided while the axes are within the lead", () => {
    const g = gesture();
    g.down(100, 300);
    // 20 across, 18 down: past the slop, but neither axis leads by 6.
    expect(g.move(120, 318)).toBeNull();
    expect(g.state().phase).toBe("pressed");
    // A clear horizontal lead resolves the same press.
    expect(g.move(160, 318)).toMatchObject({ type: "swipe", dx: 60 });
  });

  it("gives a diagonal press to the vertical axis when it leads", () => {
    const g = gesture();
    g.down(100, 300);
    expect(g.move(110, 340)).toMatchObject({ type: "dim" });
  });
});

describe("dim", () => {
  it("becomes a dim once the vertical axis leads", () => {
    const g = gesture();
    g.down(100, 300);
    const intent = g.move(100, 320);
    expect(intent?.type).toBe("dim");
    if (intent?.type !== "dim") throw new Error("expected a dim intent");
    expect(intent.level).toBeGreaterThan(0);
    expect(intent.level).toBeCloseTo(20 / 480, 5);

    expect(g.up()).toEqual({ type: "dim", level: intent.level });
  });

  it("follows the finger down and up from the level it started on", () => {
    const g = gesture();
    g.down(100, 300, 0.2);
    expect(g.move(100, 540)).toEqual({ type: "dim", level: 0.7 });
    expect(g.move(100, 300)).toEqual({ type: "dim", level: 0.2 });
    expect(g.up()).toEqual({ type: "dim", level: 0.2 });
  });

  it("clamps at the ceiling and at zero while dragging", () => {
    const g = gesture();
    g.down(100, 300, 0.9);
    expect(g.move(100, 800)).toEqual({ type: "dim", level: 0.92 });
    expect(g.move(100, -300)).toEqual({ type: "dim", level: 0 });
  });

  it("always reports a dim level on release, even without a further move", () => {
    const g = gesture();
    g.down(100, 300, 0.4);
    g.move(100, 348);
    expect(g.up()).toEqual({ type: "dim", level: 0.5 });
  });
});

describe("horizontal", () => {
  it("never dims, however far it moves", () => {
    const g = gesture();
    expect(g.down(300, 300, 0.4)).toBeNull();
    expect(g.move(260, 304)).toMatchObject({ type: "swipe", dx: -40 });
    expect(g.move(120, 360)).toMatchObject({ type: "swipe", dx: -180 });
    expect(g.move(300, 500)).toMatchObject({ type: "swipe", dx: 0 });
    expect(g.move(340, 300)).toMatchObject({ type: "swipe", dx: 40 });
    expect(g.up()).toMatchObject({ type: "swipe", dx: 40 });
  });

  it("follows the finger while dragging without a release speed yet", () => {
    const g = gesture();
    g.down(300, 300);
    expect(g.move(240, 300)).toMatchObject({ type: "swipe", dx: -60, velocity: 0 });
  });
});

describe("the release speed", () => {
  it("is measured over the samples, in px per second", () => {
    const g = gesture();
    g.down(300, 300, 0, false, 1_000);
    g.move(280, 300, 1_016);
    g.move(240, 300, 1_032);
    expect(g.up(1_040)).toMatchObject({ type: "swipe", dx: -60, velocity: -1_875 });
  });

  it("is the final flick, not the slow stretch that came before it", () => {
    const g = gesture();
    g.down(300, 300, 0, false, 1_000);
    g.move(200, 300, 1_100);
    g.move(190, 300, 1_500);
    g.move(150, 300, 1_510);
    expect(g.up(1_520)).toMatchObject({ type: "swipe", dx: -150, velocity: -4_000 });
  });

  it("is small for a finger that stopped before lifting", () => {
    const g = gesture();
    g.down(300, 300, 0, false, 1_000);
    g.move(200, 300, 1_050);
    g.move(150, 300, 1_200);
    const intent = g.up(1_700);
    if (intent?.type !== "swipe") throw new Error("expected a swipe intent");
    expect(Math.abs(intent.velocity)).toBeLessThan(400);
  });

  it("is positive for a rightward flick", () => {
    const g = gesture();
    g.down(100, 300, 0, false, 1_000);
    g.move(140, 300, 1_032);
    const intent = g.up(1_040);
    if (intent?.type !== "swipe") throw new Error("expected a swipe intent");
    expect(intent.dx).toBe(40);
    expect(intent.velocity).toBeCloseTo(1_250, 5);
  });

  it("does not leak from one press into the next", () => {
    const g = gesture();
    g.down(300, 300, 0, false, 1_000);
    g.move(240, 300, 1_016);
    g.up(1_020);
    g.down(100, 300, 0, false, 1_400);
    expect(g.up(1_450)).toEqual({ type: "tap" });
  });
});

describe("a surface that does not dim", () => {
  it("ignores a vertical drag, so the page's own scroll can take it", () => {
    const g = gesture();
    g.down(100, 300, 0, false, 1_000, false);
    expect(g.move(100, 340)).toBeNull();
    expect(g.state().phase).toBe("pressed");
    expect(g.up()).toEqual({ type: "tap" });
  });

  it("still swipes horizontally", () => {
    const g = gesture();
    g.down(300, 300, 0, false, 1_000, false);
    expect(g.move(260, 304)).toMatchObject({ type: "swipe", dx: -40 });
    expect(g.up()).toMatchObject({ type: "swipe", dx: -40 });
  });

  it("stays pressed after a vertical drag and can still lock to a horizontal one", () => {
    const g = gesture();
    g.down(300, 300, 0, false, 1_000, false);
    expect(g.move(300, 340)).toBeNull();
    expect(g.move(200, 340)).toMatchObject({ type: "swipe", dx: -100 });
  });
});

describe("long press", () => {
  it("fires after 600 ms without movement, on the date", () => {
    const g = gesture();
    g.down(100, 300, 0, true, 1_000);
    expect(g.hold(1_599)).toBeNull();
    expect(g.hold(1_600)).toEqual({ type: "longPress" });
    expect(g.up(1_900)).toBeNull();
  });

  it("survives a jitter under the movement threshold", () => {
    const g = gesture();
    g.down(100, 300, 0, true, 1_000);
    expect(g.move(103, 304)).toBeNull();
    expect(g.state().phase).toBe("pressed");
    expect(g.hold(1_600)).toEqual({ type: "longPress" });
  });

  it("never fires off the date", () => {
    const g = gesture();
    g.down(100, 300, 0, false, 1_000);
    expect(g.hold(2_000)).toBeNull();
    expect(g.up(2_100)).toEqual({ type: "tap" });
  });

  it("is cancelled by movement before 600 ms", () => {
    const g = gesture();
    g.down(100, 300, 0, true, 1_000);
    expect(g.move(100, 330)?.type).toBe("dim");
    expect(g.hold(1_700)).toBeNull();
    expect(g.up(1_800)?.type).toBe("dim");
  });

  it("does not also produce a tap on release", () => {
    const g = gesture();
    g.down(100, 300, 0, true, 1_000);
    expect(g.hold(1_600)).toEqual({ type: "longPress" });
    expect(g.up(1_650)).toBeNull();
  });
});

describe("double tap", () => {
  it("toggles for two taps 200 ms apart", () => {
    const g = gesture();
    g.down(100, 300, 0, false, 1_000);
    expect(g.up(1_040)).toEqual({ type: "tap" });
    g.down(100, 300, 0, false, 1_200);
    expect(g.up(1_240)).toEqual({ type: "doubleTap" });
  });

  it("does not toggle for two taps 400 ms apart", () => {
    const g = gesture();
    g.down(100, 300, 0, false, 1_000);
    expect(g.up(1_040)).toEqual({ type: "tap" });
    g.down(100, 300, 0, false, 1_400);
    expect(g.up(1_440)).toEqual({ type: "tap" });
  });

  it("does not pair a tap with a drag released 200 ms later", () => {
    const g = gesture();
    g.down(100, 300, 0, false, 1_000);
    expect(g.up(1_040)).toEqual({ type: "tap" });
    g.down(100, 300, 0, false, 1_200);
    expect(g.move(100, 340)?.type).toBe("dim");
    expect(g.up(1_240)?.type).toBe("dim");
    g.down(100, 300, 0, false, 1_400);
    expect(g.up(1_440)).toEqual({ type: "tap" });
  });

  it("does not pair two taps when a third follows the toggle", () => {
    const g = gesture();
    g.down(100, 300, 0, false, 1_000);
    g.up(1_040);
    g.down(100, 300, 0, false, 1_200);
    expect(g.up(1_240)).toEqual({ type: "doubleTap" });
    g.down(100, 300, 0, false, 1_300);
    expect(g.up(1_340)).toEqual({ type: "tap" });
  });
});

describe("cancel", () => {
  it("drops the press without an intent", () => {
    const g = gesture();
    g.down(100, 300, 0.3, true, 1_000);
    g.move(100, 340);
    expect(g.cancel()).toBeNull();
    expect(g.up(1_200)).toBeNull();
    expect(g.hold(1_700)).toBeNull();
  });

  it("forgets the press's samples", () => {
    const g = gesture();
    g.down(300, 300, 0, false, 1_000);
    g.move(240, 300, 1_016);
    g.cancel();
    expect(g.state().samples).toEqual([]);
  });
});

describe("purity", () => {
  it("returns a new state and leaves the previous one untouched", () => {
    const initial = initialGestureState(VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
    const pressed = down(initial, 100, 300, 0.2, false, 1_000);
    const dragged = move(pressed.state, 100, 540, 1_016);
    expect(pressed.state.phase).toBe("pressed");
    expect(pressed.state.level).toBe(0.2);
    expect(dragged.state.phase).toBe("dim");
    expect(dragged.state.level).toBe(0.7);
    expect(pressed.state.samples).toEqual([{ dx: 0, at: 1_000 }]);
  });
});
