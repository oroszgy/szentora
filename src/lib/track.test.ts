import { describe, expect, it } from "vitest";
import {
  CLOCK_COMMIT_FRACTION,
  PROJECTION_S,
  RUBBER_BAND_DAMPING,
  RUBBER_BAND_MAX_FRACTION,
  WING_COMMIT_FRACTION,
  commitScreen,
  dragTrackDx,
  rubberBand,
  trackOffset,
} from "./track";

const VIEWPORT_WIDTH = 390;

describe("the constants", () => {
  it("are the ones ADR-0012 recorded", () => {
    expect(PROJECTION_S).toBe(0.5);
    expect(RUBBER_BAND_DAMPING).toBe(0.55);
    expect(RUBBER_BAND_MAX_FRACTION).toBe(0.28);
    expect(CLOCK_COMMIT_FRACTION).toBe(0.5);
    expect(WING_COMMIT_FRACTION).toBe(0.25);
  });
});

describe("rubberBand", () => {
  it("moves nothing until the finger passes the edge", () => {
    expect(rubberBand(0, VIEWPORT_WIDTH)).toBe(0);
  });

  it("gives at 55% of the finger as the drag starts", () => {
    expect(rubberBand(1, VIEWPORT_WIDTH)).toBeCloseTo(0.55, 2);
    expect(rubberBand(10, VIEWPORT_WIDTH)).toBeCloseTo(5.4, 1);
  });

  it("resists more the further it is pulled", () => {
    const near = rubberBand(20, VIEWPORT_WIDTH) - rubberBand(10, VIEWPORT_WIDTH);
    const far = rubberBand(200, VIEWPORT_WIDTH) - rubberBand(190, VIEWPORT_WIDTH);
    expect(far).toBeLessThan(near);
    expect(rubberBand(200, VIEWPORT_WIDTH)).toBeGreaterThan(rubberBand(190, VIEWPORT_WIDTH));
  });

  it("never reveals more than 28% of a screen, however hard it is pulled", () => {
    expect(rubberBand(5_000, VIEWPORT_WIDTH)).toBeCloseTo(
      VIEWPORT_WIDTH * RUBBER_BAND_MAX_FRACTION,
      5,
    );
    expect(rubberBand(50_000, VIEWPORT_WIDTH)).toBeLessThanOrEqual(
      VIEWPORT_WIDTH * RUBBER_BAND_MAX_FRACTION,
    );
  });

  it("ignores a nonsense pull or viewport", () => {
    expect(rubberBand(-40, VIEWPORT_WIDTH)).toBe(0);
    expect(rubberBand(40, 0)).toBe(0);
    expect(rubberBand(40, Number.NaN)).toBe(0);
    expect(rubberBand(Number.NaN, VIEWPORT_WIDTH)).toBe(0);
  });
});

