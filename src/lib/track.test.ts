import { describe, expect, it } from "vitest";
import { clampTrackDx } from "./track";

const VIEWPORT_WIDTH = 390;

describe("clampTrackDx", () => {
  it("lets a leftward drag follow the finger", () => {
    expect(clampTrackDx(-40, VIEWPORT_WIDTH)).toBe(-40);
    expect(clampTrackDx(-200, VIEWPORT_WIDTH)).toBe(-200);
  });

  it("lets a rightward drag follow the finger", () => {
    expect(clampTrackDx(40, VIEWPORT_WIDTH)).toBe(40);
    expect(clampTrackDx(200, VIEWPORT_WIDTH)).toBe(200);
  });

  it("stops at the adoration screen on the left", () => {
    expect(clampTrackDx(-600, VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH);
    expect(clampTrackDx(-VIEWPORT_WIDTH, VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH);
  });

  it("stops at the reading pane on the right", () => {
    expect(clampTrackDx(600, VIEWPORT_WIDTH)).toBe(VIEWPORT_WIDTH);
    expect(clampTrackDx(VIEWPORT_WIDTH, VIEWPORT_WIDTH)).toBe(VIEWPORT_WIDTH);
  });

  it("ignores a nonsense viewport or delta", () => {
    expect(clampTrackDx(-40, 0)).toBe(0);
    expect(clampTrackDx(-40, Number.NaN)).toBe(0);
    expect(clampTrackDx(Number.NaN, VIEWPORT_WIDTH)).toBe(0);
  });
});
