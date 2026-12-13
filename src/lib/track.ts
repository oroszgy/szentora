/**
 * Where the horizontal track can be, measured from the clock: 0 shows the
 * clock, one viewport width to the right the adoration screen, and one width
 * to the left per reading screen — the gospel first, then the earlier readings
 * outward (ADR-0001, ADR-0009, ADR-0013).
 *
 * The row is therefore `adoration | clock | reading 1 | reading 2 | …`. A
 * leftward drag moves forward along it (into the gospel, then on through the
 * readings) and a rightward drag moves back, so a page turn is the direction a
 * page turn goes. Every stop leaves toward the clock the way it arrived.
 *
 * The finger owns the drag, and the drag owns the edges: inside a screen's span
 * the track follows at 1:1, past it the track gives by UIScrollView's rubber
 * band rather than stopping dead (ADR-0012). A wing's drag cannot land past the
 * clock — the reading screens sit on its other side — so one gesture moves one
 * screen (ADR-0011, ADR-0013).
 *
 * The release is a throw, not a position: the track projects the finger's speed
 * half a second onward and commits if that lands past the threshold. The clock
 * needs half a screen, a wing a quarter, because leaving home should cost more
 * than coming back to it (ADR-0012).
 */

/** The stops on the track, from the adoration screen to the last reading. */
export type TrackStop =
  { kind: "adoration" } | { kind: "clock" } | { kind: "reading"; index: number };

/** The clock's stop, the resting place the app opens on and returns to. */
export const CLOCK: TrackStop = { kind: "clock" };

/** The share of the viewport the clock must throw past to leave it. */
export const CLOCK_COMMIT_FRACTION = 0.5;

/** The share of the viewport a wing must throw past to leave it. */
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

/** How many reading screens the row holds; a day with no readings holds none. */
function usableRun(runLength: number): number {
  return Number.isFinite(runLength) && runLength > 0 ? Math.floor(runLength) : 0;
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

/** One reading screen's index, never below the first; a broken one is the first. */
function readingIndex(index: number): number {
  return Number.isFinite(index) ? Math.max(Math.round(index), 1) : 1;
}

/** Where a stop rests on the track, measured from the clock. */
export function restingDx(stop: TrackStop, viewportWidth: number): number {
  const width = usableWidth(viewportWidth) ? viewportWidth : 0;
  if (stop.kind === "adoration") return width;
  if (stop.kind === "clock") return 0;
  return -readingIndex(stop.index) * width;
}

/**
 * Where a drag that began on `stop` puts the track, measured from the clock.
 * Inside the stop's own screen and its two neighbours it follows the finger;
 * outside — at the clock, at the far end of the reading run, at the track's
 * ends — the same rubber band as a native scroller gives (ADR-0012). A drag
 * moves one screen, so a reading may be pulled a little past its neighbour but
 * never lands there (ADR-0011, ADR-0013).
 */
export function dragTrackDx(
  stop: TrackStop,
  dx: number,
  viewportWidth: number,
  runLength: number,
): number {
  if (!usableWidth(viewportWidth)) return 0;
  const rest = restingDx(stop, viewportWidth);
  if (!Number.isFinite(dx)) return rest;

  // One screen to either side, and never past the row's own ends.
  const min = Math.max(-usableRun(runLength) * viewportWidth, rest - viewportWidth);
  const max = Math.min(viewportWidth, rest + viewportWidth);
  const raw = rest + dx;

  if (raw > max) return max + rubberBand(raw - max, viewportWidth);
  if (raw < min) return min - rubberBand(min - raw, viewportWidth);
  return raw;
}

/**
 * The CSS translateX of the track for a position `dx` from the clock. The
 * adoration screen is first in the markup and the clock second, so one
 * viewport width of base offset puts the clock in view at dx 0 and each
 * reading screen one width further left.
 */
export function trackOffset(dx: number, viewportWidth: number): number {
  const base = usableWidth(viewportWidth) ? viewportWidth : 0;
  return (Number.isFinite(dx) ? dx : 0) - base;
}

/**
 * The stop a released drag commits to, or null when it snaps back: the
 * projected end of the throw decides, so a quick flick crosses from a short
 * distance and a slow drag has to travel the threshold (ADR-0012). A leftward
 * release moves forward along the row, a rightward one back; the clock is the
 * only stop that costs half a screen, and the adoration screen is the row's
 * end, so nothing lies beyond it.
 */
export function commitStop(
  stop: TrackStop,
  dx: number,
  velocity: number,
  viewportWidth: number,
  runLength: number,
): TrackStop | null {
  if (!usableWidth(viewportWidth) || !Number.isFinite(dx)) return null;

  const speed = Number.isFinite(velocity) ? velocity : 0;
  const projected = dx + speed * PROJECTION_S;
  const span =
    viewportWidth * (stop.kind === "clock" ? CLOCK_COMMIT_FRACTION : WING_COMMIT_FRACTION);

  if (projected <= -span) {
    // Forward: the reading run from the clock, the next reading from a screen,
    // and back to the clock from the adoration screen.
    if (stop.kind === "clock") {
      return usableRun(runLength) > 0 ? { kind: "reading", index: 1 } : null;
    }
    if (stop.kind === "adoration") return CLOCK;
    const index = Math.min(readingIndex(stop.index), Math.max(usableRun(runLength), 1));
    return index < usableRun(runLength) ? { kind: "reading", index: index + 1 } : null;
  }

  if (projected >= span) {
    // Back: the previous reading, or the clock from the first one; the
    // adoration screen is the row's start and has nowhere further to go.
    if (stop.kind === "adoration") return null;
    if (stop.kind === "clock") return { kind: "adoration" };
    const index = Math.min(readingIndex(stop.index), Math.max(usableRun(runLength), 1));
    return index > 1 ? { kind: "reading", index: index - 1 } : CLOCK;
  }

  return null;
}
