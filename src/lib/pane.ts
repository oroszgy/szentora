import type { Reading } from "./readings";
import { liturgicalDateKey } from "./time";

/**
 * What the reading run holds: the day the clock was painting when the run
 * opened, that day's readings in the app's own order — the gospel first
 * (ADR-0013) — and which screen the reader is on, counted from the gospel as 1.
 * The run never follows the clock into a new day: a captured text has a date,
 * and the same kind is a different reading tomorrow (#14, ADR-0010).
 */
export type HeldRun = { dayKey: string; readings: Reading[]; index: number };

/** The reading the open run's current screen shows, or null when no run is open. */
export function currentReading(run: HeldRun | null): Reading | null {
  return run === null ? null : (run.readings[run.index - 1] ?? null);
}

/**
 * Whether a reading screen carries a date tail: its day key is not the current
 * Budapest day, whether that is a stale held day or a deliberately chosen one
 * (ADR-0010, ADR-0014). Derived from keys alone, never from a failed fetch.
 */
export function hasDateTail(dayKey: string, now: Date): boolean {
  return dayKey !== liturgicalDateKey(now);
}

/**
 * Whether a foreground return enters a new Budapest day since the app last
 * observed one (ADR-0010, ADR-0014). The decision compares the observed
 * Budapest date with now, never the held run's day key: a reading on a chosen
 * day is not stale, and a same-day return leaves it exactly where it was.
 */
export function foregroundEntersNewDay(lastObservedDayKey: string, now: Date): boolean {
  return liturgicalDateKey(now) !== lastObservedDayKey;
}

/**
 * Whether the painted day is a stale day: today's own day still painted after
 * the Budapest date moved on or the new day failed to land (ADR-0010,
 * ADR-0014). A day ahead of today is not stale, and a chosen day is deliberate,
 * never stale.
 */
export function isStaleDay(
  shownKey: string | null,
  now: Date,
  chosenKey: string | null = null,
): boolean {
  if (shownKey === null || shownKey === chosenKey) return false;
  return shownKey < liturgicalDateKey(now);
}
