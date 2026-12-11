import type { Reading } from "./readings";
import { liturgicalDateKey } from "./time";

/**
 * What the reading pane holds: the day the clock was painting when a line was
 * tapped, and that line. The pane never follows the clock into a new day — a
 * captured text has a date, and the same kind is a different reading tomorrow
 * (#14).
 */
export type HeldReading = { dayKey: string; reading: Reading };

/**
 * A screen's day is stale exactly when it is not the current Budapest day
 * (#14). One predicate serves the clock's date tail and the pane's held day;
 * it is a fact about keys, never about a failed fetch.
 */
export function isStaleDay(dayKey: string, now: Date): boolean {
  return dayKey !== liturgicalDateKey(now);
}
