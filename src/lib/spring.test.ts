import { describe, expect, it } from "vitest";
import {
  EASING_SAMPLES,
  SETTLE_SPRING,
  settleDurationMs,
  settleTransition,
  springEasing,
  springStep,
} from "./spring";

/** The numbers of a generated `linear()` easing, in order. */
function easingValues(easing: string): number[] {
  return easing
    .replace(/^linear\(/, "")
    .replace(/\)$/, "")
    .split(",")
    .map((value) => Number(value.trim()));
}

describe("springStep", () => {
  it("starts at zero and ends at rest", () => {
    expect(springStep(SETTLE_SPRING, 0)).toBe(0);
    expect(springStep(SETTLE_SPRING, 2)).toBeCloseTo(1, 6);
  });

  it("never overshoots a critically damped spring", () => {
    const critical = { response: 0.4, damping: 1 };
    for (let t = 0; t <= 1; t += 0.01) {
      expect(springStep(critical, t)).toBeLessThanOrEqual(1);
    }
  });

  it("overshoots only slightly at 0.9 damping", () => {
    let peak = 0;
    for (let t = 0; t <= 1; t += 0.005) peak = Math.max(peak, springStep(SETTLE_SPRING, t));
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.01);
  });

  it("rises monotonically toward rest", () => {
    expect(springStep(SETTLE_SPRING, 0.1)).toBeLessThan(springStep(SETTLE_SPRING, 0.2));
    expect(springStep(SETTLE_SPRING, 0.2)).toBeLessThan(springStep(SETTLE_SPRING, 0.3));
    expect(springStep(SETTLE_SPRING, 0.3)).toBeLessThan(springStep(SETTLE_SPRING, 0.5));
  });

  it("treats a time before the start as the start", () => {
    expect(springStep(SETTLE_SPRING, -0.5)).toBe(0);
  });
});

describe("settleDurationMs", () => {
  it("is a page-turn's worth of time: a third of a second to most of one", () => {
    const ms = settleDurationMs(SETTLE_SPRING);
    expect(ms).toBeGreaterThanOrEqual(350);
    expect(ms).toBeLessThanOrEqual(750);
  });

  it("shortens with a shorter response", () => {
    expect(settleDurationMs({ response: 0.2, damping: 0.9 })).toBeLessThan(
      settleDurationMs(SETTLE_SPRING),
    );
  });

  it("ends where the spring has really stopped", () => {
    const seconds = settleDurationMs(SETTLE_SPRING) / 1000;
    expect(Math.abs(springStep(SETTLE_SPRING, seconds) - 1)).toBeLessThan(0.002);
  });
});

describe("springEasing", () => {
  it("is a CSS linear() curve with the sampled values in order", () => {
    const easing = springEasing(SETTLE_SPRING);
    expect(easing.startsWith("linear(0,")).toBe(true);
    expect(easing.endsWith(", 1)")).toBe(true);
    expect(easingValues(easing)).toHaveLength(EASING_SAMPLES);
  });

  it("is a smooth rise that ends exactly at rest", () => {
    const values = easingValues(springEasing(SETTLE_SPRING));
    expect(values[0]).toBe(0);
    expect(values.at(-1)).toBe(1);
    for (const value of values) {
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1.01);
    }
    // A rise, or the tenth-of-a-percent dip of a spring coming back past rest.
    for (let i = 1; i < values.length; i += 1) {
      const step = values[i]! - values[i - 1]!;
      expect(step).toBeGreaterThanOrEqual(-0.002);
      expect(step).toBeLessThan(0.25);
    }
  });

  it("is stable: the same spring always paints the same string", () => {
    expect(springEasing(SETTLE_SPRING)).toBe(springEasing(SETTLE_SPRING));
  });

  it("carries a damping of its own, so a less damped spring can be asked for", () => {
    const soft = easingValues(springEasing({ response: 0.4, damping: 0.5 }));
    expect(Math.max(...soft)).toBeGreaterThan(1);
  });

  it("degrades to a straight line rather than throwing on a nonsense spec", () => {
    expect(springEasing({ response: 0, damping: 1 })).toBe("linear");
    expect(springEasing({ response: 0.4, damping: 0 })).toBe("linear");
    expect(springEasing({ response: Number.NaN, damping: 1 })).toBe("linear");
  });
});

describe("settleTransition", () => {
  it("is the transform transition the track is painted with", () => {
    const transition = settleTransition(SETTLE_SPRING);
    expect(transition.startsWith(`transform ${settleDurationMs(SETTLE_SPRING)}ms linear(0,`)).toBe(
      true,
    );
    expect(transition.endsWith(", 1)")).toBe(true);
  });

  it("is instant for a nonsense spec", () => {
    expect(settleTransition({ response: 0, damping: 1 })).toBe("transform 0ms linear");
  });
});
