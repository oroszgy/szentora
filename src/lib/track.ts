/**
 * Where the horizontal track can be, measured from the clock: 0 shows the
 * clock, one viewport width to the right shows the reading pane, one width to
 * the left the adoration screen (#15). The track follows a finger only within
 * those edges.
 */
export function clampTrackDx(dx: number, viewportWidth: number): number {
  if (!Number.isFinite(dx) || !Number.isFinite(viewportWidth) || viewportWidth <= 0) return 0;
  return Math.min(viewportWidth, Math.max(-viewportWidth, dx));
}
