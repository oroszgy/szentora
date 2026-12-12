import { describe, expect, it } from "vitest";
import { HINT_SEEN_VALUE, parseHintSeen } from "./hint";

describe("parseHintSeen", () => {
  it("shows the hint when nothing is stored", () => {
    expect(parseHintSeen(null)).toBe(false);
  });

  it("shows the hint for a value it did not write", () => {
    expect(parseHintSeen("")).toBe(false);
    expect(parseHintSeen("false")).toBe(false);
    expect(parseHintSeen("1")).toBe(false);
  });

  it("hides the hint once the first back-swipe has been learned", () => {
    expect(parseHintSeen(HINT_SEEN_VALUE)).toBe(true);
  });
});
