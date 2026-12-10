import { describe, expect, it } from "vitest";
import { formatClock, formatHungarianDate, liturgicalDateKey } from "./time";

describe("formatClock", () => {
  it("always shows two digits and 24 hours", () => {
    expect(formatClock(new Date(2026, 11, 10, 8, 5))).toBe("08:05");
    expect(formatClock(new Date(2026, 11, 10, 23, 59))).toBe("23:59");
    expect(formatClock(new Date(2026, 11, 10, 0, 0))).toBe("00:00");
  });
});

describe("formatHungarianDate", () => {
  it("writes the long Hungarian date", () => {
    expect(formatHungarianDate(new Date(2026, 11, 10, 12))).toBe(
      "2026. december 10., csütörtök",
    );
  });
});

describe("liturgicalDateKey", () => {
  it("uses the Budapest day, not the device day", () => {
    expect(liturgicalDateKey(new Date("2026-12-10T10:00:00Z"))).toBe("2026-12-10");
    expect(liturgicalDateKey(new Date("2026-12-10T23:30:00Z"))).toBe("2026-12-11");
  });
});
