import { describe, expect, it } from "vitest";
import { clampTrackDx, commitScreen, dragTrackDx } from "./track";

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

describe("dragTrackDx", () => {
  it("lets the clock follow the finger toward either wing", () => {
    expect(dragTrackDx("clock", -40, VIEWPORT_WIDTH)).toBe(-40);
    expect(dragTrackDx("clock", 40, VIEWPORT_WIDTH)).toBe(40);
    expect(dragTrackDx("clock", 900, VIEWPORT_WIDTH)).toBe(VIEWPORT_WIDTH);
  });

  it("lets the reading follow a leftward drag back toward the clock", () => {
    expect(dragTrackDx("reading", -40, VIEWPORT_WIDTH)).toBe(VIEWPORT_WIDTH - 40);
    expect(dragTrackDx("reading", -VIEWPORT_WIDTH, VIEWPORT_WIDTH)).toBe(0);
  });

  it("stops the reading at the clock and at its own edge", () => {
    expect(dragTrackDx("reading", -600, VIEWPORT_WIDTH)).toBe(0);
    expect(dragTrackDx("reading", 40, VIEWPORT_WIDTH)).toBe(VIEWPORT_WIDTH);
  });

  it("lets the adoration follow a rightward drag back toward the clock", () => {
    expect(dragTrackDx("adoration", 40, VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH + 40);
    expect(dragTrackDx("adoration", VIEWPORT_WIDTH, VIEWPORT_WIDTH)).toBe(0);
  });

  it("stops the adoration at the clock and at its own edge", () => {
    expect(dragTrackDx("adoration", 600, VIEWPORT_WIDTH)).toBe(0);
    expect(dragTrackDx("adoration", -40, VIEWPORT_WIDTH)).toBe(-VIEWPORT_WIDTH);
  });

  it("ignores a nonsense viewport or delta", () => {
    expect(dragTrackDx("reading", -40, 0)).toBe(0);
    expect(dragTrackDx("reading", -40, Number.NaN)).toBe(0);
    expect(dragTrackDx("reading", Number.NaN, VIEWPORT_WIDTH)).toBe(0);
  });
});

describe("commitScreen", () => {
  it("sends the clock to the wing the finger moved toward", () => {
    expect(commitScreen("clock", -100, VIEWPORT_WIDTH, true)).toBe("adoration");
    expect(commitScreen("clock", 100, VIEWPORT_WIDTH, true)).toBe("reading");
  });

  it("sends a wing back to the clock in its one direction", () => {
    expect(commitScreen("reading", -100, VIEWPORT_WIDTH, true)).toBe("clock");
    expect(commitScreen("adoration", 100, VIEWPORT_WIDTH, true)).toBe("clock");
  });

  it("never commits a wing away from the clock", () => {
    expect(commitScreen("reading", 100, VIEWPORT_WIDTH, true)).toBeNull();
    expect(commitScreen("adoration", -100, VIEWPORT_WIDTH, true)).toBeNull();
  });

  it("snaps back when the release is short of the threshold", () => {
    expect(commitScreen("clock", -100, VIEWPORT_WIDTH, false)).toBeNull();
    expect(commitScreen("reading", -100, VIEWPORT_WIDTH, false)).toBeNull();
    expect(commitScreen("adoration", 100, VIEWPORT_WIDTH, false)).toBeNull();
  });

  it("ignores a nonsense viewport", () => {
    expect(commitScreen("clock", -100, 0, true)).toBeNull();
    expect(commitScreen("clock", -100, Number.NaN, true)).toBeNull();
  });
});
