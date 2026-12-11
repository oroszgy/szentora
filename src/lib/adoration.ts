/**
 * The adoration feed's two decisions that do not need a DOM: whether the live
 * embed can be shown at all, and what URL it is mounted with (ADR-0005).
 */

/** The live embed needs the network; without one the screen shows the fallback. */
export type AdorationView = "player" | "offline";

export function adorationView(online: boolean): AdorationView {
  return online ? "player" : "offline";
}

/**
 * The YouTube embed for the feed, muted and inline so iOS lets it autoplay.
 * A feed that ends cannot be detected from outside the iframe; the watch URL
 * is the remedy (ADR-0005).
 */
export function adorationEmbedUrl(videoId: string): string {
  return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&mute=1&playsinline=1`;
}
