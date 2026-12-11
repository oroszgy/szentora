import { describe, expect, it } from "vitest";
import { adorationEmbedUrl, adorationView } from "./adoration";

describe("adorationView", () => {
  it("shows the player only when there is a network", () => {
    expect(adorationView(true)).toBe("player");
    expect(adorationView(false)).toBe("offline");
  });
});

describe("adorationEmbedUrl", () => {
  it("is the muted, inline-autoplay EWTN embed", () => {
    expect(adorationEmbedUrl("GBns1m4S1Xk")).toBe(
      "https://www.youtube.com/embed/GBns1m4S1Xk?autoplay=1&mute=1&playsinline=1",
    );
  });
});
