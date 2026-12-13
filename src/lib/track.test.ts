import { describe, expect, it } from "vitest";
import {
  CLOCK,
  CLOCK_COMMIT_FRACTION,
  PROJECTION_S,
  RUBBER_BAND_DAMPING,
  RUBBER_BAND_MAX_FRACTION,
  WING_COMMIT_FRACTION,
  commitStop,
  dragTrackDx,
  restingDx,
  rubberBand,
  trackOffset,
  type TrackStop,
} from "./track";

const VIEWPORT_WIDTH = 390;

/** A four-reading day: the gospel, the alleluja, the psalm, the olvasmány. */
const RUN = 4;

const reading = (index: number): TrackStop => ({ kind: "reading", index });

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

describe("restingDx", () => {
  it("puts the clock at 0 and the adoration screen one width to its right", () => {
    expect(restingDx(CLOCK, VIEWPORT_WIDTH)).toBe(0);
    expect(restingDx({ kind: "adoration" }, VIEWPORT_WIDTH)).toBe(VIEWPORT_WIDTH);
  });

  it("puts the gospel one width to the clock's left, each later reading one further", () => {
    expect(restingDx(reading(1), VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH);
    expect(restingDx(reading(3), VIEWPORT_WIDTH)).toBe(-3 * VIEWPORT_WIDTH);
  });

  it("survives a nonsense width, and a nonsense index lands on the gospel", () => {
    expect(restingDx(CLOCK, 0)).toBe(0);
    expect(restingDx(CLOCK, Number.NaN)).toBe(0);
    expect(restingDx(reading(Number.NaN), VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH);
    expect(restingDx(reading(0), VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH);
  });
});

describe("dragTrackDx", () => {
  it("lets the clock follow the finger toward either wing", () => {
    expect(dragTrackDx(CLOCK, -40, VIEWPORT_WIDTH, RUN)).toBe(-40);
    expect(dragTrackDx(CLOCK, 40, VIEWPORT_WIDTH, RUN)).toBe(40);
  });

  it("lets a reading follow a rightward drag back toward the clock", () => {
    expect(dragTrackDx(reading(1), 40, VIEWPORT_WIDTH, RUN)).toBe(-VIEWPORT_WIDTH + 40);
    expect(dragTrackDx(reading(1), VIEWPORT_WIDTH, VIEWPORT_WIDTH, RUN)).toBe(0);
  });

  it("lets a reading follow a leftward drag forward to the next one", () => {
    expect(dragTrackDx(reading(1), -40, VIEWPORT_WIDTH, RUN)).toBe(-VIEWPORT_WIDTH - 40);
    expect(dragTrackDx(reading(2), -40, VIEWPORT_WIDTH, RUN)).toBe(-2 * VIEWPORT_WIDTH - 40);
  });

  it("lets the adoration screen follow a leftward drag back toward the clock", () => {
    expect(dragTrackDx({ kind: "adoration" }, -40, VIEWPORT_WIDTH, RUN)).toBe(VIEWPORT_WIDTH - 40);
    expect(dragTrackDx({ kind: "adoration" }, -VIEWPORT_WIDTH, VIEWPORT_WIDTH, RUN)).toBe(0);
  });

  it("gives rather than stopping dead at the clock", () => {
    const past = dragTrackDx(reading(1), VIEWPORT_WIDTH + 40, VIEWPORT_WIDTH, RUN);
    expect(past).toBeGreaterThan(0);
    expect(past).toBeLessThan(40);
    expect(past).toBeCloseTo(rubberBand(40, VIEWPORT_WIDTH), 6);
  });

  it("gives rather than stopping dead at the clock from the other wing", () => {
    const past = dragTrackDx({ kind: "adoration" }, -VIEWPORT_WIDTH - 40, VIEWPORT_WIDTH, RUN);
    expect(past).toBeLessThan(0);
    expect(past).toBeGreaterThan(-40);
  });

  it("gives rather than stopping dead at the track's outer ends", () => {
    const adoration = dragTrackDx({ kind: "adoration" }, 40, VIEWPORT_WIDTH, RUN);
    expect(adoration).toBeGreaterThan(VIEWPORT_WIDTH);
    expect(adoration).toBeLessThan(VIEWPORT_WIDTH + 40);

    const deepest = dragTrackDx(reading(RUN), -40, VIEWPORT_WIDTH, RUN);
    expect(deepest).toBeLessThan(-RUN * VIEWPORT_WIDTH);
    expect(deepest).toBeGreaterThan(-RUN * VIEWPORT_WIDTH - 40);
  });

  it("moves one screen per gesture: a reading's drag is caught by its neighbour", () => {
    // From the second reading, a drag long enough for two screens still never
    // reaches the clock: it gives at the first reading and springs back.
    const far = dragTrackDx(reading(2), 2 * VIEWPORT_WIDTH + 40, VIEWPORT_WIDTH, RUN);
    expect(far).toBeGreaterThan(-VIEWPORT_WIDTH);
    expect(far).toBeLessThanOrEqual(-VIEWPORT_WIDTH + RUBBER_BAND_MAX_FRACTION * VIEWPORT_WIDTH);
  });

  it("keeps the give bounded no matter how far the finger goes", () => {
    const shoved = dragTrackDx(reading(1), 5_000, VIEWPORT_WIDTH, RUN);
    expect(shoved).toBeCloseTo(VIEWPORT_WIDTH * RUBBER_BAND_MAX_FRACTION, 5);
  });

  it("tracks the finger all the way inside its range", () => {
    for (let dx = -VIEWPORT_WIDTH; dx <= VIEWPORT_WIDTH; dx += 10) {
      expect(dragTrackDx(reading(1), dx, VIEWPORT_WIDTH, RUN)).toBe(-VIEWPORT_WIDTH + dx);
    }
  });

  it("gives at the clock's own end when the day has no readings", () => {
    const past = dragTrackDx(CLOCK, -40, VIEWPORT_WIDTH, 0);
    expect(past).toBeLessThan(0);
    expect(past).toBeGreaterThan(-40);
  });

  it("ignores a nonsense viewport and holds its rest for a nonsense delta", () => {
    expect(dragTrackDx(reading(1), -40, 0, RUN)).toBe(0);
    expect(dragTrackDx(reading(1), -40, Number.NaN, RUN)).toBe(0);
    expect(dragTrackDx(reading(1), Number.NaN, VIEWPORT_WIDTH, RUN)).toBe(-VIEWPORT_WIDTH);
    expect(dragTrackDx(CLOCK, Number.NaN, VIEWPORT_WIDTH, RUN)).toBe(0);
  });
});

describe("trackOffset", () => {
  it("puts the clock in the middle of the three screens", () => {
    expect(trackOffset(0, VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH);
  });

  it("puts the adoration screen at the track's start and the readings further left", () => {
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

describe("commitStop", () => {
  it("sends the clock forward to the gospel and back to the adoration screen", () => {
    expect(commitStop(CLOCK, -100, -800, VIEWPORT_WIDTH, RUN)).toEqual(reading(1));
    expect(commitStop(CLOCK, 100, 800, VIEWPORT_WIDTH, RUN)).toEqual({ kind: "adoration" });
  });

  it("has nowhere to go from the clock when the day has no readings", () => {
    expect(commitStop(CLOCK, -VIEWPORT_WIDTH, 0, VIEWPORT_WIDTH, 0)).toBeNull();
    expect(commitStop(CLOCK, VIEWPORT_WIDTH, 0, VIEWPORT_WIDTH, 0)).toEqual({
      kind: "adoration",
    });
  });

  it("needs half a screen from the clock when the release is slow", () => {
    expect(commitStop(CLOCK, -190, 0, VIEWPORT_WIDTH, RUN)).toBeNull();
    expect(commitStop(CLOCK, -200, 0, VIEWPORT_WIDTH, RUN)).toEqual(reading(1));
  });

  it("commits the clock on a short flick, where the throw is headed", () => {
    // 60 px of finger at 1000 px/s projects half a second further: -560 px.
    expect(commitStop(CLOCK, -60, -1_000, VIEWPORT_WIDTH, RUN)).toEqual(reading(1));
    expect(commitStop(CLOCK, 60, 1_000, VIEWPORT_WIDTH, RUN)).toEqual({ kind: "adoration" });
  });

  it("lets the release direction outvote the drag's: a back-flick returns to the feed", () => {
    expect(commitStop(CLOCK, -100, 800, VIEWPORT_WIDTH, RUN)).toEqual({ kind: "adoration" });
  });

  it("steps a reading forward and back through the run", () => {
    expect(commitStop(reading(2), -100, 0, VIEWPORT_WIDTH, RUN)).toEqual(reading(3));
    expect(commitStop(reading(3), 100, 0, VIEWPORT_WIDTH, RUN)).toEqual(reading(2));
  });

  it("goes home from the gospel and stops at the last reading", () => {
    expect(commitStop(reading(1), 100, 0, VIEWPORT_WIDTH, RUN)).toEqual(CLOCK);
    expect(commitStop(reading(RUN), -100, 0, VIEWPORT_WIDTH, RUN)).toBeNull();
  });

  it("needs only a quarter of a screen to leave a wing when the release is slow", () => {
    expect(commitStop(reading(2), -90, 0, VIEWPORT_WIDTH, RUN)).toBeNull();
    expect(commitStop(reading(2), -100, 0, VIEWPORT_WIDTH, RUN)).toEqual(reading(3));
    expect(commitStop(reading(2), 90, 0, VIEWPORT_WIDTH, RUN)).toBeNull();
    expect(commitStop(reading(2), 100, 0, VIEWPORT_WIDTH, RUN)).toEqual(reading(1));
  });

  it("lets a flick leave a wing from hardly any distance", () => {
    expect(commitStop(reading(2), -30, -800, VIEWPORT_WIDTH, RUN)).toEqual(reading(3));
    expect(commitStop(reading(1), 30, 800, VIEWPORT_WIDTH, RUN)).toEqual(CLOCK);
    expect(commitStop({ kind: "adoration" }, -30, -800, VIEWPORT_WIDTH, RUN)).toEqual(CLOCK);
  });

  it("brings the adoration screen home and never further left", () => {
    expect(commitStop({ kind: "adoration" }, -100, 0, VIEWPORT_WIDTH, RUN)).toEqual(CLOCK);
    expect(commitStop({ kind: "adoration" }, 100, 0, VIEWPORT_WIDTH, RUN)).toBeNull();
  });

  it("treats a reading index past the run as the last one", () => {
    expect(commitStop(reading(9), -100, 0, VIEWPORT_WIDTH, RUN)).toBeNull();
    expect(commitStop(reading(9), 100, 0, VIEWPORT_WIDTH, RUN)).toEqual(reading(3));
  });

  it("snaps back from an overscroll past the clock", () => {
    // The give past the clock is a few px, and a release there goes nowhere new.
    expect(commitStop(reading(1), VIEWPORT_WIDTH + 40, -200, VIEWPORT_WIDTH, RUN)).toEqual(CLOCK);
  });

  it("treats a nonsense release speed as a still one", () => {
    expect(commitStop(CLOCK, -100, Number.NaN, VIEWPORT_WIDTH, RUN)).toBeNull();
  });

  it("ignores a nonsense viewport", () => {
    expect(commitStop(CLOCK, -100, 0, 0, RUN)).toBeNull();
    expect(commitStop(CLOCK, -100, 0, Number.NaN, RUN)).toBeNull();
  });
});
