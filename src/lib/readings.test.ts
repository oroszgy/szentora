import { describe, expect, it } from "vitest";
import { READINGS_BASE_URL } from "../config";
import {
  READINGS_LOADING,
  breakStyle,
  chosenDayKey,
  displayedDay,
  displayedDayKey,
  nextDayState,
  normalizeDay,
  parseStoredDay,
  penanceLabel,
  readingsMessage,
  readingsUrl,
  serializeDay,
  startDayState,
  type Day,
  type DayState,
  type Reading,
  type ReadingKind,
} from "./readings";

const HOUR_MS = 60 * 60 * 1000;

function day(key: string, ref = "Iz 48,17-19"): Day {
  return {
    key,
    penance: 1,
    readings: [{ kind: "olvasmány", ref, texts: [] }],
  };
}

/** One celebration as upstream shapes it; only the fields the clock reads. */
function celebration(
  title: string,
  parts: unknown[],
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return { title, parts, ...extra };
}

const READING = (kind: string, ref: string, text?: string): Record<string, unknown> => ({
  short_title: kind,
  ref,
  ...(text === undefined ? {} : { text }),
});

/** A reading as the clock keeps it; most fixtures upstream left without text. */
const REF = (kind: ReadingKind, ref: string): Reading => ({ kind, ref, texts: [] });

describe("readingsUrl", () => {
  it("builds the per-day file URL from the configured base", () => {
    expect(readingsUrl("2026-12-11")).toBe(`${READINGS_BASE_URL}/2026-12-11.json`);
  });
});

