import { describe, expect, it } from "vitest";
import {
  formatClock,
  formatHungarianDate,
  formatShortDay,
  liturgicalDateKey,
  parseDayKey,
} from "./time";

describe("formatClock", () => {
  it("always shows two digits and 24 hours", () => {
    expect(formatClock(new Date(2026, 11, 10, 8, 5))).toBe("08:05");
    expect(formatClock(new Date(2026, 11, 10, 23, 59))).toBe("23:59");
    expect(formatClock(new Date(2026, 11, 10, 0, 0))).toBe("00:00");
  });
});

describe("parseDayKey", () => {
  it("parses a real calendar day key into its parts", () => {
    expect(parseDayKey("2026-12-25")).toEqual({ year: 2026, month: 12, day: 25 });
    expect(parseDayKey("2028-02-29")).toEqual({ year: 2028, month: 2, day: 29 });
  });

  it("rejects malformed keys and impossible dates", () => {
    expect(parseDayKey("")).toBeNull();
    expect(parseDayKey("2027-2-27")).toBeNull();
    expect(parseDayKey("2027-13-40")).toBeNull();
    expect(parseDayKey("2027-02-29")).toBeNull();
    expect(parseDayKey("2026-02-30")).toBeNull();
  });
});

describe("formatHungarianDate", () => {
  it("writes the long Hungarian date from a day key", () => {
    expect(formatHungarianDate("2026-12-10")).toBe("2026. december 10., csütörtök");
    expect(formatHungarianDate("2026-12-25")).toBe("2026. december 25., péntek");
  });

  it("reads the key as a calendar day at noon UTC, never as an instant", () => {
    expect(formatHungarianDate("2027-01-01")).toBe("2027. január 1., péntek");
    expect(formatHungarianDate("2027-12-31")).toBe("2027. december 31., péntek");
    expect(formatHungarianDate("2028-02-29")).toBe("2028. február 29., kedd");
  });

  it("has nothing to say about a malformed key", () => {
    expect(formatHungarianDate("")).toBe("");
    expect(formatHungarianDate("2027-2-27")).toBe("");
    expect(formatHungarianDate("2027-13-40")).toBe("");
  });
});

describe("formatShortDay", () => {
  it("writes a day key as the year-bearing short Hungarian date", () => {
    expect(formatShortDay("2027-02-27")).toBe("2027. febr. 27.");
    expect(formatShortDay("2026-12-11")).toBe("2026. dec. 11.");
    expect(formatShortDay("2025-12-25")).toBe("2025. dec. 25.");
  });

  it("reads the key as a calendar day, never as an instant", () => {
    // A key at either edge of the calendar is formatted as that same day.
    expect(formatShortDay("2027-01-01")).toBe("2027. jan. 1.");
    expect(formatShortDay("2027-12-31")).toBe("2027. dec. 31.");
  });

  it("has nothing to say about a malformed key", () => {
    expect(formatShortDay("")).toBe("");
    expect(formatShortDay("2027-2-27")).toBe("");
    expect(formatShortDay("2027-13-40")).toBe("");
  });
});

describe("liturgicalDateKey", () => {
  it("uses the Budapest day, not the device day", () => {
    expect(liturgicalDateKey(new Date("2026-12-10T10:00:00Z"))).toBe("2026-12-10");
    expect(liturgicalDateKey(new Date("2026-12-10T23:30:00Z"))).toBe("2026-12-11");
  });

  it("changes the key at Budapest midnight in winter and summer", () => {
    // Winter: Europe/Budapest is UTC+1, so midnight is 23:00 UTC.
    expect(liturgicalDateKey(new Date("2026-12-10T22:59:59Z"))).toBe("2026-12-10");
    expect(liturgicalDateKey(new Date("2026-12-10T23:00:00Z"))).toBe("2026-12-11");
    // Summer: Europe/Budapest is UTC+2, so midnight is 22:00 UTC.
    expect(liturgicalDateKey(new Date("2026-07-01T21:59:59Z"))).toBe("2026-07-01");
    expect(liturgicalDateKey(new Date("2026-07-01T22:00:00Z"))).toBe("2026-07-02");
  });
});
