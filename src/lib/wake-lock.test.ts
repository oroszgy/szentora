import { describe, expect, it } from "vitest";
import { createWakeLockKeeper, type WakeLockSentinelLike } from "./wake-lock";

/** A sentinel the test can release the way the platform does. */
function fakeSentinel(): WakeLockSentinelLike & { releaseFromPlatform: () => void } {
  const listeners: Array<() => void> = [];
  const sentinel = {
    released: false,
    release: async (): Promise<void> => {
      sentinel.released = true;
    },
    addEventListener: (type: string, listener: () => void): void => {
      if (type === "release") listeners.push(listener);
    },
    releaseFromPlatform: (): void => {
      sentinel.released = true;
      for (const listener of listeners) listener();
    },
  };
  return sentinel;
}

/** A requester that hands out prepared sentinels and counts the asks. */
function preparedRequester(outcomes: Array<WakeLockSentinelLike | Error>): {
  request: () => Promise<WakeLockSentinelLike>;
  asks: () => number;
} {
  let asks = 0;
  return {
    request: async (): Promise<WakeLockSentinelLike> => {
      const outcome = outcomes[asks];
      asks += 1;
      if (outcome === undefined) throw new Error("no outcome prepared");
      if (outcome instanceof Error) throw outcome;
      return outcome;
    },
    asks: () => asks,
  };
}

describe("createWakeLockKeeper", () => {
  it("holds one lock however often the app asks", async () => {
    const requester = preparedRequester([fakeSentinel()]);
    const keeper = createWakeLockKeeper(requester.request);

    await keeper.acquire();
    await keeper.acquire();
    await keeper.acquire();

    expect(requester.asks()).toBe(1);
  });

  it("asks again once the platform has released the lock", async () => {
    const first = fakeSentinel();
    const requester = preparedRequester([first, fakeSentinel()]);
    const keeper = createWakeLockKeeper(requester.request);

    await keeper.acquire();
    first.releaseFromPlatform();
    await keeper.acquire();

    expect(requester.asks()).toBe(2);
  });

  it("is not wedged by a refused request", async () => {
    const requester = preparedRequester([new Error("NotAllowedError"), fakeSentinel()]);
    const keeper = createWakeLockKeeper(requester.request);

    await keeper.acquire();
    await keeper.acquire();

    expect(requester.asks()).toBe(2);
  });

  it("does not stack requests while one is in flight", async () => {
    let grant: ((sentinel: WakeLockSentinelLike) => void) | undefined;
    let asks = 0;
    const keeper = createWakeLockKeeper(
      () =>
        new Promise<WakeLockSentinelLike>((resolve) => {
          asks += 1;
          grant = resolve;
        }),
    );

    const first = keeper.acquire();
    const second = keeper.acquire();
    grant?.(fakeSentinel());
    await Promise.all([first, second]);

    expect(asks).toBe(1);
  });

  it("asks for nothing when the API is missing", async () => {
    const keeper = createWakeLockKeeper(undefined);

    await expect(keeper.acquire()).resolves.toBeUndefined();
  });

  it("asks for a gesture when the refusal is permission", async () => {
    const requester = preparedRequester([
      new DOMException("Permission was denied", "NotAllowedError"),
    ]);
    const keeper = createWakeLockKeeper(requester.request);

    await keeper.acquire();

    expect(keeper.needsGesture()).toBe(true);
  });

  it("stays quiet when the failure is not about permission", async () => {
    const requester = preparedRequester([
      new DOMException("Document is hidden", "InvalidStateError"),
    ]);
    const keeper = createWakeLockKeeper(requester.request);

    await keeper.acquire();

    expect(keeper.needsGesture()).toBe(false);
  });

  it("drops the ask once a gesture wins the lock", async () => {
    const requester = preparedRequester([
      new DOMException("Permission was denied", "NotAllowedError"),
      fakeSentinel(),
    ]);
    const keeper = createWakeLockKeeper(requester.request);

    await keeper.acquire();
    await keeper.acquire();

    expect(keeper.needsGesture()).toBe(false);
  });

  it("tells a subscriber when the ask comes and goes", async () => {
    const requester = preparedRequester([
      new DOMException("Permission was denied", "NotAllowedError"),
      fakeSentinel(),
    ]);
    const keeper = createWakeLockKeeper(requester.request);
    const seen: boolean[] = [];
    keeper.onChange((needsGesture) => seen.push(needsGesture));

    await keeper.acquire();
    await keeper.acquire();

    expect(seen).toEqual([true, false]);
  });
});