describe("normalizeDay", () => {
  it("keeps only reading parts that carry a reference", () => {
    const day = normalizeDay(
      {
        date: { ISO: "2026-12-11" },
        celebration: [
          celebration("adventi idő 2. hét, péntek", [
            { short_title: "kezdőének" },
            READING("olvasmány", "Iz 48,17-19"),
            { short_title: "könyörgés" },
            READING("zsoltár", "Zsolt 1,1-2.3.4 és 6"),
            { short_title: "alleluja", ref: null },
            READING("evangélium", "Mt 11,16-19"),
          ]),
        ],
      },
      "2026-12-11",
    );

    expect(day).toEqual({
      key: "2026-12-11",
      penance: 0,
      readings: [
        REF("evangélium", "Mt 11,16-19"),
        REF("zsoltár", "Zsolt 1,1-2.3.4 és 6"),
        REF("olvasmány", "Iz 48,17-19"),
      ],
    });
  });

  it("puts the gospel first and otherwise reverses the liturgy's order", () => {
    const day = normalizeDay(
      {
        celebration: [
          celebration("nap", [
            READING("olvasmány", "Iz 48,17-19"),
            READING("zsoltár", "Zsolt 1,1-2.3.4 és 6"),
            READING("szent lecke", "ApCsel 13,16-17;22-25"),
            READING("zsoltár", "Zsolt 1,1-2.3.4 és 6"),
            READING("alleluja", "Jn 15,15b"),
            READING("evangélium", "Mt 11,16-19"),
            READING("passió", "Mk 14,1-15,47"),
          ]),
        ],
      },
      "2026-12-11",
    );

    expect(day.readings).toEqual([
      REF("evangélium", "Mt 11,16-19"),
      REF("alleluja", "Jn 15,15b"),
      REF("zsoltár", "Zsolt 1,1-2.3.4 és 6"),
      // The two kinds that share the liturgy's first rank reverse with the rest.
      REF("szentlecke", "ApCsel 13,16-17;22-25"),
      REF("olvasmány", "Iz 48,17-19"),
    ]);
  });

  it("flattens raw arrays of alternative parts", () => {
    const day = normalizeDay(
      {
        celebration: [
          celebration("Karácsony – Ünnepi mise (főünnep)", [
            READING("olvasmány", "Iz 52,7-10"),
            [READING("evangélium", "Jn 1,1-18"), READING("evangélium", "Jn 1,1-5.9-14")],
            READING("zsoltár", "Zsolt 97,1.2-3ab.3cd-4.5-6"),
          ]),
        ],
      },
      "2026-12-25",
    );

    expect(day.readings).toEqual([
      REF("evangélium", "Jn 1,1-5.9-14"),
      REF("evangélium", "Jn 1,1-18"),
      REF("zsoltár", "Zsolt 97,1.2-3ab.3cd-4.5-6"),
      REF("olvasmány", "Iz 52,7-10"),
    ]);
  });

  it("keeps every text under one kind and citation, in parts order", () => {
    // The Christmas Vigil carries two evangélium parts with one citation and
    // different texts; both are shown under the one header (#10).
    const day = normalizeDay(
      {
        celebration: [
          celebration("Karácsony – Vigília mise (főünnep)", [
            READING("evangélium", "Mt 1,1-25.", "<b>Első</b> szöveg."),
            READING("olvasmány", "Iz 62,1-5", "Az olvasmány."),
            READING("evangélium", "Mt 1,1-25.", "A második szöveg."),
          ]),
        ],
      },
      "2027-12-25",
    );

    expect(day.readings).toEqual([
      {
        kind: "evangélium",
        ref: "Mt 1,1-25.",
        texts: ["<b>Első</b> szöveg.", "A második szöveg."],
      },
      { kind: "olvasmány", ref: "Iz 62,1-5", texts: ["Az olvasmány."] },
    ]);
  });

  it("keeps a reading upstream left without text, and repeats a literal part once", () => {
    const day = normalizeDay(
      {
        celebration: [
          celebration("nap", [
            READING("olvasmány", "Iz 48,17-19", "Ugyanaz a szöveg."),
            READING("olvasmány", "Iz 48,17-19", "Ugyanaz a szöveg."),
            { short_title: "evangélium", ref: "Mt 11,16-19", text: "   " },
          ]),
        ],
      },
      "2026-12-11",
    );

    expect(day.readings).toEqual([
      REF("evangélium", "Mt 11,16-19"),
      { kind: "olvasmány", ref: "Iz 48,17-19", texts: ["Ugyanaz a szöveg."] },
    ]);
  });

  it("shows the Mass of the day, not the vigil upstream lists first", () => {
    const day = normalizeDay(
      {
        celebration: [
          celebration("Karácsony – Vigília mise (főünnep)", [READING("olvasmány", "Iz 62,1-5")]),
          celebration("Karácsony – Éjféli mise (főünnep)", [READING("olvasmány", "Iz 9,1-6")]),
          celebration("Karácsony – Ünnepi mise (főünnep)", [
            READING("olvasmány", "Iz 52,7-10"),
            READING("evangélium", "Jn 1,1-18"),
          ]),
        ],
      },
      "2026-12-25",
    );

    expect(day.readings).toEqual([REF("evangélium", "Jn 1,1-18"), REF("olvasmány", "Iz 52,7-10")]);
  });

  it("never picks a celebration that only exists in one diocese", () => {
    const day = normalizeDay(
      {
        celebration: [
          celebration("húsvéti idő 6. hét, péntek", [READING("olvasmány", "ApCsel 18,9-18")]),
          celebration(
            "Eger: A bazilika-főszékesegyház felszentelése (ünnep)",
            [READING("olvasmány", "Ter 28,11-18")],
            { typeLocal: "A bazilika-főszékesegyházban: főünnep" },
          ),
        ],
      },
      "2027-05-07",
    );

    expect(day.readings).toEqual([REF("olvasmány", "ApCsel 18,9-18")]);
  });

  it("falls back to the last celebration when every one of them is local", () => {
    const day = normalizeDay(
      {
        celebration: [
          celebration("első", [READING("olvasmány", "Iz 1,1")], { typeLocal: "helyi" }),
          celebration("második", [READING("olvasmány", "Iz 2,1")], { typeLocal: "helyi" }),
        ],
      },
      "2027-05-07",
    );

    expect(day.readings).toEqual([REF("olvasmány", "Iz 2,1")]);
  });

  it("keeps the day's penance level and ignores one outside the scale", () => {
    const penitential = normalizeDay(
      {
        celebration: [celebration("nagyböjti péntek", [], { dayOfPenance: 2 })],
      },
      "2027-03-05",
    );
    expect(penitential).toEqual({ key: "2027-03-05", penance: 2, readings: [] });

    for (const value of [-1, 4, 1.5, "sok", null, undefined]) {
      const day = normalizeDay(
        { celebration: [celebration("nap", [], { dayOfPenance: value })] },
        "2027-03-05",
      );
      expect(day.penance, String(value)).toBe(0);
    }

    const numeric = normalizeDay(
      { celebration: [celebration("nap", [], { dayOfPenance: "3" })] },
      "2027-03-05",
    );
    expect(numeric.penance).toBe(3);
  });

  it("returns a day without readings when nothing usable is there", () => {
    const day = normalizeDay(
      {
        celebration: [
          celebration("adventi idő 2. hét, péntek", [
            { short_title: "kezdőének" },
            { short_title: "könyörgés" },
            { short_title: "olvasmány" },
            { short_title: "alleluja", ref: null },
            { short_title: "evangélium", ref: "   " },
          ]),
        ],
      },
      "2026-12-11",
    );

    expect(day.readings).toEqual([]);
  });

  it("never throws on malformed input", () => {
    for (const raw of [null, undefined, 42, "nope", [], {}, { celebration: "nope" }]) {
      expect(normalizeDay(raw, "2026-12-11")).toEqual({
        key: "2026-12-11",
        penance: 0,
        readings: [],
      });
    }
  });
});

describe("breakStyle", () => {
  it("sets a psalm flat and everything else as paragraphs", () => {
    expect(breakStyle("zsoltár")).toBe("line");
    for (const kind of ["olvasmány", "szentlecke", "alleluja", "evangélium"] as const) {
      expect(breakStyle(kind), kind).toBe("paragraph");
    }
  });
});

describe("penanceLabel", () => {
  it("names the three penitential levels and stays silent on an ordinary day", () => {
    expect(penanceLabel(0)).toBeNull();
    expect(penanceLabel(1)).toBe("bűnbánati nap");
    expect(penanceLabel(2)).toBe("hústilalmi nap");
    expect(penanceLabel(3)).toBe("szigorú böjti nap");
  });
});

