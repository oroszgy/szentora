/**
 * The settle: the track's arrival at a screen, as a damped spring (ADR-0012).
 *
 * iOS settles a page with a spring, not a duration-and-curve pair: the response
 * sets how quick it is and the damping how much it overshoots. CSS has no
 * spring, but it has `linear()`, so this module samples the spring's step
 * response into an easing string once and hands the shell a plain transition.
 * That keeps the shell free of an animation loop, keeps the motion a pure
 * function of the spec, and leaves `prefers-reduced-motion` to the stylesheet.
 *
 * The numbers are Apple's grammar rather than Apple's — see ADR-0012 for what is
 * documented and what is reconstruction.
 */

/** A spring in Apple's vocabulary: a period and a damping ratio. */
export type SpringSpec = {
  /** The period of one oscillation, in seconds (SwiftUI's `response`). */
  response: number;
  /** 1 is critically damped and never overshoots; below 1 bounces a little. */
  damping: number;
};

/**
 * The track's settle. A page turn is not an elastic toy: it arrives just past
 * rest and stops, so the damping sits at 0.9 — a tenth of a percent of
 * overshoot, invisible, but enough to keep the last frames alive.
 */
export const SETTLE_SPRING: SpringSpec = { response: 0.42, damping: 0.9 };

/** How many points the generated easing carries: enough to read as smooth. */
export const EASING_SAMPLES = 24;

/** Within this of rest the spring has arrived. */
const SETTLED_TOLERANCE = 0.001;

/** The longest a settle may be measured as; a broken spec cannot hang the app. */
const SETTLE_SEARCH_MS = 4_000;

function usableSpec(spec: SpringSpec): boolean {
  return (
    Number.isFinite(spec.response) &&
    spec.response > 0 &&
    Number.isFinite(spec.damping) &&
    spec.damping > 0
  );
}

/**
 * The spring's step response at `t` seconds: 0 at the start, approaching 1.
 * Critically damped and over-damped springs are solved closed-form; a spring
 * that cannot be described at all jumps straight to rest.
 */
export function springStep(spec: SpringSpec, t: number): number {
  if (!Number.isFinite(t) || t <= 0) return 0;
  if (!usableSpec(spec)) return 1;

  const omega = (2 * Math.PI) / spec.response;
  const damping = spec.damping;

  if (damping >= 1) return 1 - Math.exp(-omega * t) * (1 + omega * t);

  const damped = omega * Math.sqrt(1 - damping * damping);
  const decay = Math.exp(-damping * omega * t);
  return 1 - decay * (Math.cos(damped * t) + ((damping * omega) / damped) * Math.sin(damped * t));
}

/**
 * How long the spring takes to arrive, from the last moment it was still more
 * than a thousandth away. Measured rather than solved, so a bouncier spring
 * (which crosses rest on its way past) cannot be mistaken for a settled one.
 */
export function settleDurationMs(spec: SpringSpec): number {
  if (!usableSpec(spec)) return 0;

  let arrived = 0;
  for (let ms = 1; ms <= SETTLE_SEARCH_MS; ms += 1) {
    if (Math.abs(springStep(spec, ms / 1000) - 1) > SETTLED_TOLERANCE) arrived = ms;
  }
  return arrived + 1;
}

/**
 * The spring as a CSS easing: the step response sampled evenly over the settle,
 * so `linear(…)` over `settleDurationMs` is the spring. The ends are forced to
 * exactly 0 and 1, or a transition would leave a fraction of a pixel behind.
 */
export function springEasing(spec: SpringSpec, samples = EASING_SAMPLES): string {
  if (!usableSpec(spec) || !Number.isFinite(samples) || samples < 2) return "linear";

  const duration = settleDurationMs(spec) / 1000;
  const values: string[] = [];
  for (let i = 0; i < samples; i += 1) {
    const t = (i / (samples - 1)) * duration;
    const value = i === samples - 1 ? 1 : i === 0 ? 0 : springStep(spec, t);
    values.push(String(Number(value.toFixed(4))));
  }
  return `linear(${values.join(", ")})`;
}

/** The whole transition, ready to assign: `transform 521ms linear(…)`. */
export function settleTransition(spec: SpringSpec): string {
  return `transform ${settleDurationMs(spec)}ms ${springEasing(spec)}`;
}
