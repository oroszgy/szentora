import { describe, expect, it } from "vitest";
import { DIM_CEILING, DRAG_SPAN, clampLevel, levelAfterDrag, parseLevel, toggleNight } from "./dim";

describe("levelAfterDrag", () => {
  it("dims when the finger moves down and brightens when it moves up", () => {
    // The span is 60% of the viewport: 480 px at 800 px high, so 240 px is half the range.
    expect(levelAfterDrag(0.2, 240, 800)).toBeCloseTo(0.7, 5);
    expect(levelAfterDrag(0.7, -240, 800)).toBeCloseTo(0.2, 5);
    expect(levelAfterDrag(0.4, 0, 800)).toBeCloseTo(0.4, 5);
  });

  it("moves a tenth of a level per tenth of a span", () => {
    // 48 px is a tenth of the 480 px span at 800 px high.
    expect(levelAfterDrag(0.3, 48, 800)).toBeCloseTo(0.4, 5);
  });

  it("never leaves 0 to 0.92", () => {
    expect(levelAfterDrag(0.1, -200, 800)).toBe(0);
    expect(levelAfterDrag(0.9, 200, 800)).toBe(DIM_CEILING);
    expect(levelAfterDrag(0, 480, 800)).toBe(DIM_CEILING);
    expect(levelAfterDrag(DIM_CEILING, -480, 800)).toBe(0);
  });

  it("clamps a starting level that arrives out of range", () => {
    expect(levelAfterDrag(2, 0, 800)).toBe(DIM_CEILING);
    expect(levelAfterDrag(-1, 0, 800)).toBe(0);
  });

  it("is safe when the viewport height is zero or nonsense", () => {
    expect(levelAfterDrag(0.3, 100, 0)).toBe(0.3);
    expect(levelAfterDrag(0.3, 100, -800)).toBe(0.3);
    expect(levelAfterDrag(0.3, 100, Number.NaN)).toBe(0.3);
    expect(levelAfterDrag(0.3, Number.NaN, 800)).toBe(0.3);
  });

  it("keeps the drag span and the ceiling as the spec's constants", () => {
    expect(DRAG_SPAN).toBe(0.6);
    expect(DIM_CEILING).toBe(0.92);
  });
});

describe("toggleNight", () => {
  it("jumps to the night step from full brightness", () => {
    expect(toggleNight(0, 0.6)).toBe(0.6);
    expect(toggleNight(0.01, 0.6)).toBe(0.6);
  });

  it("returns to full brightness from any dim level", () => {
    expect(toggleNight(0.6, 0.6)).toBe(0);
    expect(toggleNight(0.31, 0.6)).toBe(0);
    expect(toggleNight(DIM_CEILING, 0.6)).toBe(0);
  });

  it("treats anything above the near-zero guard as dimmed", () => {
    expect(toggleNight(0.02, 0.6)).toBe(0);
  });

  it("keeps a night step above the ceiling honest", () => {
    expect(toggleNight(0, 1.4)).toBe(DIM_CEILING);
  });
});

describe("clampLevel", () => {
  it("keeps a valid level and rejects nonsense", () => {
    expect(clampLevel(0.42)).toBe(0.42);
    expect(clampLevel(1.4)).toBe(DIM_CEILING);
    expect(clampLevel(-0.2)).toBe(0);
    expect(clampLevel(Number.NaN)).toBe(0);
    expect(clampLevel(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("parseLevel", () => {
  it("reads a remembered level and tolerates a missing or malformed one", () => {
    expect(parseLevel("0.35")).toBe(0.35);
    expect(parseLevel("0.92")).toBe(0.92);
    expect(parseLevel("1.8")).toBe(DIM_CEILING);
    expect(parseLevel(null)).toBe(0);
    expect(parseLevel("")).toBe(0);
    expect(parseLevel("sötét")).toBe(0);
    expect(parseLevel("NaN")).toBe(0);
  });
});
