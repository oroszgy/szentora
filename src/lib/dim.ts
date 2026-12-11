/**
 * Dim levels, as decided in ADR-0003.
 *
 * The level is the opacity of one black veil over the whole app: 0 is untouched,
 * DIM_CEILING is as dark as the app ever gets. A drag maps 0.6 of the viewport
 * height to a full unit of level, so a normal thumb movement covers the range.
 */

/** The app never goes fully black — a black screen reads as a crash (ADR-0003). */
export const DIM_CEILING = 0.92;

/** A drag over 60% of the viewport height covers a full unit of level. */
export const DRAG_SPAN = 0.6;

/** Below this the level counts as "full brightness" for a double tap. */
export const NIGHT_GUARD = 0.01;

/** localStorage key of the remembered level. */
export const DIM_STORAGE_KEY = "szentora.dim";

/** A level outside 0…DIM_CEILING, or not a number at all, becomes a valid one. */
export function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.min(DIM_CEILING, Math.max(0, level));
}

/**
 * The level after dragging `dyPx` down from `startLevel`. Positive dy dims
 * (the finger moves down), negative dy brightens. A zero, negative or nonsense
 * viewport height leaves the starting level alone.
 */
export function levelAfterDrag(startLevel: number, dyPx: number, viewportHeightPx: number): number {
  const start = clampLevel(startLevel);
  if (!Number.isFinite(dyPx)) return start;
  if (!Number.isFinite(viewportHeightPx) || viewportHeightPx <= 0) return start;
  return clampLevel(start + dyPx / (viewportHeightPx * DRAG_SPAN));
}

/**
 * The level a double tap lands on: the night step from full brightness, and
 * full brightness from anywhere else. Near zero counts as full brightness, so a
 * level of 0.005 left by a shaky drag still toggles into the night step.
 */
export function toggleNight(level: number, nightStep: number): number {
  return clampLevel(level) <= NIGHT_GUARD ? clampLevel(nightStep) : 0;
}

/** Reads the level written by the app; a missing or malformed value is 0. */
export function parseLevel(raw: string | null): number {
  if (raw === null || raw.trim() === "") return 0;
  return clampLevel(Number(raw));
}
