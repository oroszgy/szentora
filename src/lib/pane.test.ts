import { describe, expect, it } from "vitest";
import { isStaleDay } from "./pane";

describe("isStaleDay", () => {
  it("is fresh while the key is the Budapest day", () => {
    expect(isStaleDay("2026-12-10", new Date("2026-12-10T10:00:00Z"))).toBe(false);
    expect(isStaleDay("2026-12-10", new Date("2026-12-10T22:59:00Z"))).toBe(false);
  });

  it("turns stale at the Budapest midnight, not the device's", () => {
    expect(isStaleDay("2026-12-10", new Date("2026-12-10T23:30:00Z"))).toBe(true);
  });

  it("is stale whichever side of the day the held key is on", () => {
    expect(isStaleDay("2026-12-11", new Date("2026-12-10T10:00:00Z"))).toBe(true);
  });
});
