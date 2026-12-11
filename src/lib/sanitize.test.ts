import { describe, expect, it } from "vitest";
import { blocksOf, parseUpstreamText, readingBlocks, type InlineNode } from "./sanitize";

/** The shape a test cares about, without the node wrappers. */
function textOf(nodes: InlineNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text") return node.value;
      if (node.type === "br") return "\n";
      return textOf(node.children);
    })
    .join("");
}

/** The tags one block carries, in order, for asserting what survived. */
function tagsOf(nodes: InlineNode[]): string[] {
  const tags: string[] = [];
  const visit = (list: InlineNode[]): void => {
    for (const node of list) {
      if (node.type === "emph") {
        tags.push(node.tag);
        visit(node.children);
      }
    }
  };
  visit(nodes);
  return tags;
}

describe("parseUpstreamText", () => {
  it("keeps the whitelisted tags and drops every attribute", () => {
    const nodes = parseUpstreamText(
      '<b class="x">félkövér</b> <i>dőlt</i> <u>aláhúzott</u> <small>kicsi</small> <sup><small>2</small></sup>',
    );

    expect(tagsOf(nodes)).toEqual(["b", "i", "u", "small", "sup", "small"]);
    expect(textOf(nodes)).toBe("félkövér dőlt aláhúzott kicsi 2");
    expect(JSON.stringify(nodes)).not.toContain("class");
  });

  it("drops an unknown tag and keeps the text it wraps", () => {
    // 2027 carries two malformed <quote> elements in one gospel.
    const nodes = parseUpstreamText("<quote>Az Úr Lelke</quote> rajtam van.");

    expect(nodes).toEqual([
      { type: "text", value: "Az Úr Lelke" },
      { type: "text", value: " rajtam van." },
    ]);
  });

  it("drops a script or style element with its text, so nothing executable survives", () => {
    const nodes = parseUpstreamText("<script>alert(1)</script>Szöveg<style>p{}</style>");

    expect(nodes).toEqual([
      { type: "text", value: "alert(1)" },
      { type: "text", value: "Szöveg" },
      { type: "text", value: "p{}" },
    ]);
    expect(tagsOf(nodes)).toEqual([]);
  });

  it("keeps a <br> as a break node, self-closing or not", () => {
    expect(tagsOf(parseUpstreamText("a<br>b<br/>c"))).toEqual([]);
    expect(textOf(parseUpstreamText("a<br>b<br/>c"))).toBe("a\nb\nc");
  });

  it("decodes named and numeric entities after tokenising", () => {
    expect(textOf(parseUpstreamText("Kenyér &amp; bor &ndash; &#8222;ige&#8221;"))).toBe(
      "Kenyér & bor – „ige”",
    );
    expect(textOf(parseUpstreamText("&lt;b&gt; nem tag, csak jel"))).toBe("<b> nem tag, csak jel");
    expect(textOf(parseUpstreamText("&nemletezo; marad"))).toBe("&nemletezo; marad");
  });

  it("leaves a bare < alone as text", () => {
    expect(textOf(parseUpstreamText("kisebb, mint < 5"))).toBe("kisebb, mint < 5");
    expect(textOf(parseUpstreamText("vége <"))).toBe("vége <");
  });

  it("closes an unclosed element at the end instead of losing its text", () => {
    const nodes = parseUpstreamText("Első <b>második");

    expect(tagsOf(nodes)).toEqual(["b"]);
    expect(textOf(nodes)).toBe("Első második");
  });

  it("ignores a stray close tag", () => {
    expect(textOf(parseUpstreamText("a</b>b"))).toBe("ab");
    expect(tagsOf(parseUpstreamText("a</b>b"))).toEqual([]);
  });

  it("treats uppercase tags as their lowercase selves", () => {
    expect(tagsOf(parseUpstreamText("<B>nagy</B>"))).toEqual(["b"]);
    expect(textOf(parseUpstreamText("<B>nagy</B>"))).toBe("nagy");
  });
});

describe("readingBlocks", () => {
  it("breaks a prose text into paragraphs at every <br>", () => {
    const blocks = readingBlocks("Első bekezdés.<br>Második bekezdés.<br>Harmadik.");

    expect(blocks.map(textOf)).toEqual(["Első bekezdés.", "Második bekezdés.", "Harmadik."]);
  });

  it("trims the whitespace a break leaves around a paragraph", () => {
    const blocks = readingBlocks("Első.<br>\n   Második. <b>Vége.</b> <br>\n");

    expect(blocks.map(textOf)).toEqual(["Első.", "Második. Vége."]);
  });

  it("drops the empty paragraphs a run of breaks creates", () => {
    const blocks = readingBlocks("Első.<br><br><br>Második.");

    expect(blocks.map(textOf)).toEqual(["Első.", "Második."]);
  });

  it("keeps a psalm's cantor labels and its bold response inline", () => {
    const blocks = readingBlocks(
      "Válasz: <b>Irgalmas a mi Urunk, Istenünk: * könyörületre hajlik szíve.</b> (1 D<sup><small>2</small></sup>. tónus.)<br>\nElőénekes: Áldjad, lelkem, az Urat.<br>\nHívek: <b>Irgalmas a mi Urunk.</b>",
    );

    expect(blocks.map(textOf)).toEqual([
      "Válasz: Irgalmas a mi Urunk, Istenünk: * könyörületre hajlik szíve. (1 D2. tónus.)",
      "Előénekes: Áldjad, lelkem, az Urat.",
      "Hívek: Irgalmas a mi Urunk.",
    ]);
    expect(tagsOf(blocks[0] ?? [])).toEqual(["b", "sup", "small"]);
  });

  it("yields no block for a text with nothing readable in it", () => {
    expect(readingBlocks("")).toEqual([]);
    expect(readingBlocks("  \n ")).toEqual([]);
    expect(readingBlocks("<br><br>")).toEqual([]);
    expect(readingBlocks("<b></b>")).toEqual([]);
  });
});

describe("blocksOf", () => {
  it("splits already parsed nodes without re-parsing text", () => {
    const blocks = blocksOf([
      { type: "text", value: "Első." },
      { type: "br" },
      { type: "text", value: "Második." },
    ]);

    expect(blocks.map(textOf)).toEqual(["Első.", "Második."]);
  });
});