describe("startDayState", () => {
  it("starts with nothing painted and no attempt behind it", () => {
    expect(startDayState("2026-12-11")).toEqual({
      key: "2026-12-11",
      shown: null,
      attemptedKey: null,
      lastAttemptAt: null,
      failed: false,
      chosen: { key: null, status: "idle", day: null, lastAttemptAt: null },
      sessionCache: {},
    });
  });

  it("keeps the day read from storage as what is painted", () => {
    const stored = day("2026-12-10");
    const state = startDayState("2026-12-11", stored);

    expect(state.key).toBe("2026-12-11");
    expect(state.shown).toBe(stored);
    expect(state.attemptedKey).toBeNull();
  });
});

describe("nextDayState — when to fetch", () => {
  it("fetches the day on the first tick after start", () => {
    const { state, fetch } = nextDayState(startDayState("2026-12-11"), {
      type: "tick",
      key: "2026-12-11",
      now: 1_000,
    });

    expect(fetch).toBe(true);
    expect(state.attemptedKey).toBe("2026-12-11");
    expect(state.lastAttemptAt).toBe(1_000);
  });

  it("does not fetch the same day twice", () => {
    const first = nextDayState(startDayState("2026-12-11"), {
      type: "tick",
      key: "2026-12-11",
      now: 1_000,
    });
    const second = nextDayState(first.state, { type: "tick", key: "2026-12-11", now: 6_000 });

    expect(second.fetch).toBe(false);
    expect(second.state).toBe(first.state);
  });

  it("fetches when Budapest crosses midnight and keeps the old day painted", () => {
    const shown = day("2026-12-11");
    const state = {
      ...startDayState("2026-12-11"),
      shown,
      attemptedKey: "2026-12-11",
      lastAttemptAt: 1_000,
    };

    const result = nextDayState(state, { type: "tick", key: "2026-12-12", now: 2_000 });

    expect(result.fetch).toBe(true);
    expect(result.state.key).toBe("2026-12-12");
    expect(result.state.attemptedKey).toBe("2026-12-12");
    expect(result.state.shown).toBe(shown);
  });

  it("always refetches when the app comes back to the foreground", () => {
    const state = {
      ...startDayState("2026-12-11"),
      attemptedKey: "2026-12-11",
      lastAttemptAt: 1_000,
    };

    const result = nextDayState(state, { type: "visible", key: "2026-12-11", now: 2_000 });

    expect(result.fetch).toBe(true);
    expect(result.state.lastAttemptAt).toBe(2_000);
  });

  it("takes the new day when foregrounding after midnight", () => {
    const state = {
      ...startDayState("2026-12-11"),
      attemptedKey: "2026-12-11",
      lastAttemptAt: 1_000,
    };

    const result = nextDayState(state, { type: "visible", key: "2026-12-12", now: 2_000 });

    expect(result.fetch).toBe(true);
    expect(result.state.key).toBe("2026-12-12");
    expect(result.state.attemptedKey).toBe("2026-12-12");
  });
});

describe("nextDayState — failures", () => {
  const shown = day("2026-12-11");
  const fetched: DayState = {
    ...startDayState("2026-12-11"),
    shown,
    attemptedKey: "2026-12-11",
    lastAttemptAt: 1_000,
  };

  it("keeps the painted day and marks the attempt failed", () => {
    const { state, fetch } = nextDayState(fetched, {
      type: "failed",
      key: "2026-12-11",
      now: 2_000,
    });

    expect(fetch).toBe(false);
    expect(state.shown).toBe(shown);
    expect(state.failed).toBe(true);
    expect(state.lastAttemptAt).toBe(2_000);
  });

  it("does not retry before an hour has passed", () => {
    const failed = nextDayState(fetched, { type: "failed", key: "2026-12-11", now: 2_000 }).state;

    const result = nextDayState(failed, {
      type: "tick",
      key: "2026-12-11",
      now: 2_000 + HOUR_MS - 1,
    });

    expect(result.fetch).toBe(false);
    expect(result.state).toBe(failed);
  });

  it("retries once an hour has passed, still painting the last day", () => {
    const failed = nextDayState(fetched, { type: "failed", key: "2026-12-11", now: 2_000 }).state;

    const result = nextDayState(failed, { type: "tick", key: "2026-12-11", now: 2_000 + HOUR_MS });

    expect(result.fetch).toBe(true);
    expect(result.state.lastAttemptAt).toBe(2_000 + HOUR_MS);
    expect(result.state.shown).toBe(shown);
  });

  it("ignores a failure for a day the clock has already left", () => {
    const state = {
      ...startDayState("2026-12-12"),
      shown,
      attemptedKey: "2026-12-12",
      lastAttemptAt: 3_000,
    };

    const result = nextDayState(state, { type: "failed", key: "2026-12-11", now: 4_000 });

    expect(result.state).toBe(state);
  });
});

