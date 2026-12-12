/**
 * Where the horizontal track can be, measured from the clock: 0 shows the
 * clock, one viewport width to the right shows the reading pane, one width to
 * the left the adoration screen (ADR-0001, ADR-0009). A drag follows the finger
 * only within the screens it may reach: the clock both ways, a wing only back
 * toward the clock, so one gesture moves one screen (ADR-0011).
 */

/** The three screens on the track. The clock is the middle and the resting place. */
export type TrackScreen = "clock" | "reading" | "adoration";

/** A width the geometry can use; zero or NaN means there is nothing to measure yet. */
function usableWidth(width: number): boolean {
  return Number.isFinite(width) && width > 0;
}

/** The track's whole span: from the adoration screen, through the clock, to the reading. */
export function clampTrackDx(dx: number, viewportWidth: number): number {
  if (!Number.isFinite(dx) || !usableWidth(viewportWidth)) return 0;
  return Math.min(viewportWidth, Math.max(-viewportWidth, dx));
}

/**
 * Where a drag that began on `screen` puts the track, measured from the clock.
 * The clock's drag spans both wings; a wing's drag stops at the clock, so a
 * reading drag cannot carry on into the feed (ADR-0011).
 */
export function dragTrackDx(screen: TrackScreen, dx: number, viewportWidth: number): number {
  if (!Number.isFinite(dx) || !usableWidth(viewportWidth)) return 0;
  const rest = screen === "reading" ? viewportWidth : screen === "adoration" ? -viewportWidth : 0;
  const min = screen === "reading" ? 0 : -viewportWidth;
  const max = screen === "adoration" ? 0 : viewportWidth;
  return Math.min(max, Math.max(min, rest + dx));
}

/**
 * The screen a released drag commits to, or null when it snaps back. The
 * reducer has already applied the 25% threshold and handed us `commit`; this
 * only maps the direction: a wing goes back to the clock, the clock goes to
 * the wing the finger moved toward (ADR-0011).
 */
export function commitScreen(
  screen: TrackScreen,
  dx: number,
  viewportWidth: number,
  commit: boolean,
): TrackScreen | null {
  if (!commit || !usableWidth(viewportWidth)) return null;
  if (screen === "reading") return dx < 0 ? "clock" : null;
  if (screen === "adoration") return dx > 0 ? "clock" : null;
  if (dx < 0) return "adoration";
  if (dx > 0) return "reading";
  return null;
}
