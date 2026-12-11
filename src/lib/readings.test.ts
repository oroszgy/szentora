import { describe, expect, it } from "vitest";
import { READINGS_BASE_URL } from "../config";
import {
  colorToken,
  nextDayState,
  normalizeDay,
  parseStoredDay,
  readingsMessage,
  readingsUrl,
  serializeDay,
  startDayState,
  type Day,
  type DayState,
} from "./readings";

const HOUR_MS = 60 * 60 * 1000;

function day(key: string, ref = "Iz 48,17-19"): Day {
  return {
    key,
    color: "lila",
    groups: [{ title: "adventi idő 2. hét, péntek", readings: [{ kind: "olvasmány", ref }] }],
  };
}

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
          {
            title: "adventi idő 2. hét, péntek",
            colorText: "lila",
            parts: [
              { short_title: "kezdőének" },
              { short_title: "olvasmány", ref: "Iz 48,17-19" },
              { short_title: "könyörgés" },
              { short_title: "zsoltár", ref: "Zsolt 1,1-2.3.4 és 6" },
              { short_title: "alleluja", ref: null },
              { short_title: "evangélium", ref: "Mt 11,16-19" },
            ],
          },
        ],
      },
      "2026-12-11",
    );

    expect(day).toEqual({
      key: "2026-12-11",
      color: "lila",
      groups: [
        {
          title: "adventi idő 2. hét, péntek",
          readings: [
            { kind: "olvasmány", ref: "Iz 48,17-19" },
            { kind: "zsoltár", ref: "Zsolt 1,1-2.3.4 és 6" },
            { kind: "evangélium", ref: "Mt 11,16-19" },
          ],
        },
      ],
    });
  });

  it("orders the kinds liturgically and drops a part repeated in one celebration", () => {
    const day = normalizeDay(
      {
        celebration: [
          {
            title: "nap",
            colorText: "zöld",
            parts: [
              { short_title: "olvasmány", ref: "Iz 48,17-19" },
              { short_title: "zsoltár", ref: "Zsolt 1,1-2.3.4 és 6" },
              { short_title: "szent lecke", ref: "ApCsel 13,16-17;22-25" },
              { short_title: "zsoltár", ref: "Zsolt 1,1-2.3.4 és 6" },
              { short_title: "alleluja", ref: "Jn 15,15b" },
              { short_title: "evangélium", ref: "Mt 11,16-19" },
              { short_title: "passió", ref: "Mk 14,1-15,47" },
            ],
          },
        ],
      },
      "2026-12-11",
    );

    expect(day.groups[0]?.readings).toEqual([
      { kind: "olvasmány", ref: "Iz 48,17-19" },
      { kind: "szentlecke", ref: "ApCsel 13,16-17;22-25" },
      { kind: "zsoltár", ref: "Zsolt 1,1-2.3.4 és 6" },
      { kind: "alleluja", ref: "Jn 15,15b" },
      { kind: "evangélium", ref: "Mt 11,16-19" },
    ]);
  });

  it("merges celebrations with identical readings and keeps different ones apart", () => {
    const same = [{ short_title: "olvasmány", ref: "Iz 48,17-19" }];
    const day = normalizeDay(
      {
        celebration: [
          {
            title: "adventi idő 2. hét, péntek",
            colorText: "lila",
            parts: same,
          },
          {
            title: "Szent I. Damazusz pápa (tetszés szerinti emléknap)",
            colorText: "fehér",
            parts: same,
          },
          {
            name: "Karácsony – Éjféli mise",
            colorText: "fehér",
            parts: [{ short_title: "olvasmány", ref: "Iz 9,1-6" }],
          },
        ],
      },
      "2026-12-11",
    );

    expect(day.color).toBe("lila");
    expect(day.groups).toEqual([
      {
        title: "adventi idő 2. hét, péntek · Szent I. Damazusz pápa (tetszés szerinti emléknap)",
        readings: [{ kind: "olvasmány", ref: "Iz 48,17-19" }],
      },
      {
        title: "Karácsony – Éjféli mise",
        readings: [{ kind: "olvasmány", ref: "Iz 9,1-6" }],
      },
    ]);
  });

  it("flattens raw arrays of alternative parts", () => {
    const day = normalizeDay(
      {
        celebration: [
          {
            title: "Karácsony – Ünnepi mise (főünnep)",
            colorText: "fehér",
            parts: [
              { short_title: "olvasmány", ref: "Iz 52,7-10" },
              [
                { short_title: "evangélium", ref: "Jn 1,1-18" },
                { short_title: "evangélium", ref: "Jn 1,1-5.9-14" },
              ],
              { short_title: "zsoltár", ref: "Zsolt 97,1.2-3ab.3cd-4.5-6" },
            ],
          },
        ],
      },
      "2026-12-25",
    );

    expect(day.groups[0]?.readings).toEqual([
      { kind: "olvasmány", ref: "Iz 52,7-10" },
      { kind: "zsoltár", ref: "Zsolt 97,1.2-3ab.3cd-4.5-6" },
      { kind: "evangélium", ref: "Jn 1,1-18" },
      { kind: "evangélium", ref: "Jn 1,1-5.9-14" },
    ]);
  });

  it("takes the first pipe-separated colour word", () => {
    const day = normalizeDay(
      {
        celebration: [
          {
            title: "Advent 3. vasárnapja",
            colorText: "rózsaszín|lila",
            parts: [{ short_title: "olvasmány", ref: "Iz 35,1-6a.10" }],
          },
        ],
      },
      "2026-12-13",
    );

    expect(day.color).toBe("rózsaszín");
  });

  it("returns a day without groups when nothing usable is there", () => {
    const day = normalizeDay(
      {
        celebration: [
          {
            title: "adventi idő 2. hét, péntek",
            colorText: "lila",
            parts: [
              { short_title: "kezdőének" },
              { short_title: "könyörgés" },
              { short_title: "olvasmány" },
              { short_title: "alleluja", ref: null },
              { short_title: "evangélium", ref: "   " },
            ],
          },
        ],
      },
      "2026-12-11",
    );

    expect(day.groups).toEqual([]);
  });

  it("never throws on malformed input", () => {
    for (const raw of [null, undefined, 42, "nope", [], {}, { celebration: "nope" }]) {
      expect(normalizeDay(raw, "2026-12-11")).toEqual({
        key: "2026-12-11",
        color: "",
        groups: [],
      });
    }
  });
});