describe("nextDayState — loaded days", () => {
  it("replaces what is painted and clears the failure", () => {
    const shown = day("2026-12-11");
    const failed: DayState = {
      ...startDayState("2026-12-11"),
      shown,
      attemptedKey: "2026-12-11",
      lastAttemptAt: 1_000,
      failed: true,
    };
    const fresh = day("2026-12-11", "Mt 11,16-19");

    const { state, fetch } = nextDayState(failed, { type: "loaded", day: fresh, now: 2_000 });

    expect(fetch).toBe(false);
    expect(state.shown).toBe(fresh);
    expect(state.failed).toBe(false);
  });

  it("repaints when the same day comes back with a different penance level", () => {
    const loaded = nextDayState(startDayState("2027-03-05"), {
      type: "loaded",
      day: { key: "2027-03-05", penance: 1, readings: [] },
      now: 1_000,
    });
    const corrected = nextDayState(loaded.state, {
      type: "loaded",
      day: { key: "2027-03-05", penance: 2, readings: [] },
      now: 2_000,
    });

    expect(corrected.state.shown?.penance).toBe(2);
  });

  it("is idempotent when the same day loads twice", () => {
    const loaded = nextDayState(startDayState("2026-12-11"), {
      type: "loaded",
      day: day("2026-12-11"),
      now: 1_000,
    });

    const again = nextDayState(loaded.state, {
      type: "loaded",
      day: day("2026-12-11"),
      now: 2_000,
    });

    expect(again.fetch).toBe(false);
    expect(again.state).toBe(loaded.state);
  });

  it("repaints when the same references come back with different text", () => {
    const loaded = nextDayState(startDayState("2026-12-11"), {
      type: "loaded",
      day: {
        key: "2026-12-11",
        penance: 0,
        readings: [{ kind: "olvasmány", ref: "Iz 48,17-19", texts: ["Régebbi szöveg."] }],
      },
      now: 1_000,
    });
    const corrected = nextDayState(loaded.state, {
      type: "loaded",
      day: {
        key: "2026-12-11",
        penance: 0,
        readings: [{ kind: "olvasmány", ref: "Iz 48,17-19", texts: ["Javított szöveg."] }],
      },
      now: 2_000,
    });

    expect(corrected.state.shown?.readings[0]?.texts).toEqual(["Javított szöveg."]);
  });

  it("ignores a day the clock has already moved past", () => {
    const shown = day("2026-12-11");
    const state: DayState = {
      ...startDayState("2026-12-12"),
      shown,
      attemptedKey: "2026-12-12",
      lastAttemptAt: 2_000,
    };

    const result = nextDayState(state, {
      type: "loaded",
      day: day("2026-12-11", "más"),
      now: 3_000,
    });

    expect(result.fetch).toBe(false);
    expect(result.state).toBe(state);
  });
});

describe("readingsMessage", () => {
  const state = (overrides: Partial<DayState>): DayState => ({
    ...startDayState("2026-12-11"),
    attemptedKey: "2026-12-11",
    lastAttemptAt: 1_000,
    ...overrides,
  });

  it("stays silent on a cold start whose first fetch is still in flight", () => {
    expect(readingsMessage(state({ attemptedKey: null, lastAttemptAt: null }))).toBeNull();
  });

  it("says nothing while a good day is painted", () => {
    expect(readingsMessage(state({ shown: day("2026-12-11") }))).toBeNull();
  });

  it("speaks day-neutrally when a loaded day has no readings at all", () => {
    const empty: Day = { key: "2026-12-11", penance: 0, readings: [] };
    expect(readingsMessage(state({ shown: empty }))).toBe("A nap olvasmányai nem érhetők el.");
  });

  it("speaks day-neutrally when a failure leaves nothing to show", () => {
    expect(readingsMessage(state({ failed: true }))).toBe("A nap olvasmányai nem érhetők el.");
  });

  it("stays silent when a failure leaves an earlier day painted", () => {
    expect(readingsMessage(state({ shown: day("2026-12-11"), failed: true }))).toBeNull();
  });
});

