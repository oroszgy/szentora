import { describe, expect, it } from "vitest";
import { READINGS_BASE_URL } from "../config";
import {
  breakStyle,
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
  const fetched = {
    key: "2026-12-11",
    shown,
    attemptedKey: "2026-12-11",
    lastAttemptAt: 1_000,
    failed: false,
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
    const failed = {
      key: "2026-12-11",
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
    const state = {
      key: "2026-12-12",
      shown,
      attemptedKey: "2026-12-12",
      lastAttemptAt: 2_000,
      failed: false,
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
    key: "2026-12-11",
    shown: null,
    attemptedKey: "2026-12-11",
    lastAttemptAt: 1_000,
    failed: false,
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
