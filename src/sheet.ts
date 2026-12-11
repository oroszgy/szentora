/**
 * The night-step sheet (ADR-0003): one range input and one `kész` button,
 * mounted once into `#sheet-host`.
 *
 * This module owns only the DOM and its dismissal; the value's persistence and
 * the double tap's reading of it stay in the shell, so the sheet never touches
 * the dim level. The host is inert (`pointer-events: none`) while the sheet is
 * closed and accepts touches only while it is open.
 */

import { READINGS_PROJECT_URL } from "./config";
import {
  NIGHT_STEP_MAX,
  NIGHT_STEP_MIN,
  NIGHT_STEP_STEP,
  clampNightStep,
  formatNightStep,
} from "./lib/settings";

export type SheetOptions = {
  /** The picked value, already clamped to the slider's range. */
  onNightStep: (nightStep: number) => void;
};

export type Sheet = {
  open(nightStep: number): void;
  isOpen(): boolean;
};

export function mountSheet(host: HTMLElement, options: SheetOptions): Sheet {
  const backdrop = document.createElement("div");
  backdrop.className = "sheet-backdrop";
  backdrop.hidden = true;

  const panel = document.createElement("section");
  panel.className = "sheet";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "éjszakai lépés");

  const label = document.createElement("label");
  label.className = "sheet-label";
  label.htmlFor = "night-step";
  label.textContent = "éjszakai lépés";

  const row = document.createElement("div");
  row.className = "sheet-row";

  const slider = document.createElement("input");
  slider.type = "range";
  slider.id = "night-step";
  slider.min = String(NIGHT_STEP_MIN);
  slider.max = String(NIGHT_STEP_MAX);
  slider.step = String(NIGHT_STEP_STEP);

  const value = document.createElement("output");
  value.id = "night-step-value";
  value.className = "sheet-value";
  value.setAttribute("for", "night-step");

  const done = document.createElement("button");
  done.type = "button";
  done.className = "sheet-done";
  done.textContent = "kész";

  // ADR-0008: the credit moved off the clock screen into the sheet. Upstream has
  // no licence, so the record of provenance stays, just out of the way.
  const credit = document.createElement("p");
  credit.className = "sheet-credit";
  const creditLink = document.createElement("a");
  creditLink.href = READINGS_PROJECT_URL;
  creditLink.target = "_blank";
  creditLink.rel = "noreferrer";
  creditLink.textContent = "Napi Lelki Batyu";
  credit.append("Adat: ", creditLink);

  let open = false;

  const show = (nightStep: number): void => {
    const clamped = clampNightStep(nightStep);
    slider.value = String(clamped);
    value.textContent = formatNightStep(clamped);
  };

  const close = (): void => {
    if (!open) return;
    open = false;
    backdrop.hidden = true;
    host.style.pointerEvents = "none";
    slider.blur();
  };

  slider.addEventListener("input", () => {
    const nightStep = clampNightStep(Number(slider.value));
    value.textContent = formatNightStep(nightStep);
    options.onNightStep(nightStep);
  });

  done.addEventListener("click", close);

  // The backdrop is the whole screen behind the panel; a press that started on
  // it dismisses the sheet. A press on the slider that ends outside the panel
  // never passes this check, so a drag cannot dismiss.
  backdrop.addEventListener("pointerdown", (event) => {
    if (event.target === backdrop) close();
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  });

  row.append(slider, value);
  panel.append(label, row, done, credit);
  backdrop.append(panel);
  host.append(backdrop);

  return {
    open(nightStep: number): void {
      show(nightStep);
      open = true;
      backdrop.hidden = false;
      host.style.pointerEvents = "auto";
      slider.focus({ preventScroll: true });
    },
    isOpen(): boolean {
      return open;
    },
  };
}
