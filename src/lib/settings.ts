/**
 * The one setting the app has so far: the night step a double tap jumps to
 * (ADR-0003). Persisted as JSON under SETTINGS_STORAGE_KEY; reads are tolerant
 * because localStorage outlives the code that wrote it.
 */

import { DIM_CEILING } from "./dim";

export const SETTINGS_STORAGE_KEY = "szentora.settings";

export const DEFAULT_NIGHT_STEP = 0.6;

/** The sheet's slider runs from 0.2 to the dim ceiling in 0.01 steps (ADR-0003). */
export const NIGHT_STEP_MIN = 0.2;
export const NIGHT_STEP_MAX = DIM_CEILING;
export const NIGHT_STEP_STEP = 0.01;

export type Settings = { nightStep: number };

export const DEFAULT_SETTINGS: Settings = { nightStep: DEFAULT_NIGHT_STEP };

/** Rounds to the slider's step so a hand-edited value cannot sit between ticks. */
function roundToStep(value: number): number {
  const perUnit = 1 / NIGHT_STEP_STEP;
  return Math.round(value * perUnit) / perUnit;
}

/** Clamps to 0.2–0.92; a nonsense number falls back to the default. */
export function clampNightStep(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_NIGHT_STEP;
  return Math.min(NIGHT_STEP_MAX, Math.max(NIGHT_STEP_MIN, roundToStep(value)));
}

/** Reads stored settings; malformed JSON or a wrong shape is the default. */
export function parseSettings(raw: string | null): Settings {
  if (raw === null) return { ...DEFAULT_SETTINGS };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  if (typeof parsed !== "object" || parsed === null) return { ...DEFAULT_SETTINGS };
  const nightStep: unknown = (parsed as { nightStep?: unknown }).nightStep;
  if (typeof nightStep !== "number" || !Number.isFinite(nightStep)) {
    return { ...DEFAULT_SETTINGS };
  }
  return { nightStep: clampNightStep(nightStep) };
}

/** The JSON the shell writes to localStorage; always a valid, clamped value. */
export function serializeSettings(settings: Settings): string {
  return JSON.stringify({ nightStep: clampNightStep(settings.nightStep) });
}

/**
 * The night step as the sheet shows it: Hungarian decimal comma, no padded
 * trailing zero (0.6 -> "0,6", 0.92 -> "0,92"). Clamped first, so a stray
 * value cannot print outside the slider's range.
 */
export function formatNightStep(value: number): string {
  return clampNightStep(value)
    .toFixed(2)
    .replace(/\.?0+$/, "")
    .replace(".", ",");
}
