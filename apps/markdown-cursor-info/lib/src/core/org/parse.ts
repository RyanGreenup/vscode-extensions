// The markdown parser behind every org-mode edit. The neovim plugin parsed
// with satteri, a native addon that cannot be bundled into an extension, so
// this builds the same mdast from micromark and its extensions instead. Only
// wikilinks have no micromark extension worth depending on; they are lifted
// out of text nodes afterwards, which is all satteri's flag did.

import type { Link, Parent, PhrasingContent, Root, Text } from "mdast";

import { directiveFromMarkdown } from "mdast-util-directive";
import { fromMarkdown } from "mdast-util-from-markdown";
import { frontmatterFromMarkdown } from "mdast-util-frontmatter";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { mathFromMarkdown } from "mdast-util-math";
import { directive } from "micromark-extension-directive";
import { frontmatter } from "micromark-extension-frontmatter";
import { gfm } from "micromark-extension-gfm";
import { math } from "micromark-extension-math";

type Position = NonNullable<Root["position"]>;
type Point = Position["start"];

/** The parser options the plugin passed to satteri. Kept for the call sites. */
interface ParseOptions {
  features?: Readonly<Record<string, boolean>>;
}

// oxlint-disable-next-line sonarjs/super-linear-regex -- bounded by one line, matches satteri
const WIKILINK = /\[\[(?<target>[^\]|\n]+)(?:\|(?<text>[^\]\n]*))?\]\]/gu;

/** The offset of the first character of every line. */
const lineStarts = (text: string): number[] => {
  const starts = [0];
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === "\n") {
      starts.push(index + 1);
    }
  }
  return starts;
};

const pointAt = (starts: readonly number[], offset: number): Point => {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((starts[middle] ?? 0) <= offset) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return { column: offset - (starts[low] ?? 0) + 1, line: low + 1, offset };
};

const positionOf = (
  starts: readonly number[],
  start: number,
  end: number,
): Position => ({ end: pointAt(starts, end), start: pointAt(starts, start) });

/** The text node being split: its source slice and where it starts. */
interface Span {
  from: number;
  slice: string;
  starts: readonly number[];
}

const textPart = (span: Span, begin: number, finish: number): Text => ({
  position: positionOf(span.starts, span.from + begin, span.from + finish),
  type: "text",
  value: span.slice.slice(begin, finish),
});

const linkPart = (span: Span, match: RegExpExecArray, end: number): Link => {
  const { from, starts } = span;
  const start = match.index;
  const target = match.groups?.["target"] ?? "";
  const text = match.groups?.["text"];
  return {
    children: [
      {
        position: positionOf(starts, from + start + 2, from + end - 2),
        type: "text",
        value: text === undefined || text === "" ? target : text,
      },
    ],
    position: positionOf(starts, from + start, from + end),
    type: "link",
    url: target,
  };
};

const splitMatches = (
  span: Span,
  matches: readonly RegExpExecArray[],
): PhrasingContent[] => {
  const parts: PhrasingContent[] = [];
  let cursor = 0;
  for (const match of matches) {
    const start = match.index;
    const end = start + match[0].length;
    if (start > cursor) {
      parts.push(textPart(span, cursor, start));
    }
    parts.push(linkPart(span, match, end));
    cursor = end;
  }
  if (cursor < span.slice.length) {
    parts.push(textPart(span, cursor, span.slice.length));
  }
  return parts;
};

/**
 * Split one text node into text and wikilink nodes. The node's value can
 * differ from its source (escapes, entities), so the source is what is read;
 * a node whose source does not hold a wikilink is returned as it was.
 */
const splitText = (
  node: Text,
  source: string,
  starts: readonly number[],
): PhrasingContent[] => {
  const from = node.position?.start.offset;
  const to = node.position?.end.offset;
  if (from === undefined || to === undefined) {
    return [node];
  }
  const slice = source.slice(from, to);
  const matches = [...slice.matchAll(WIKILINK)];
  if (matches.length === 0 || slice !== node.value) {
    return [node];
  }
  return splitMatches({ from, slice, starts }, matches);
};

const liftWikilinks = (
  parent: Parent,
  source: string,
  starts: readonly number[],
): void => {
  const children: Parent["children"] = [];
  for (const child of parent.children) {
    if (child.type === "text") {
      children.push(...splitText(child, source, starts));
    } else {
      // Code and math hold literal text, never links.
      if ("children" in child && child.type !== "link") {
        liftWikilinks(child, source, starts);
      }
      children.push(child);
    }
  }
  parent.children = children;
};

/**
 * Parse markdown into mdast with GFM, math, frontmatter, directives and
 * wikilinks, every node carrying its source position.
 *
 * @param text - The markdown source.
 * @param _options - Ignored: every feature is always on.
 * @returns The mdast root.
 */
const markdownToMdast = (text: string, _options?: ParseOptions): Root => {
  const root = fromMarkdown(text, {
    extensions: [gfm(), math(), frontmatter(["yaml", "toml"]), directive()],
    mdastExtensions: [
      gfmFromMarkdown(),
      mathFromMarkdown(),
      frontmatterFromMarkdown(["yaml", "toml"]),
      directiveFromMarkdown(),
    ],
  });
  liftWikilinks(root, text, lineStarts(text));
  return root;
};

export { markdownToMdast };
export type { ParseOptions, Position };
