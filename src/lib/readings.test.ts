import { describe, expect, it } from "vitest";
import { READINGS_BASE_URL } from "../config";
import { colorToken, normalizeDay, readingsUrl } from "./readings";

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
