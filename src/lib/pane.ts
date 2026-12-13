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
 * A screen's day is stale exactly when it is not the current Budapest day
 * (#14). One predicate serves the clock's date tail and the run's held day; it
 * is a fact about keys, never about a failed fetch.
 */
export function isStaleDay(dayKey: string, now: Date): boolean {
  return dayKey !== liturgicalDateKey(now);
}
