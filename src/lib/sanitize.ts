/**
 * A day file's `text` is HTML inside a JSON string, and it is rendered, so it
 * passes this whitelist first (#16). The tags upstream actually uses survive
 * with every attribute stripped; any other tag is dropped and its text kept
 * (2027 carries two malformed `<quote>` elements that must read as plain
 * words). Entities are decoded after tokenising, so a `&lt;` can never become
 * markup. The result is a tree of nodes — text, `<br>`, emphasis — which the
 * shell turns into DOM; nothing upstream ever reaches `innerHTML`.
 */

/** The inline elements a day file's `text` uses, measured over 2027. */
export type EmphasisTag = "b" | "i" | "u" | "small" | "sup";

export type InlineNode =
  | { type: "text"; value: string }
  | { type: "br" }
  | { type: "emph"; tag: EmphasisTag; children: InlineNode[] };

const EMPHASIS_TAGS = new Set<string>(["b", "i", "u", "small", "sup"]);

/** The named entities worth decoding: upstream writes none, but the cost is a line. */
const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  shy: "\u00ad",
  ndash: "\u2013",
  mdash: "\u2014",
  hellip: "\u2026",
  laquo: "\u00ab",
  raquo: "\u00bb",
  ldquo: "\u201c",
  rdquo: "\u201d",
  bdquo: "\u201e",
  lsquo: "\u2018",
  rsquo: "\u2019",
  dagger: "\u2020",
};

const ENTITY = /&(#[0-9]+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g;

/** Decodes the usual named and numeric entities; anything unknown stays as written. */
function decodeEntities(text: string): string {
  return text.replace(ENTITY, (whole, body: string) => {
    if (body.startsWith("#")) {
      const code = body.startsWith("#x")
        ? Number.parseInt(body.slice(2), 16)
        : Number.parseInt(body.slice(1), 10);
      if (!Number.isInteger(code) || code <= 0 || code > 0x10ffff) return whole;
      try {
        return String.fromCodePoint(code);
      } catch {
        return whole;
      }
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? whole;
  });
}

type EmphasisNode = Extract<InlineNode, { type: "emph" }>;

/**
 * Upstream's text as nodes. A tag is only a tag when `<` is followed by a name;
 * anything else (`a < b`, an unfinished `<`) stays text, and an unclosed element
 * simply wraps what follows it.
 */
export function parseUpstreamText(html: string): InlineNode[] {
  const root: InlineNode[] = [];
  const stack: EmphasisNode[] = [];
  const target = (): InlineNode[] => stack[stack.length - 1]?.children ?? root;

  const pushText = (raw: string): void => {
    if (raw.length === 0) return;
    target().push({ type: "text", value: decodeEntities(raw) });
  };

  let at = 0;
  while (at < html.length) {
    const open = html.indexOf("<", at);
    if (open === -1) {
      pushText(html.slice(at));
      break;
    }
    pushText(html.slice(at, open));

    const close = html.indexOf(">", open);
    if (close === -1) {
      // An unterminated `<` is literal text, not a tag.
      pushText(html.slice(open));
      break;
    }

    const raw = html.slice(open + 1, close);
    at = close + 1;

    // Comments and doctypes carry nothing to read.
    if (raw.startsWith("!")) {
      if (raw.startsWith("!--")) {
        const end = html.indexOf("-->", close);
        at = end === -1 ? html.length : end + 3;
      }
      continue;
    }

    const match = /^(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)/.exec(raw);
    if (match === null) {
      // `< 5`, `<3`: the character is text.
      pushText("<");
      at = open + 1;
      continue;
    }

    const closing = match[1] === "/";
    const name = match[2]?.toLowerCase() ?? "";

    if (name === "br") {
      target().push({ type: "br" });
      continue;
    }

    if (!EMPHASIS_TAGS.has(name)) {
      // Not on the list: the tag goes, its content stays.
      continue;
    }

    if (!closing) {
      const node: EmphasisNode = { type: "emph", tag: name as EmphasisTag, children: [] };
      target().push(node);
      stack.push(node);
      continue;
    }

    // A close tag ends the nearest matching element; a stray one changes nothing.
    for (let index = stack.length - 1; index >= 0; index -= 1) {
      if (stack[index]?.tag === name) {
        stack.length = index;
        break;
      }
    }
  }

  return root;
}

/** The text a block carries, used to drop the empty ones a run of `<br>` creates. */
function isBlank(nodes: InlineNode[]): boolean {
  return nodes.every((node) => {
    if (node.type === "text") return node.value.trim().length === 0;
    if (node.type === "br") return true;
    return isBlank(node.children);
  });
}

/** Drops the whitespace a `<br>` leaves at the edges of the block after it. */
function trimStart(nodes: InlineNode[]): void {
  while (nodes.length > 0) {
    const first = nodes[0];
    if (first === undefined) return;
    if (first.type === "text") {
      first.value = first.value.replace(/^\s+/, "");
      if (first.value.length > 0) return;
      nodes.shift();
      continue;
    }
    if (first.type === "br") return;
    trimStart(first.children);
    if (first.children.length > 0) return;
    nodes.shift();
  }
}

function trimEnd(nodes: InlineNode[]): void {
  while (nodes.length > 0) {
    const last = nodes[nodes.length - 1];
    if (last === undefined) return;
    if (last.type === "text") {
      last.value = last.value.replace(/\s+$/, "");
      if (last.value.length > 0) return;
      nodes.pop();
      continue;
    }
    if (last.type === "br") return;
    trimEnd(last.children);
    if (last.children.length > 0) return;
    nodes.pop();
  }
}

/** Splits parsed nodes on `<br>` into the blocks the pane sets as paragraphs or lines. */
export function blocksOf(nodes: InlineNode[]): InlineNode[][] {
  const blocks: InlineNode[][] = [];
  let current: InlineNode[] = [];

  for (const node of nodes) {
    if (node.type === "br") {
      blocks.push(current);
      current = [];
      continue;
    }
    current.push(node);
  }
  blocks.push(current);

  return blocks
    .filter((block) => !isBlank(block))
    .map((block) => {
      trimStart(block);
      trimEnd(block);
      return block;
    });
}

/**
 * One reading text as its blocks: the pane sets a paragraph in prose and a line
 * in a flattened psalm (#10), one block per `<br>`. A text with nothing readable
 * in it yields no blocks at all — the pane then shows the header and nothing
 * else, rather than inventing a sentence (#16).
 */
export function readingBlocks(html: string): InlineNode[][] {
  return blocksOf(parseUpstreamText(html));
}
