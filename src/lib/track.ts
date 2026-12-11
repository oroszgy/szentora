/**
 * Where the horizontal track can be. 0 shows the clock, one viewport width to
 * the left shows the adoration screen. The track follows a finger only within
 * those two edges, so a drag rightwards from the clock has nothing to reveal.
 */
export function clampTrackDx(dx: number, viewportWidth: number): number {
  if (!Number.isFinite(dx) || !Number.isFinite(viewportWidth) || viewportWidth <= 0) return 0;
  if (dx > 0) return 0;
  return Math.max(-viewportWidth, dx);
}