describe("chosen days — selecting and loading", () => {
  const TODAY = "2026-12-11";
  const CHOSEN = "2026-12-25";
  const chosenDay = day(CHOSEN, "Jn 1,1-18");
  const todayDay = day(TODAY);

  const chosenState = (now = 1_000): DayState => {
    const base = startDayState(TODAY, todayDay);
    return nextDayState(base, { type: "choose", key: CHOSEN, now }).state;
  };

  it("immediately shows the chosen day's key, clears the old day and says it is loading", () => {
    const base = startDayState(TODAY, todayDay);
    const { state, fetch, fetchChosen } = nextDayState(base, {
      type: "choose",
      key: CHOSEN,
      now: 2_000,
    });

    expect(fetch).toBe(false);
    expect(fetchChosen).toBe(true);
    expect(chosenDayKey(state)).toBe(CHOSEN);
    expect(displayedDayKey(state)).toBe(CHOSEN);
    expect(displayedDay(state)).toBeNull();
    expect(state.chosen.status).toBe("loading");
    expect(state.shown).toBe(todayDay);
    expect(readingsMessage(state)).toBe(READINGS_LOADING);
  });

  it("paints the chosen day once it loads, caches it and keeps today's day", () => {
    const loading = chosenState();
    const loaded = nextDayState(loading, {
      type: "loaded",
      day: chosenDay,
      now: 3_000,
      source: "chosen",
    });

    expect(loaded.fetch).toBe(false);
    expect(loaded.fetchChosen).toBe(false);
    expect(displayedDay(loaded.state)).toBe(chosenDay);
    expect(displayedDayKey(loaded.state)).toBe(CHOSEN);
    expect(loaded.state.shown).toBe(todayDay);
    expect(loaded.state.sessionCache[CHOSEN]).toBe(chosenDay);
    expect(readingsMessage(loaded.state)).toBeNull();
  });

  it("shows the day-neutral unavailable line for a failed, empty or malformed chosen day", () => {
    const failed = nextDayState(chosenState(), {
      type: "failed",
      key: CHOSEN,
      now: 3_000,
      source: "chosen",
    });
    expect(displayedDayKey(failed.state)).toBe(CHOSEN);
    expect(displayedDay(failed.state)).toBeNull();
    expect(readingsMessage(failed.state)).toBe("A nap olvasmányai nem érhetők el.");

    const empty: Day = { key: CHOSEN, penance: 0, readings: [] };
    const emptyLoaded = nextDayState(chosenState(), {
      type: "loaded",
      day: empty,
      now: 3_000,
      source: "chosen",
    });
    expect(displayedDayKey(emptyLoaded.state)).toBe(CHOSEN);
    expect(readingsMessage(emptyLoaded.state)).toBe("A nap olvasmányai nem érhetők el.");
  });

  it("serves a revisited chosen day from session memory without fetching again", () => {
    const loaded = nextDayState(chosenState(), {
      type: "loaded",
      day: chosenDay,
      now: 3_000,
      source: "chosen",
    }).state;
    const backToToday = nextDayState(loaded, { type: "choose", key: TODAY, now: 4_000 }).state;
    expect(chosenDayKey(backToToday)).toBeNull();
    expect(displayedDayKey(backToToday)).toBe(TODAY);

    const again = nextDayState(backToToday, { type: "choose", key: CHOSEN, now: 5_000 });
    expect(again.fetchChosen).toBe(false);
    expect(displayedDay(again.state)).toBe(chosenDay);
    expect(readingsMessage(again.state)).toBeNull();
  });

  it("ignores choosing a day outside the published range", () => {
    for (const key of ["2024-12-31", "2028-01-01"]) {
      const result = nextDayState(startDayState(TODAY), { type: "choose", key, now: 1_000 });
      expect(result.fetch).toBe(false);
      expect(result.fetchChosen).toBe(false);
      expect(chosenDayKey(result.state)).toBeNull();
    }
  });

  it("lets `ma` return to today even outside the published range", () => {
    const afterRange = "2028-01-02";
    const state: DayState = {
      ...startDayState(afterRange),
      chosen: { key: "2027-12-31", status: "loaded", day: day("2027-12-31"), lastAttemptAt: 1_000 },
      sessionCache: { "2027-12-31": day("2027-12-31") },
    };
    const result = nextDayState(state, { type: "choose", key: afterRange, now: 2_000 });
    expect(chosenDayKey(result.state)).toBeNull();
    expect(displayedDayKey(result.state)).toBe(afterRange);
  });
});

describe("chosen days — latest selection wins", () => {
  const TODAY = "2026-12-11";
  const A = "2026-12-24";
  const B = "2026-12-25";
  const dayA = day(A, "A nap evangéliuma");
  const dayB = day(B, "B nap evangéliuma");

  it("never paints a slower earlier response over the latest selection, but caches it", () => {
    const selectedA = nextDayState(startDayState(TODAY), { type: "choose", key: A, now: 1_000 });
    const selectedB = nextDayState(selectedA.state, { type: "choose", key: B, now: 2_000 });
    expect(selectedB.fetchChosen).toBe(true);

    // A arrives late, after B was selected: cache only, never paint.
    const lateA = nextDayState(selectedB.state, {
      type: "loaded",
      day: dayA,
      now: 3_000,
      source: "chosen",
    });
    expect(chosenDayKey(lateA.state)).toBe(B);
    expect(displayedDay(lateA.state)).toBeNull();
    expect(readingsMessage(lateA.state)).toBe(READINGS_LOADING);
    expect(lateA.state.sessionCache[A]).toBe(dayA);

    const loadedB = nextDayState(lateA.state, {
      type: "loaded",
      day: dayB,
      now: 4_000,
      source: "chosen",
    });
    expect(displayedDay(loadedB.state)).toBe(dayB);
    expect(readingsMessage(loadedB.state)).toBeNull();

    // Selecting A again is instant from the cache filled by the superseded response.
    const backToA = nextDayState(loadedB.state, { type: "choose", key: A, now: 5_000 });
    expect(backToA.fetchChosen).toBe(false);
    expect(displayedDay(backToA.state)).toBe(dayA);
  });

  it("ignores a failure for a superseded chosen day", () => {
    const selectedA = nextDayState(startDayState(TODAY), { type: "choose", key: A, now: 1_000 });
    const selectedB = nextDayState(selectedA.state, { type: "choose", key: B, now: 2_000 });
    const lateFail = nextDayState(selectedB.state, {
      type: "failed",
      key: A,
      now: 3_000,
      source: "chosen",
    });
    expect(lateFail.state).toBe(selectedB.state);
    expect(lateFail.state.chosen.status).toBe("loading");
  });
});