describe("colorToken", () => {
  it("maps the seven liturgical colour words", () => {
    expect(colorToken("fehér")).toBe("white");
    expect(colorToken("lila")).toBe("purple");
    expect(colorToken("zöld")).toBe("green");
    expect(colorToken("piros")).toBe("red");
    expect(colorToken("rózsaszín")).toBe("rose");
    expect(colorToken("arany")).toBe("gold");
    expect(colorToken("fekete")).toBe("black");
  });

  it("falls back to the app's gold for an unknown or missing word", () => {
    expect(colorToken("bordó")).toBe("gold");
    expect(colorToken("")).toBe("gold");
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

  it("speaks when a loaded day has no readings at all", () => {
    const empty: Day = { key: "2026-12-11", color: "", groups: [] };
    expect(readingsMessage(state({ shown: empty }))).toBe("A mai olvasmányok nem érhetők el.");
  });

  it("speaks when a failure leaves nothing to show", () => {
    expect(readingsMessage(state({ failed: true }))).toBe("A mai olvasmányok nem érhetők el.");
  });

  it("stays silent when a failure leaves an earlier day painted", () => {
    expect(readingsMessage(state({ shown: day("2026-12-11"), failed: true }))).toBeNull();
  });
});

describe("stored day", () => {
  it("round-trips the normalised day through storage", () => {
    const stored: Day = {
      key: "2026-12-11",
      color: "lila",
      groups: [
        {
          title: "adventi idő 2. hét, péntek",
          readings: [
            { kind: "olvasmány", ref: "Iz 48,17-19" },
            { kind: "zsoltár", ref: "Zsolt 1,1-2.3.4 és 6" },
            { kind: "evangélium", ref: "Mt 11,16-19" },
          ],
        },
      ],
    };

    expect(parseStoredDay(serializeDay(stored))).toEqual(stored);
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
      '{"key":42,"color":"lila","groups":[]}',
      '{"key":"2026-12-11","color":"lila"}',
      '{"key":"2026-12-11","color":"lila","groups":"nope"}',
      '{"key":"2026-12-11","color":"lila","groups":[{"title":42,"readings":[]}]}',
      '{"key":"2026-12-11","color":"lila","groups":[{"title":"x","readings":[{"kind":"ima","ref":"Iz 1,1"}]}]}',
      '{"key":"2026-12-11","color":"lila","groups":[{"title":"x","readings":[{"kind":"olvasmány","ref":""}]}]}',
      '{"key":"2026-12-11","color":"lila","groups":[{"title":"x","readings":[{"kind":"olvasmány"}]}]}',
    ];

    for (const raw of foreign) {
      expect(parseStoredDay(raw), raw).toBeNull();
    }
  });

  it("keeps a genuine day that carries no readings", () => {
    const empty: Day = { key: "2026-12-11", color: "", groups: [] };
    expect(parseStoredDay(serializeDay(empty))).toEqual(empty);
  });
});
