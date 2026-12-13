import { describe, expect, it } from "vitest";
import { currentReading, isStaleDay, type HeldRun } from "./pane";
import type { Reading } from "./readings";

const GOSPEL: Reading = { kind: "evangélium", ref: "Mt 11,16-19", texts: ["A szöveg."] };
const PSALM: Reading = { kind: "zsoltár", ref: "Zsolt 1,1-2.3.4 és 6", texts: [] };

function run(index: number): HeldRun {
  return { dayKey: "2026-12-11", readings: [GOSPEL, PSALM], index };
}

describe("currentReading", () => {
  it("is the reading the run's index names, counted from the gospel", () => {
    expect(currentReading(run(1))).toBe(GOSPEL);
    expect(currentReading(run(2))).toBe(PSALM);
  });

  it("is nothing when no run is open", () => {
    expect(currentReading(null)).toBeNull();
  });

  it("is nothing when the index points past the day's readings", () => {
    expect(currentReading(run(0))).toBeNull();
    expect(currentReading(run(3))).toBeNull();
  });
});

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