describe("chosen days — retries and today's background policy", () => {
  const TODAY = "2026-12-11";
  const CHOSEN = "2026-12-25";
  const chosenDay = day(CHOSEN);

  function failedChosen(now = 2_000): DayState {
    const base: DayState = {
      ...startDayState(TODAY),
      attemptedKey: TODAY,
      lastAttemptAt: 500,
    };
    const loading = nextDayState(base, {
      type: "choose",
      key: CHOSEN,
      now: 1_000,
    }).state;
    return nextDayState(loading, { type: "failed", key: CHOSEN, now, source: "chosen" }).state;
  }

  it("retries a failed chosen day hourly while it is shown", () => {
    const failed = failedChosen(2_000);
    const early = nextDayState(failed, {
      type: "tick",
      key: TODAY,
      now: 2_000 + HOUR_MS - 1,
    });
    expect(early.fetchChosen).toBe(false);
    expect(early.state).toBe(failed);

    const due = nextDayState(failed, { type: "tick", key: TODAY, now: 2_000 + HOUR_MS });
    expect(due.fetchChosen).toBe(true);
    expect(due.state.chosen.status).toBe("failed");
    expect(due.state.chosen.lastAttemptAt).toBe(2_000 + HOUR_MS);
  });

  it("retries immediately on a new selection of a failed day", () => {
    const failed = failedChosen(2_000);
    const again = nextDayState(failed, { type: "choose", key: CHOSEN, now: 3_000 });
    expect(again.fetchChosen).toBe(true);
    expect(again.state.chosen.status).toBe("loading");

    const other = nextDayState(failed, { type: "choose", key: "2026-12-26", now: 3_000 });
    expect(other.fetchChosen).toBe(true);
    expect(chosenDayKey(other.state)).toBe("2026-12-26");
  });

  it("retries a failed chosen day immediately on a same-day foreground return", () => {
    const failed = failedChosen(2_000);
    const sameDay = nextDayState(failed, { type: "visible", key: TODAY, now: 3_000 });
    expect(sameDay.fetch).toBe(true);
    expect(sameDay.fetchChosen).toBe(true);
    expect(sameDay.state.chosen.lastAttemptAt).toBe(3_000);
    // The unavailable line stays while the retry is in flight.
    expect(sameDay.state.chosen.status).toBe("failed");

    const newDay = nextDayState(failed, { type: "visible", key: "2026-12-12", now: 3_000 });
    expect(newDay.fetch).toBe(true);
    expect(newDay.fetchChosen).toBe(false);
    expect(chosenDayKey(newDay.state)).toBeNull();
  });

  it("keeps fetching and storing today's day while a chosen day is shown", () => {
    const chosen = nextDayState(
      nextDayState(startDayState(TODAY), { type: "choose", key: CHOSEN, now: 1_000 }).state,
      { type: "loaded", day: chosenDay, now: 2_000, source: "chosen" },
    ).state;

    const midnight = nextDayState(chosen, {
      type: "tick",
      key: "2026-12-12",
      now: 3_000,
    });
    expect(midnight.fetch).toBe(true);
    expect(midnight.fetchChosen).toBe(false);
    expect(displayedDayKey(midnight.state)).toBe(CHOSEN);
    expect(displayedDay(midnight.state)).toBe(chosenDay);
    expect(midnight.state.key).toBe("2026-12-12");

    const tomorrow = day("2026-12-12");
    const loaded = nextDayState(midnight.state, {
      type: "loaded",
      day: tomorrow,
      now: 4_000,
      source: "today",
    });
    expect(loaded.state.shown).toBe(tomorrow);
    expect(displayedDayKey(loaded.state)).toBe(CHOSEN);
    expect(displayedDay(loaded.state)).toBe(chosenDay);

    const failedToday = nextDayState(midnight.state, {
      type: "failed",
      key: "2026-12-12",
      now: 4_000,
      source: "today",
    });
    const retry = nextDayState(failedToday.state, {
      type: "tick",
      key: "2026-12-12",
      now: 4_000 + HOUR_MS,
    });
    expect(retry.fetch).toBe(true);
    expect(displayedDayKey(retry.state)).toBe(CHOSEN);
  });

  it("keeps chosen days in session memory only: a fresh launch has none", () => {
    const loaded = nextDayState(
      nextDayState(startDayState(TODAY), { type: "choose", key: CHOSEN, now: 1_000 }).state,
      { type: "loaded", day: chosenDay, now: 2_000, source: "chosen" },
    ).state;
    expect(loaded.sessionCache[CHOSEN]).toBe(chosenDay);

    const relaunched = startDayState("2026-12-12", day("2026-12-11"));
    expect(relaunched.chosen.key).toBeNull();
    expect(relaunched.sessionCache).toEqual({});
    expect(displayedDayKey(relaunched)).toBe("2026-12-11");
  });
});

