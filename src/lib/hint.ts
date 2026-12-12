/**
 * The one-time back-swipe hint (ADR-0011). It shows on both wings until the
 * first successful back-swipe, then never returns; one small stored value
 * remembers that.
 */
export const HINT_STORAGE_KEY = "szentora.hint";

/** The stored value that says the hint has been learned. */
export const HINT_SEEN_VALUE = "seen";

/** Anything but the learned value means the hint still shows. */
export function parseHintSeen(raw: string | null): boolean {
  return raw === HINT_SEEN_VALUE;
}
