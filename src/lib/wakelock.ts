/**
 * The Screen Wake Lock decision (ADR-0004).
 *
 * The shell owns the browser API: it asks for the lock and passes back what
 * happened. This module only decides the one quiet line, so the copy and the
 * "stay silent while asking" rule are testable without a DOM.
 */

/** Shown only while the screen can actually sleep, never as an error banner. */
export const WAKE_LOCK_HINT = "A képernyő elaludhat.";

/**
 * `unsupported`: no Screen Wake Lock API (an older iPhone or a browser tab).
 * `requesting`: a request is in flight; silence so the line does not flash.
 * `granted`: the sentinel is held; silence.
 * `rejected`: the request failed; the screen may sleep.
 * `released`: the system dropped a held lock; the screen may sleep again.
 */
export type WakeLockStatus = "unsupported" | "requesting" | "granted" | "rejected" | "released";

/** The quiet line to show, or null when there is nothing honest to say. */
export function wakeLockHint(status: WakeLockStatus): string | null {
  return status === "granted" || status === "requesting" ? null : WAKE_LOCK_HINT;
}