describe("chosen days — midnight collapse and foreground lifecycle", () => {
  const TODAY = "2026-12-11";
  const CHOSEN = "2026-12-25";
  const todayDay = day(TODAY, "ma evangéliuma");
  const chosenDay = day(CHOSEN, "karácsony evangéliuma");

  function loadedChosen(key = CHOSEN, chosen = chosenDay): DayState {
    const loading = nextDayState(startDayState(TODAY, todayDay), {
      type: "choose",
      key,
      now: 1_000,
    }).state;
    return nextDayState(loading, {
      type: "loaded",
      day: chosen,
      now: 2_000,
      source: "chosen",
    }).state;
  }

  it("keeps the chosen day and its day object across midnight while another day is today", () => {
    const state = loadedChosen();
    const midnight = nextDayState(state, { type: "tick", key: "2026-12-12", now: 3_000 });

    expect(midnight.fetch).toBe(true);
    expect(chosenDayKey(midnight.state)).toBe(CHOSEN);
    expect(midnight.state.chosen.day).toBe(chosenDay);
    expect(displayedDay(midnight.state)).toBe(chosenDay);

    const tomorrow = day("2026-12-12", "szombat evangéliuma");
    const loadedToday = nextDayState(midnight.state, {
      type: "loaded",
      day: tomorrow,
      now: 4_000,
      source: "today",
    });
    expect(loadedToday.state.shown).toBe(tomorrow);
    expect(chosenDayKey(loadedToday.state)).toBe(CHOSEN);
    expect(loadedToday.state.chosen.day).toBe(chosenDay);
    expect(displayedDay(loadedToday.state)).toBe(chosenDay);
    expect(displayedDayKey(loadedToday.state)).toBe(CHOSEN);
  });

  it("collapses a loaded chosen day into today when midnight makes it today", () => {
    const state = loadedChosen("2026-12-12", day("2026-12-12", "holnap evangéliuma"));
    const midnight = nextDayState(state, { type: "tick", key: "2026-12-12", now: 3_000 });

    expect(midnight.fetch).toBe(true);
    expect(midnight.fetchChosen).toBe(false);
    expect(midnight.state.key).toBe("2026-12-12");
    expect(chosenDayKey(midnight.state)).toBeNull();
    expect(midnight.state.chosen.status).toBe("idle");
    // The day the reader was already reading stays painted as today's day,
    // and today's midnight fetch still runs to refresh it.
    expect(displayedDayKey(midnight.state)).toBe("2026-12-12");
    expect(displayedDay(midnight.state)?.key).toBe("2026-12-12");
    expect(displayedDay(midnight.state)?.readings[0]?.ref).toBe("holnap evangéliuma");
    expect(midnight.state.shown?.key).toBe("2026-12-12");
    expect(readingsMessage(midnight.state)).toBeNull();
  });

  it("collapses a loading or failed chosen day into today without leaving a chosen state", () => {
    const loading = nextDayState(startDayState(TODAY, todayDay), {
      type: "choose",
      key: "2026-12-12",
      now: 1_000,
    }).state;
    const failed = nextDayState(loading, {
      type: "failed",
      key: "2026-12-12",
      now: 2_000,
      source: "chosen",
    }).state;

    for (const state of [loading, failed]) {
      const midnight = nextDayState(state, { type: "tick", key: "2026-12-12", now: 3_000 });
      expect(chosenDayKey(midnight.state)).toBeNull();
      expect(midnight.state.chosen.status).toBe("idle");
      expect(midnight.fetch).toBe(true);
      expect(midnight.fetchChosen).toBe(false);
      // Today's own policy keeps the old day painted until the new day lands.
      expect(midnight.state.shown).toBe(todayDay);
      expect(displayedDay(midnight.state)).toBe(todayDay);
    }
  });

  it("keeps the chosen day on a same-day foreground return", () => {
    const state = loadedChosen();
    const sameDay = nextDayState(state, { type: "visible", key: TODAY, now: 3_000 });

    expect(sameDay.fetch).toBe(true);
    expect(sameDay.fetchChosen).toBe(false);
    expect(chosenDayKey(sameDay.state)).toBe(CHOSEN);
    expect(sameDay.state.chosen.day).toBe(chosenDay);
    expect(displayedDay(sameDay.state)).toBe(chosenDay);
    expect(displayedDayKey(sameDay.state)).toBe(CHOSEN);
  });

  it("drops the chosen day on a new-day foreground return without painting or refetching it", () => {
    const state = loadedChosen();
    const newDay = nextDayState(state, { type: "visible", key: "2026-12-12", now: 3_000 });

    expect(newDay.fetch).toBe(true);
    expect(newDay.fetchChosen).toBe(false);
    expect(newDay.state.key).toBe("2026-12-12");
    expect(chosenDayKey(newDay.state)).toBeNull();
    expect(newDay.state.chosen.status).toBe("idle");
    // The dropped chosen day is not what the clock paints; today's own old day
    // stays until the new day lands, exactly as today's midnight policy.
    expect(displayedDay(newDay.state)).toBe(todayDay);
    expect(displayedDayKey(newDay.state)).toBe(TODAY);
  });

  it("clears the chosen day when `ma` returns to today after a failed midnight", () => {
    const state = loadedChosen();
    const midnight = nextDayState(state, { type: "tick", key: "2026-12-12", now: 3_000 }).state;
    const failedToday = nextDayState(midnight, {
      type: "failed",
      key: "2026-12-12",
      now: 3_500,
      source: "today",
    }).state;
    expect(chosenDayKey(failedToday)).toBe(CHOSEN);

    const home = nextDayState(failedToday, { type: "choose", key: "2026-12-12", now: 4_000 });
    expect(chosenDayKey(home.state)).toBeNull();
    expect(displayedDayKey(home.state)).toBe(TODAY);
    expect(displayedDay(home.state)).toBe(todayDay);
  });

  it("drops a chosen day even when the new day equals its key; it is today's fetch, not chosen", () => {
    const chosen = day("2026-12-12", "holnap evangéliuma");
    const state = loadedChosen("2026-12-12", chosen);
    const newDay = nextDayState(state, { type: "visible", key: "2026-12-12", now: 3_000 });

    expect(newDay.fetch).toBe(true);
    expect(newDay.fetchChosen).toBe(false);
    expect(chosenDayKey(newDay.state)).toBeNull();
    expect(displayedDay(newDay.state)).toBe(todayDay);
  });

  it("drops the chosen day on a new-day foreground return even if a hidden tick already advanced today", () => {
    const state = loadedChosen();
    const hiddenTick = nextDayState(state, { type: "tick", key: "2026-12-12", now: 2_000 }).state;
    expect(chosenDayKey(hiddenTick)).toBe(CHOSEN);

    const returned = nextDayState(hiddenTick, {
      type: "visible",
      key: "2026-12-12",
      now: 3_000,
      observedKey: TODAY,
    });

    expect(returned.fetch).toBe(true);
    expect(returned.fetchChosen).toBe(false);
    expect(chosenDayKey(returned.state)).toBeNull();
    expect(displayedDay(returned.state)).toBe(todayDay);
  });

  it("keeps the chosen day on a same-day return against the last observed day", () => {
    const state = loadedChosen();
    const sameDay = nextDayState(state, {
      type: "visible",
      key: TODAY,
      now: 3_000,
      observedKey: TODAY,
    });

    expect(sameDay.fetchChosen).toBe(false);
    expect(chosenDayKey(sameDay.state)).toBe(CHOSEN);
    expect(displayedDay(sameDay.state)).toBe(chosenDay);
  });
});

