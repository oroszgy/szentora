import { describe, expect, it } from "vitest";
import {
  DEFAULT_NIGHT_STEP,
  clampNightStep,
  formatNightStep,
  parseSettings,
  serializeSettings,
} from "./settings";

describe("defaults", () => {
  it("uses 0.6 as the night step", () => {
    expect(DEFAULT_NIGHT_STEP).toBe(0.6);
    expect(parseSettings(null)).toEqual({ nightStep: 0.6 });
  });
});

describe("parseSettings", () => {
  it("reads a stored night step", () => {
    expect(parseSettings('{"nightStep":0.5}')).toEqual({ nightStep: 0.5 });
    expect(parseSettings('{"nightStep":0.2}')).toEqual({ nightStep: 0.2 });
    expect(parseSettings('{"nightStep":0.92}')).toEqual({ nightStep: 0.92 });
  });

  it("clamps on read", () => {
    expect(parseSettings('{"nightStep":0.1}')).toEqual({ nightStep: 0.2 });
    expect(parseSettings('{"nightStep":1}')).toEqual({ nightStep: 0.92 });
    expect(parseSettings('{"nightStep":-0.4}')).toEqual({ nightStep: 0.2 });
    expect(parseSettings('{"nightStep":0.555}')).toEqual({ nightStep: 0.56 });
  });

  it("falls back to the default for malformed JSON", () => {
    expect(parseSettings("not json")).toEqual({ nightStep: 0.6 });
    expect(parseSettings("{")).toEqual({ nightStep: 0.6 });
    expect(parseSettings('"0.4"')).toEqual({ nightStep: 0.6 });
    expect(parseSettings("null")).toEqual({ nightStep: 0.6 });
    expect(parseSettings("")).toEqual({ nightStep: 0.6 });
  });

  it("falls back to the default for a missing or non-numeric night step", () => {
    expect(parseSettings("{}")).toEqual({ nightStep: 0.6 });
    expect(parseSettings('{"nightStep":"0.5"}')).toEqual({ nightStep: 0.6 });
    expect(parseSettings('{"nightStep":null}')).toEqual({ nightStep: 0.6 });
    expect(parseSettings('{"nightStep":true}')).toEqual({ nightStep: 0.6 });
  });
});

describe("serializeSettings", () => {
  it("round-trips through parse", () => {
    const settings = { nightStep: 0.42 };
    expect(parseSettings(serializeSettings(settings))).toEqual(settings);
  });

  it("writes the night step as JSON", () => {
    expect(serializeSettings({ nightStep: 0.6 })).toBe('{"nightStep":0.6}');
  });

  it("writes a clamped night step", () => {
    expect(parseSettings(serializeSettings({ nightStep: 4 }))).toEqual({ nightStep: 0.92 });
  });
});

describe("clampNightStep", () => {
  it("keeps the 0.2–0.92 range and rounds to the slider's step", () => {
    expect(clampNightStep(0.35)).toBe(0.35);
    expect(clampNightStep(0.199)).toBe(0.2);
    expect(clampNightStep(0.95)).toBe(0.92);
    expect(clampNightStep(0.3333)).toBe(0.33);
    expect(clampNightStep(Number.NaN)).toBe(DEFAULT_NIGHT_STEP);
  });
});

describe("formatNightStep", () => {
  it("writes Hungarian decimals without a padded zero", () => {
    expect(formatNightStep(0.6)).toBe("0,6");
    expect(formatNightStep(0.2)).toBe("0,2");
    expect(formatNightStep(0.92)).toBe("0,92");
    expect(formatNightStep(0.55)).toBe("0,55");
  });

  it("rounds to the slider's step and clamps before formatting", () => {
    expect(formatNightStep(0.3333)).toBe("0,33");
    expect(formatNightStep(0.004)).toBe("0,2");
    expect(formatNightStep(4)).toBe("0,92");
    expect(formatNightStep(Number.NaN)).toBe("0,6");
  });
});