describe("dragTrackDx", () => {
  it("lets the clock follow the finger toward either wing", () => {
    expect(dragTrackDx("clock", -40, VIEWPORT_WIDTH)).toBe(-40);
    expect(dragTrackDx("clock", 40, VIEWPORT_WIDTH)).toBe(40);
  });

  it("lets the reading follow a leftward drag back toward the clock", () => {
    expect(dragTrackDx("reading", -40, VIEWPORT_WIDTH)).toBe(VIEWPORT_WIDTH - 40);
    expect(dragTrackDx("reading", -VIEWPORT_WIDTH, VIEWPORT_WIDTH)).toBe(0);
  });

  it("lets the adoration follow a rightward drag back toward the clock", () => {
    expect(dragTrackDx("adoration", 40, VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH + 40);
    expect(dragTrackDx("adoration", VIEWPORT_WIDTH, VIEWPORT_WIDTH)).toBe(0);
  });

  it("gives rather than stopping dead at the clock", () => {
    const past = dragTrackDx("reading", -VIEWPORT_WIDTH - 40, VIEWPORT_WIDTH);
    expect(past).toBeLessThan(0);
    expect(past).toBeGreaterThan(-40);
    expect(past).toBeCloseTo(-rubberBand(40, VIEWPORT_WIDTH), 6);
  });

  it("gives rather than stopping dead at the clock from the other wing", () => {
    const past = dragTrackDx("adoration", VIEWPORT_WIDTH + 40, VIEWPORT_WIDTH);
    expect(past).toBeGreaterThan(0);
    expect(past).toBeLessThan(40);
  });

  it("gives rather than stopping dead at the track's outer ends", () => {
    const reading = dragTrackDx("reading", 40, VIEWPORT_WIDTH);
    expect(reading).toBeGreaterThan(VIEWPORT_WIDTH);
    expect(reading).toBeLessThan(VIEWPORT_WIDTH + 40);

    const adoration = dragTrackDx("adoration", -40, VIEWPORT_WIDTH);
    expect(adoration).toBeLessThan(-VIEWPORT_WIDTH);
    expect(adoration).toBeGreaterThan(-VIEWPORT_WIDTH - 40);

    const clock = dragTrackDx("clock", -VIEWPORT_WIDTH - 40, VIEWPORT_WIDTH);
    expect(clock).toBeLessThan(-VIEWPORT_WIDTH);
    expect(clock).toBeGreaterThan(-VIEWPORT_WIDTH - 40);
  });

  it("keeps the give bounded no matter how far the finger goes", () => {
    const shoved = dragTrackDx("reading", 5_000, VIEWPORT_WIDTH);
    expect(shoved).toBeCloseTo(VIEWPORT_WIDTH * (1 + RUBBER_BAND_MAX_FRACTION), 5);
  });

  it("tracks the finger all the way inside its range", () => {
    for (let dx = -VIEWPORT_WIDTH; dx <= 0; dx += 10) {
      expect(dragTrackDx("reading", dx, VIEWPORT_WIDTH)).toBe(VIEWPORT_WIDTH + dx);
    }
  });

  it("ignores a nonsense viewport and holds its rest for a nonsense delta", () => {
    expect(dragTrackDx("reading", -40, 0)).toBe(0);
    expect(dragTrackDx("reading", -40, Number.NaN)).toBe(0);
    expect(dragTrackDx("reading", Number.NaN, VIEWPORT_WIDTH)).toBe(VIEWPORT_WIDTH);
    expect(dragTrackDx("clock", Number.NaN, VIEWPORT_WIDTH)).toBe(0);
  });
});

describe("trackOffset", () => {
  it("puts the clock in the middle of the three screens", () => {
    expect(trackOffset(0, VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH);
  });

  it("puts each wing in view at its own rest", () => {
    expect(trackOffset(VIEWPORT_WIDTH, VIEWPORT_WIDTH)).toBe(0);
    expect(trackOffset(-VIEWPORT_WIDTH, VIEWPORT_WIDTH)).toBe(-2 * VIEWPORT_WIDTH);
  });

  it("carries an overscroll through to the CSS offset", () => {
    expect(trackOffset(-10, VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH - 10);
  });

  it("survives a nonsense delta or viewport", () => {
    expect(trackOffset(Number.NaN, VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH);
    expect(trackOffset(40, 0)).toBe(40);
    expect(trackOffset(40, Number.NaN)).toBe(40);
  });
});

describe("commitScreen", () => {
  it("sends the clock to the wing the release is headed for", () => {
    expect(commitScreen("clock", -100, -800, VIEWPORT_WIDTH)).toBe("adoration");
    expect(commitScreen("clock", 100, 800, VIEWPORT_WIDTH)).toBe("reading");
  });

  it("needs half a screen from the clock when the release is slow", () => {
    expect(commitScreen("clock", -190, 0, VIEWPORT_WIDTH)).toBeNull();
    expect(commitScreen("clock", -200, 0, VIEWPORT_WIDTH)).toBe("adoration");
  });

  it("commits the clock on a short flick, where the throw is headed", () => {
    // 60 px of finger at 1000 px/s projects half a second further: -560 px.
    expect(commitScreen("clock", -60, -1_000, VIEWPORT_WIDTH)).toBe("adoration");
    expect(commitScreen("clock", 60, 1_000, VIEWPORT_WIDTH)).toBe("reading");
  });

  it("lets the release direction outvote the drag's: a back-flick returns home", () => {
    expect(commitScreen("clock", -100, 800, VIEWPORT_WIDTH)).toBe("reading");
  });

  it("needs only a quarter of a screen to leave a wing when the release is slow", () => {
    expect(commitScreen("reading", -90, 0, VIEWPORT_WIDTH)).toBeNull();
    expect(commitScreen("reading", -100, 0, VIEWPORT_WIDTH)).toBe("clock");
    expect(commitScreen("adoration", 90, 0, VIEWPORT_WIDTH)).toBeNull();
    expect(commitScreen("adoration", 100, 0, VIEWPORT_WIDTH)).toBe("clock");
  });

  it("lets a flick leave a wing from hardly any distance", () => {
    expect(commitScreen("reading", -30, -800, VIEWPORT_WIDTH)).toBe("clock");
    expect(commitScreen("adoration", 30, 800, VIEWPORT_WIDTH)).toBe("clock");
  });

  it("never commits a wing away from the clock", () => {
    expect(commitScreen("reading", 200, 2_000, VIEWPORT_WIDTH)).toBeNull();
    expect(commitScreen("adoration", -200, -2_000, VIEWPORT_WIDTH)).toBeNull();
  });

  it("snaps back from an overscroll past the clock", () => {
    // The give past the clock is a few px, and a release there goes nowhere new.
    expect(commitScreen("reading", -VIEWPORT_WIDTH - 40, -200, VIEWPORT_WIDTH)).toBe("clock");
  });

  it("treats a nonsense release speed as a still one", () => {
    expect(commitScreen("clock", -100, Number.NaN, VIEWPORT_WIDTH)).toBeNull();
  });

  it("ignores a nonsense viewport", () => {
    expect(commitScreen("clock", -100, 0, 0)).toBeNull();
    expect(commitScreen("clock", -100, 0, Number.NaN)).toBeNull();
  });
});
