/**
 * The Screen Wake Lock, and the one platform trap under it (ADR-0004).
 *
 * WebKit treats the wake-lock permission as a prompt and grants it only while
 * the page holds transient activation — a user gesture (see
 * `WakeLock::request` in WebCore). A request made while the page loads is
 * therefore refused on iOS, in a Safari tab and in the home-screen app alike,
 * and asking again from a `visibilitychange` does not help: no gesture ever
 * happened. The first granted request authorises later ones, so the shell asks
 * from every gesture and this keeper keeps the sentinel in between.
 */

/** The slice of `WakeLockSentinel` the keeper uses. */
export interface WakeLockSentinelLike {
  readonly released: boolean;
  release(): Promise<void>;
  addEventListener(type: string, listener: () => void): void;
}

export interface WakeLockKeeper {
  /** Asks for the screen lock unless one is held or a request is in flight. */
  acquire(): Promise<void>;
}

/** `request` is `navigator.wakeLock.request`, absent where the API is. */
export function createWakeLockKeeper(
  request: ((type: "screen") => Promise<WakeLockSentinelLike>) | undefined,
): WakeLockKeeper {
  let sentinel: WakeLockSentinelLike | null = null;
  let pending = false;

  const held = (): boolean => sentinel !== null && !sentinel.released;

  const acquire = async (): Promise<void> => {
    if (request === undefined || pending || held()) return;

    pending = true;
    try {
      // Keeping the sentinel here keeps it from being collected; the platform
      // releases it when the app goes to the background.
      const granted = await request("screen");
      sentinel = granted;
      granted.addEventListener("release", () => {
        if (sentinel === granted) sentinel = null;
      });
    } catch {
      // A refused request only costs the lock itself (ADR-0008); the next
      // gesture asks again.
      sentinel = null;
    } finally {
      pending = false;
    }
  };

  return { acquire };
}
