import { describe, expect, it } from "vitest";
import {
  currentReading,
  foregroundEntersNewDay,
  hasDateTail,
  isStaleDay,
  type HeldRun,
} from "./pane";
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

describe("hasDateTail", () => {
  it("is false while the key is the Budapest day", () => {
    expect(hasDateTail("2026-12-10", new Date("2026-12-10T10:00:00Z"))).toBe(false);
    expect(hasDateTail("2026-12-10", new Date("2026-12-10T22:59:00Z"))).toBe(false);
  });

  it("turns on at Budapest midnight, not the device's, in winter and summer", () => {
    expect(hasDateTail("2026-12-10", new Date("2026-12-10T23:00:00Z"))).toBe(true);
    expect(hasDateTail("2026-07-01", new Date("2026-07-01T21:59:00Z"))).toBe(false);
    expect(hasDateTail("2026-07-01", new Date("2026-07-01T22:00:00Z"))).toBe(true);
  });

  it("names every non-today day, whether stale, chosen or ahead of today", () => {
    const now = new Date("2026-12-10T10:00:00Z");
    expect(hasDateTail("2026-12-09", now)).toBe(true);
    expect(hasDateTail("2026-12-25", now)).toBe(true);
    expect(hasDateTail("2026-12-10", now)).toBe(false);
  });
});

describe("foregroundEntersNewDay", () => {
  it("is false on a same-day return, even when a chosen day's run is open", () => {
    expect(foregroundEntersNewDay("2026-12-10", new Date("2026-12-10T10:00:00Z"))).toBe(false);
    expect(foregroundEntersNewDay("2026-12-10", new Date("2026-12-10T22:59:59Z"))).toBe(false);
    // A chosen day's held run is not a new day; the observed day alone decides.
    expect(foregroundEntersNewDay("2026-12-11", new Date("2026-12-11T09:00:00Z"))).toBe(false);
  });

  it("is true when the Budapest date changed since the app last observed it", () => {
    expect(foregroundEntersNewDay("2026-12-10", new Date("2026-12-10T23:00:00Z"))).toBe(true);
    expect(foregroundEntersNewDay("2026-12-10", new Date("2026-12-11T08:00:00Z"))).toBe(true);
  });

  it("turns over at Budapest midnight in winter and summer", () => {
    expect(foregroundEntersNewDay("2026-07-01", new Date("2026-07-01T21:59:59Z"))).toBe(false);
    expect(foregroundEntersNewDay("2026-07-01", new Date("2026-07-01T22:00:00Z"))).toBe(true);
  });
});

describe("isStaleDay", () => {
  it("is fresh while the painted day is still the Budapest day", () => {
    expect(isStaleDay("2026-12-10", new Date("2026-12-10T10:00:00Z"))).toBe(false);
    expect(isStaleDay("2026-12-10", new Date("2026-12-10T22:59:00Z"))).toBe(false);
  });

  it("is stale when today's own day is still painted after Budapest midnight", () => {
    expect(isStaleDay("2026-12-10", new Date("2026-12-10T23:00:00Z"))).toBe(true);
    expect(isStaleDay("2026-07-01", new Date("2026-07-01T22:00:00Z"))).toBe(true);
  });

  it("is not stale for a day ahead of today", () => {
    expect(isStaleDay("2026-12-11", new Date("2026-12-10T10:00:00Z"))).toBe(false);
  });

  it("is never a chosen day, even a past one", () => {
    const now = new Date("2026-12-10T10:00:00Z");
    expect(isStaleDay("2026-12-09", now, "2026-12-09")).toBe(false);
    expect(isStaleDay("2026-12-25", now, "2026-12-25")).toBe(false);
    // The same past key is today's own stale day when no chosen day claims it.
    expect(isStaleDay("2026-12-09", now)).toBe(true);
  });

  it("is false when nothing is painted", () => {
    expect(isStaleDay(null, new Date("2026-12-10T23:00:00Z"))).toBe(false);
  });
});
