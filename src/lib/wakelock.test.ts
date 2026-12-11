import { describe, expect, it } from "vitest";
import { WAKE_LOCK_HINT, wakeLockHint } from "./wakelock";

describe("wakeLockHint", () => {
  it("tells the user the screen may sleep when the API is missing", () => {
    expect(wakeLockHint("unsupported")).toBe("A képernyő elaludhat.");
  });

  it("tells the user the screen may sleep when the request was rejected", () => {
    expect(wakeLockHint("rejected")).toBe("A képernyő elaludhat.");
  });

  it("tells the user the screen may sleep after the system released the lock", () => {
    expect(wakeLockHint("released")).toBe("A képernyő elaludhat.");
  });

  it("says nothing while the lock is held", () => {
    expect(wakeLockHint("granted")).toBeNull();
  });

  it("says nothing while the lock is still being requested, so the line does not flash", () => {
    expect(wakeLockHint("requesting")).toBeNull();
  });

  it("keeps the exact Hungarian copy", () => {
    expect(WAKE_LOCK_HINT).toBe("A képernyő elaludhat.");
  });
});
