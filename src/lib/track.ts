/**
 * Where the horizontal track can be, measured from the clock: 0 shows the
 * clock, one viewport width to the right shows the reading pane, one width to
 * the left the adoration screen (ADR-0001, ADR-0009).
 *
 * The finger owns the drag, and the drag owns the edges: inside a screen's span
 * the track follows at 1:1, past it the track gives by UIScrollView's rubber
 * band rather than stopping dead (ADR-0012). A wing's drag therefore still
 * cannot carry on into the other wing — the clock is a soft wall, not a hole —
 * but it can be pulled a little past it, and springs back.
 *
 * The release is a throw, not a position: the track projects the finger's speed
 * half a second onward and commits if that lands past the threshold. The
 * clock needs half a screen, a wing a quarter, because leaving home should cost
 * more than coming back to it (ADR-0012, amending ADR-0011).
 */

/** The three screens on the track. The clock is the middle and the resting place. */
export type TrackScreen = "clock" | "reading" | "adoration";

/** The share of the viewport the clock must throw past to leave it. */
export const CLOCK_COMMIT_FRACTION = 0.5;

/** The share of the viewport a wing must throw toward the clock to leave it. */
export const WING_COMMIT_FRACTION = 0.25;

/**
 * How far ahead a release is projected, in seconds. Apple's normal scroll
 * deceleration is 0.998 per millisecond, and `1/(1 - 0.998)` is 499 ms: half a
 * second of the release speed is where the throw would come to rest.
 */
export const PROJECTION_S = 0.5;

/** UIScrollView gives at 55% of the finger as an overscroll begins. */
export const RUBBER_BAND_DAMPING = 0.55;

/** No drag reveals more than this share of a screen, however hard it is pulled. */
export const RUBBER_BAND_MAX_FRACTION = 0.28;

/** A width the geometry can use; zero or NaN means there is nothing to measure yet. */
function usableWidth(width: number): boolean {
  return Number.isFinite(width) && width > 0;
}

/**
 * How far an overscroll of `pull` px shows, past an edge of a `width` px
 * screen: UIScrollView's `c·x·d / (d + c·x)` with c = 0.55, so the first pixels
 * move at 55% of the finger and the curve flattens toward the edge. Capped, so
 * a hard shove never leaves most of a screen of background on show.
 */
export function rubberBand(pull: number, width: number): number {
  if (!Number.isFinite(pull) || pull <= 0 || !usableWidth(width)) return 0;
  const given = (RUBBER_BAND_DAMPING * pull * width) / (width + RUBBER_BAND_DAMPING * pull);
  return Math.min(given, width * RUBBER_BAND_MAX_FRACTION);
}

/** Where a screen rests on the track, measured from the clock. */
function restingDx(screen: TrackScreen, viewportWidth: number): number {
  if (screen === "reading") return viewportWidth;
  if (screen === "adoration") return -viewportWidth;
  return 0;
}

/**
 * Where a drag that began on `screen` puts the track, measured from the clock.
 * Inside the screen's own span it follows the finger; outside it, the same
 * rubber band as a native scroller gives (ADR-0012). A wing's drag stops at the
 * clock, so a reading drag cannot carry on into the feed (ADR-0011).
 */
export function dragTrackDx(screen: TrackScreen, dx: number, viewportWidth: number): number {
  if (!usableWidth(viewportWidth)) return 0;
  const rest = restingDx(screen, viewportWidth);
  if (!Number.isFinite(dx)) return rest;

  const min = screen === "reading" ? 0 : -viewportWidth;
  const max = screen === "adoration" ? 0 : viewportWidth;
  const raw = rest + dx;

  if (raw > max) return max + rubberBand(raw - max, viewportWidth);
  if (raw < min) return min - rubberBand(min - raw, viewportWidth);
  return raw;
}

/**
 * The CSS translateX of the track for a position `dx` from the clock. The
 * reading pane is first in the markup, so one viewport width of base offset
 * puts the clock in view at dx 0.
 */
export function trackOffset(dx: number, viewportWidth: number): number {
  const base = usableWidth(viewportWidth) ? viewportWidth : 0;
  return (Number.isFinite(dx) ? dx : 0) - base;
}

/**
 * The screen a released drag commits to, or null when it snaps back: the
 * projected end of the throw decides, so a quick flick crosses from a short
 * distance and a slow drag has to travel the threshold (ADR-0012). A wing can
 * only ever commit back to the clock.
 */
export function commitScreen(
  screen: TrackScreen,
  dx: number,
  velocity: number,
  viewportWidth: number,
): TrackScreen | null {
  if (!usableWidth(viewportWidth) || !Number.isFinite(dx)) return null;

  const speed = Number.isFinite(velocity) ? velocity : 0;
  const projected = dx + speed * PROJECTION_S;
  const span = viewportWidth * (screen === "clock" ? CLOCK_COMMIT_FRACTION : WING_COMMIT_FRACTION);

  if (screen === "reading") return projected <= -span ? "clock" : null;
  if (screen === "adoration") return projected >= span ? "clock" : null;
  if (projected <= -span) return "adoration";
  if (projected >= span) return "reading";
  return null;
}