describe("stored day", () => {
  it("round-trips the normalised day through storage, text included", () => {
    const stored: Day = {
      key: "2026-12-11",
      penance: 1,
      readings: [
        { kind: "evangélium", ref: "Mt 11,16-19", texts: ["Első.", "Második."] },
        { kind: "zsoltár", ref: "Zsolt 1,1-2.3.4 és 6", texts: [] },
        { kind: "olvasmány", ref: "Iz 48,17-19", texts: ["<br>Egy <b>szöveg</b>."] },
      ],
    };

    expect(parseStoredDay(serializeDay(stored))).toEqual(stored);
    // The order is the day's, and the shape says which order it is (ADR-0013).
    expect(JSON.parse(serializeDay(stored))).toMatchObject({ v: 2, readings: stored.readings });
  });

  it("ignores a day that was never stored or is empty", () => {
    expect(parseStoredDay(null)).toBeNull();
    expect(parseStoredDay("")).toBeNull();
    expect(parseStoredDay("   ")).toBeNull();
  });

  it("ignores malformed JSON", () => {
    expect(parseStoredDay("{")).toBeNull();
    expect(parseStoredDay("undefined")).toBeNull();
  });

  it("ignores JSON of a foreign shape", () => {
    const foreign = [
      "null",
      "42",
      '"day"',
      "[]",
      "{}",
      '{"key":"2026-12-11"}',
      '{"key":42,"penance":0,"readings":[]}',
      '{"key":"2026-12-11","penance":0}',
      '{"key":"2026-12-11","penance":0,"readings":"nope"}',
      '{"key":"2026-12-11","penance":9,"readings":[]}',
      '{"key":"2026-12-11","penance":1.5,"readings":[]}',
      '{"key":"2026-12-11","penance":"1","readings":[]}',
      '{"key":"2026-12-11","penance":0,"readings":[{"kind":"ima","ref":"Iz 1,1","texts":[]}]}',
      '{"key":"2026-12-11","penance":0,"readings":[{"kind":"olvasmány","ref":""}]}',
      '{"key":"2026-12-11","penance":0,"readings":[{"kind":"olvasmány"}]}',
      // A reading stored before the text was kept (#14) is no day at all.
      '{"key":"2026-12-11","penance":0,"readings":[{"kind":"olvasmány","ref":"Iz 1,1"}]}',
      '{"key":"2026-12-11","penance":0,"readings":[{"kind":"olvasmány","ref":"Iz 1,1","texts":"nope"}]}',
      '{"key":"2026-12-11","penance":0,"readings":[{"kind":"olvasmány","ref":"Iz 1,1","texts":[42]}]}',
      // The v1 shape: a day stored before ADR-0008 is no day at all.
      '{"key":"2026-12-11","color":"lila","groups":[{"title":"x","readings":[]}]}',
      // A day stored before the reading order was reversed (ADR-0013) is no
      // day at all: it carries no version, or the one before this shape.
      '{"key":"2026-12-11","penance":0,"readings":[]}',
      '{"v":1,"key":"2026-12-11","penance":0,"readings":[]}',
      '{"v":"2","key":"2026-12-11","penance":0,"readings":[]}',
    ];

    for (const raw of foreign) {
      expect(parseStoredDay(raw), raw).toBeNull();
    }
  });

  it("keeps a genuine day that carries no readings", () => {
    const empty: Day = { key: "2026-12-11", penance: 0, readings: [] };
    expect(parseStoredDay(serializeDay(empty))).toEqual(empty);
  });
});
