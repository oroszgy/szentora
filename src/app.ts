import { formatClock, formatHungarianDate } from "./lib/time";

const TICK_MS = 5_000;

/**
 * Stub shell: it paints the time and nothing else.
 *
 * The rest is deliberate work for later, one ADR each:
 *   readings under the clock      docs/adr/0002
 *   pull-down dim                 docs/adr/0003
 *   wake lock                     docs/adr/0004
 *   swipe to the adoration feed   docs/adr/0001, 0005
 */
export function startApp(): void {
  const clock = document.querySelector<HTMLElement>("#clock");
  const date = document.querySelector<HTMLElement>("#date");
  if (clock === null || date === null) throw new Error("clock markup missing");

  const render = (): void => {
    const now = new Date();
    clock.textContent = formatClock(now);
    date.textContent = formatHungarianDate(now);
  };

  render();
  window.setInterval(render, TICK_MS);
}
