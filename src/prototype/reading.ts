import { clampLevel, levelAfterDrag } from "../lib/dim";
import { LONG_PRESS_MS, MOVE_THRESHOLD_PX, SWIPE_COMMIT_FRACTION } from "../lib/gesture";
import { formatClock } from "../lib/time";
import { mountSheet } from "../sheet";
import { DAY, FIXTURES } from "./reading-data";
import type { Fixture, FixtureKey } from "./reading-data";
import "./reading.css";

/**
 * PROTOTYPE — answers wayfinder ticket #13: what does the reading pane look like
 * once #10 (content), #11 (scroll and dim) and #12 (type) are all true at once?
 *
 * Throwaway on purpose: no tests, no persistence, no error handling beyond what
 * makes it runnable, and none of this is imported by the real app.
 *
 * Run:  npm run prototype:reading   →   /?prototype=reading&variant=A
 *
 * Three structurally different panes, switched with `?variant=A|B|C` (or the
 * arrows in the floating bar, or ←/→), over three real readings from the day of
 * the Prodigal Son: a plain reading, a psalm, and the year's longest gospel.
 * The bar also carries a dim veil and the content switch, because "how does the
 * text read at 0.6" and "where does the page break" cannot be answered on a desk.
 *
 * What the model underneath already fixes (delivered by #11):
 *   - the body is a native scroller (`touch-action: pan-y`);
 *   - the header strip (safe area + one line, ~90 pt) is the dim surface: a
 *     vertical drag dims, a 600 ms still press opens the night-step sheet;
 *   - horizontal drags belong to the track, in both directions;
 *   - the veil is one level over everything, and the pane's own controls sit
 *     above it, as the feed's `← óra` does.
 * The variants therefore disagree about chrome, header voice, psalm rhythm and
 * measure — not about the type, the veil or the scroll.
 */

type VariantId = "A" | "B" | "C";

type Variant = { id: VariantId; name: string; note: string };

const VARIANTS: readonly Variant[] = [
  {
    id: "A",
    name: "Oldal",
    note: "Csak a lap: hangtalan fejléc, nincs gomb — hazafelé húzással. Zsoltár folyó szövegként.",
  },
  {
    id: "B",
    name: "Könyv",
    note: "Rubrikapiros fejléc hajszálvonallal, ← a fejlécben, ritmikus zsoltár.",
  },
  {
    id: "C",
    name: "Szárny",
    note: "Az adás tükre: úszó ← óra pirula, keskenyebb hasáb, elhalványuló alsó él.",
  },
];

/** The whitelist #16 will ship; the fixture is ours, but the pane should not learn to inject. */
const ALLOWED_TAGS = new Set(["B", "U", "I", "SMALL", "BR"]);

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sanitize(html: string): DocumentFragment {
  const template = document.createElement("template");
  template.innerHTML = html;
  const out = document.createDocumentFragment();
  const copy = (from: Node, to: Node): void => {
    for (const node of Array.from(from.childNodes)) {
      if (node.nodeType === Node.TEXT_NODE) {
        to.appendChild(document.createTextNode(node.textContent ?? ""));
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const element = node as Element;
      if (!ALLOWED_TAGS.has(element.tagName)) {
        copy(element, to);
        continue;
      }
      const clean = document.createElement(element.tagName.toLowerCase());
      copy(element, clean);
      to.appendChild(clean);
    }
  };
  copy(template.content, out);
  return out;
}

/** `<br>` is the only separator upstream gives us: a paragraph break in prose, a line in a psalm. */
function splitLines(html: string): HTMLElement[] {
  const fragment = sanitize(html);
  const lines: HTMLElement[] = [];
  let current: HTMLElement | null = null;
  for (const node of Array.from(fragment.childNodes)) {
    if (node.nodeName === "BR") {
      current = null;
      continue;
    }
    if (current === null) {
      current = el("p", "rp-line");
      lines.push(current);
    }
    current.appendChild(node);
  }
  for (const line of lines) trimEdges(line);
  return lines;
}

function trimEdges(node: HTMLElement): void {
  const first = node.firstChild;
  if (first !== null && first.nodeType === Node.TEXT_NODE) {
    first.textContent = (first.textContent ?? "").replace(/^\s+/, "");
  }
  const last = node.lastChild;
  if (last !== null && last.nodeType === Node.TEXT_NODE) {
    last.textContent = (last.textContent ?? "").replace(/\s+$/, "");
  }
}

/** The cantor labels the flattened psalm text carries; only their rhythm is added, never their words. */
function psalmRole(line: HTMLElement, index: number): string {
  const text = (line.textContent ?? "").trimStart();
  if (/^(Válasz|Hívek|H):/.test(text)) return index === 0 ? "response-first" : "response";
  if (/^(Előénekes|E):/.test(text)) return "stanza";
  return "line";
}

type Pane = { root: HTMLElement; body: HTMLElement };

function buildPane(fixture: Fixture, variant: VariantId): Pane {
  const root = el("section", "rp");
  root.dataset["variant"] = variant;
  root.setAttribute("aria-label", `${fixture.kind} — ${fixture.ref}`);

  const head = el("header", "rp-head");
  const kicker = el("p", "rp-kicker");
  kicker.append(
    el("span", "rp-kind", fixture.kind),
    el("span", "rp-dot", "·"),
    el("span", "rp-ref", fixture.ref),
  );
  head.append(kicker);

  const body = el("div", "rp-body");
  const lines = splitLines(fixture.html);
  if (fixture.key === "zsoltár") {
    lines.forEach((line, index) => {
      line.dataset["role"] = psalmRole(line, index);
      body.append(line);
    });
  } else {
    for (const line of lines) {
      line.className = "rp-p";
      body.append(line);
    }
  }

  root.append(head, body);

  if (variant === "C") {
    const fade = el("div", "rp-fade");
    root.append(fade);
    const updateFade = (): void => {
      const atEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 4;
      fade.style.opacity = atEnd ? "0" : "1";
    };
    body.addEventListener("scroll", updateFade, { passive: true });
    window.requestAnimationFrame(updateFade);
  }

  return { root, body };
}

function buildClock(): HTMLElement {
  const clock = el("section", "pc");
  clock.setAttribute("aria-label", "Óra (vázlat a lap mögött)");
  const time = el("h1", "pc-time", "--:--");
  const date = el("p", "pc-date", DAY.date);
  const refs = el("div", "pc-refs");
  for (const ref of DAY.refs) refs.append(el("p", "pc-ref", ref));
  clock.append(time, date, refs);

  const paint = (): void => {
    time.textContent = formatClock(new Date());
  };
  paint();
  window.setInterval(paint, 5_000);
  return clock;
}

type Press = {
  id: number;
  x: number;
  y: number;
  startLevel: number;
  startTrack: number;
  zone: "strip" | "body" | "clock";
  axis: "dim" | "track" | "scroll" | null;
  held: boolean;
};

export function startReadingPrototype(): void {
  document.querySelector("#app")?.setAttribute("hidden", "");
  document.body.classList.add("proto-body");

  const stage = el("div", "proto-stage");
  const track = el("div", "proto-track");
  const clock = buildClock();
  track.append(clock);

  const veil = el("div", "proto-veil");
  veil.setAttribute("aria-hidden", "true");

  const controls = el("div", "proto-controls");

  const sheetHost = el("div", "proto-sheet");
  const bar = el("div", "rp-bar");

  // The order matters: the veil, then the app-owned controls above it, exactly as the
  // app's dim layer and its two fixed controls are stacked (ADR-0003, ADR-0005).
  document.body.append(stage, veil, controls, sheetHost);
  stage.append(track);

  const state = {
    reading: "evangélium" as FixtureKey,
    variant: "A" as VariantId,
    level: 0,
    nightStep: 0.6,
    lastAction: "indulás",
  };

  const sheet = mountSheet(sheetHost, {
    onNightStep: (nightStep) => {
      state.nightStep = nightStep;
    },
  });

  const currentFixture = (): Fixture => {
    const found = FIXTURES.find((fixture) => fixture.key === state.reading);
    const fallback = FIXTURES[0];
    if (fallback === undefined) throw new Error("no fixtures");
    return found ?? fallback;
  };

  let viewportWidth = window.innerWidth;
  let trackDx = 0;
  let pane: Pane;

  const applyLevel = (next: number): void => {
    state.level = clampLevel(next);
    veil.style.opacity = String(state.level);
    dimReadout.textContent = state.level.toFixed(2);
    dimSlider.value = String(Math.round(state.level * 100));
  };

  const applyTrack = (dx: number, animate: boolean): void => {
    trackDx = Math.min(0, Math.max(-viewportWidth, dx));
    track.style.transition = animate ? "transform 200ms ease" : "none";
    track.style.transform = `translateX(${trackDx}px)`;
  };

  const showPane = (): void => applyTrack(0, true);
  const showClock = (): void => applyTrack(-viewportWidth, true);

  const announce = (action: string): void => {
    state.lastAction = action;
    paintBar();
  };

  const rebuild = (): void => {
    const next = buildPane(currentFixture(), state.variant);
    track.replaceChild(next.root, pane.root);
    pane = next;
    rebuildControls();
    paintBar();
  };

  const rebuildControls = (): void => {
    controls.replaceChildren();
    if (state.variant === "B") {
      const back = el("button", "rp-back", "←");
      back.type = "button";
      back.setAttribute("aria-label", "Vissza az órához");
      back.addEventListener("click", () => {
        showClock();
        announce("← a fejlécben → óra");
      });
      controls.append(back);
    }
    if (state.variant === "C") {
      const back = el("button", "rp-pill", "← óra");
      back.type = "button";
      back.addEventListener("click", () => {
        showClock();
        announce("← óra pirula → óra");
      });
      controls.append(back);
    }
  };

  // ---------- the prototype bar; not part of the design being judged ----------

  const barHead = el("div", "rp-bar-row");
  const prev = el("button", "rp-bar-arrow", "←");
  prev.type = "button";
  prev.setAttribute("aria-label", "Előző variáns");
  const next = el("button", "rp-bar-arrow", "→");
  next.type = "button";
  next.setAttribute("aria-label", "Következő variáns");

  const mid = el("div", "rp-bar-mid");
  const title = el("p", "rp-bar-title");
  const barKey = el("span", "rp-bar-key", "A");
  const barName = el("span", "rp-bar-name", "");
  title.append(barKey, barName);
  const note = el("p", "rp-bar-note", "");
  mid.append(title, note);

  const collapse = el("button", "rp-bar-arrow", "▾");
  collapse.type = "button";
  collapse.setAttribute("aria-label", "A sáv összecsukása");
  barHead.append(prev, mid, next, collapse);

  const readingRow = el("div", "rp-bar-row rp-bar-readings");
  const readingButtons = new Map<FixtureKey, HTMLButtonElement>();
  for (const fixture of FIXTURES) {
    const button = el("button", "rp-bar-chip", fixture.kind);
    button.type = "button";
    button.addEventListener("click", () => {
      state.reading = fixture.key;
      rebuild();
      pane.body.scrollTop = 0;
      announce(`${fixture.kind} kiválasztva`);
    });
    readingButtons.set(fixture.key, button);
    readingRow.append(button);
  }

  const dimRow = el("div", "rp-bar-row rp-bar-dimrow");
  const dimLabel = el("label", "rp-bar-dim");
  dimLabel.htmlFor = "proto-dim";
  dimLabel.textContent = "fény";
  const dimSlider = el("input", "rp-bar-slider");
  dimSlider.type = "range";
  dimSlider.id = "proto-dim";
  dimSlider.min = "0";
  dimSlider.max = "92";
  dimSlider.step = "1";
  const dimReadout = el("span", "rp-bar-readout", "0.00");
  const presets = [0, 0.6, 0.92].map((value) => {
    const button = el("button", "rp-bar-chip", value === 0 ? "0" : value.toFixed(2));
    button.type = "button";
    button.addEventListener("click", () => {
      applyLevel(value);
      announce(`előbeállítás ${value === 0 ? "nappali" : value.toFixed(2)}`);
    });
    return button;
  });
  dimRow.append(dimLabel, dimSlider, dimReadout, ...presets);

  const stateLine = el("p", "rp-bar-state", "");
  bar.append(barHead, readingRow, dimRow, stateLine);

  function paintBar(): void {
    const variant = VARIANTS.find((item) => item.id === state.variant) ?? VARIANTS[0];
    if (variant === undefined) return;
    barKey.textContent = variant.id;
    barName.textContent = ` · ${variant.name}`;
    note.textContent = variant.note;
    for (const [key, button] of readingButtons) {
      button.dataset["active"] = String(key === state.reading);
    }
    stateLine.textContent = `állapot · ${state.lastAction} · fény ${state.level.toFixed(2)} · éjszakai lépés ${state.nightStep.toFixed(2)}`;
    applyUrl();
    window.requestAnimationFrame(() => {
      const height = Math.round(bar.getBoundingClientRect().height);
      document.documentElement.style.setProperty("--proto-bar", `${height}px`);
    });
  }

  const step = (delta: number): void => {
    const index = VARIANTS.findIndex((item) => item.id === state.variant);
    const count = VARIANTS.length;
    const nextIndex = (index + delta + count) % count;
    const target = VARIANTS[nextIndex];
    if (target === undefined) return;
    state.variant = target.id;
    rebuild();
    announce(`${target.id} · ${target.name}`);
  };

  prev.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  collapse.addEventListener("click", () => {
    bar.dataset["mini"] = bar.dataset["mini"] === "true" ? "false" : "true";
    paintBar();
  });
  dimSlider.addEventListener("input", () => {
    applyLevel(Number(dimSlider.value) / 100);
  });

  document.body.append(bar);

  // ---------- one pointer layer: strip dims, body scrolls, anything sideways moves the track ----------

  let press: Press | null = null;
  let longPressTimer: number | null = null;

  const stopLongPress = (): void => {
    if (longPressTimer === null) return;
    window.clearTimeout(longPressTimer);
    longPressTimer = null;
  };

  window.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    if (sheet.isOpen() || press !== null) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest(".rp-back, .rp-pill, .rp-bar") !== null) return;

    const inPane = target.closest(".rp") !== null;
    const inClock = target.closest(".pc") !== null;
    if (!inPane && !inClock) return;

    const zone: Press["zone"] = inClock
      ? "clock"
      : target.closest(".rp-head") !== null
        ? "strip"
        : "body";
    press = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startLevel: state.level,
      startTrack: trackDx,
      zone,
      axis: null,
      held: false,
    };
    try {
      target.closest(".rp, .pc")?.setPointerCapture(event.pointerId);
    } catch {
      // Without capture the drag still works inside the element's bounds.
    }
    if (zone === "strip") {
      longPressTimer = window.setTimeout(() => {
        longPressTimer = null;
        if (press === null || press.axis !== null || press.held) return;
        press.held = true;
        sheet.open(state.nightStep);
        announce("hosszú nyomás a sávon → éjszakai lépés");
      }, LONG_PRESS_MS);
    }
  });

  window.addEventListener("pointermove", (event) => {
    if (press === null || event.pointerId !== press.id) return;
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;

    if (press.axis === null) {
      if (Math.hypot(dx, dy) < MOVE_THRESHOLD_PX) return;
      stopLongPress();
      if (Math.abs(dx) > Math.abs(dy)) {
        press.axis = "track";
      } else if (press.zone === "strip") {
        press.axis = "dim";
      } else {
        // The text's vertical axis is the browser's; a scroll cancels this press.
        press.axis = "scroll";
        return;
      }
    }

    if (press.axis === "dim") {
      applyLevel(levelAfterDrag(press.startLevel, dy, window.innerHeight));
      return;
    }
    if (press.axis === "track") {
      applyTrack(press.startTrack + dx, false);
    }
  });

  window.addEventListener("pointerup", (event) => {
    if (press === null || event.pointerId !== press.id) return;
    stopLongPress();
    const finished = press;
    press = null;

    if (finished.axis === "track") {
      const commitToClock =
        finished.startTrack === 0 && trackDx <= -viewportWidth * SWIPE_COMMIT_FRACTION;
      const commitToPane =
        finished.startTrack < 0 &&
        trackDx >= -viewportWidth + viewportWidth * SWIPE_COMMIT_FRACTION;
      if (commitToClock) announce("húzás balra → óra");
      if (commitToPane) announce("húzás jobbra → olvasmány");
      if (commitToClock) showClock();
      else if (commitToPane) showPane();
      else applyTrack(finished.startTrack, true);
      return;
    }
    if (finished.axis === "dim") {
      announce("fény húzva a sávon");
      return;
    }
    if (finished.axis === null && finished.zone === "strip" && !finished.held) {
      announce("koppintás a sávon — nincs művelet");
    }
  });

  window.addEventListener("pointercancel", (event) => {
    if (press === null || event.pointerId !== press.id) return;
    stopLongPress();
    const finished = press;
    press = null;
    applyTrack(finished.startTrack, true);
  });

  window.addEventListener("keydown", (event) => {
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      target.closest("input, textarea, [contenteditable]") !== null
    ) {
      return;
    }
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  });

  const applyUrl = (): void => {
    const url = new URL(window.location.href);
    url.searchParams.set("prototype", "reading");
    url.searchParams.set("variant", state.variant);
    url.searchParams.set("reading", state.reading);
    window.history.replaceState(null, "", url);
  };

  window.addEventListener("resize", () => {
    viewportWidth = window.innerWidth;
    applyTrack(trackDx < 0 ? -viewportWidth : 0, false);
  });

  const parseInitial = (): void => {
    const params = new URLSearchParams(window.location.search);
    const wantedVariant = params.get("variant")?.toUpperCase();
    const variant = VARIANTS.find((item) => item.id === wantedVariant);
    if (variant !== undefined) state.variant = variant.id;
    const wantedReading = params.get("reading");
    const fixture = FIXTURES.find((item) => item.key === wantedReading);
    if (fixture !== undefined) state.reading = fixture.key;
  };

  parseInitial();
  pane = buildPane(currentFixture(), state.variant);
  track.prepend(pane.root);
  rebuildControls();
  paintBar();
  applyLevel(0);
  applyTrack(0, false);
}
