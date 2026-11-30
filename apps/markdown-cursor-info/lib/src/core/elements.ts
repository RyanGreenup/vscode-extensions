// Pure functions: find the markdown elements that contain a cursor, and
// describe them. No state, no editor API.

import type { Nodes, Parents, Root } from "mdast";

import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";

/**
 * A place in a document, as the editor status bar shows it: both numbers
 * start at 1. A column is a cursor position, so the end of an element is
 * the column just after its last character.
 */
interface SourcePoint {
  readonly column: number;
  readonly line: number;
}

/** Where an element starts and ends. */
interface SourceRange {
  readonly end: SourcePoint;
  readonly start: SourcePoint;
}

/** One element of a markdown document. */
interface MarkdownElement {
  /** A short, human-readable name, such as `Heading (h2) "Install"`. */
  readonly label: string;
  readonly range: SourceRange;
}

/** The longest heading text that a label quotes. */
const MAX_TITLE_LENGTH = 40;
const ELLIPSIS = "...";

/** mdast node types not worth reporting: they add nothing to their parent. */
const SKIPPED_TYPES = new Set<string>(["root", "text"]);

/** Labels of the node types that need no detail from the node itself. */
const LABELS: Readonly<Record<string, string>> = {
  blockquote: "Blockquote",
  break: "Line break",
  definition: "Link definition",
  delete: "Strikethrough",
  emphasis: "Emphasis",
  footnoteDefinition: "Footnote definition",
  footnoteReference: "Footnote reference",
  html: "HTML",
  image: "Image",
  imageReference: "Image reference",
  inlineCode: "Inline code",
  linkReference: "Link reference",
  paragraph: "Paragraph",
  strong: "Strong",
  table: "Table",
  tableCell: "Table cell",
  tableRow: "Table row",
  thematicBreak: "Thematic break",
};

const textOf = (node: Readonly<Nodes>): string => {
  if ("value" in node) {
    return node.value;
  }
  if ("children" in node) {
    return node.children.map((child) => textOf(child)).join("");
  }
  return "";
};

const titleOf = (node: Readonly<Nodes>): string => {
  const text = textOf(node).replaceAll(/\s+/gu, " ").trim();
  return text.length > MAX_TITLE_LENGTH
    ? `"${text.slice(0, MAX_TITLE_LENGTH - ELLIPSIS.length)}${ELLIPSIS}"`
    : `"${text}"`;
};

const listItemLabel = (checked: boolean | null | undefined): string => {
  if (checked === true) {
    return "Task item (done)";
  }
  return checked === false ? "Task item (open)" : "List item";
};

/**
 * Name one mdast node for a person.
 *
 * @param node - The node.
 * @returns Its label.
 */
const labelOf = (node: Readonly<Nodes>): string => {
  if (node.type === "code") {
    const lang = node.lang ?? "";
    return lang === "" ? "Code block" : `Code block (${lang})`;
  }
  if (node.type === "heading") {
    return `Heading (h${String(node.depth)}) ${titleOf(node)}`;
  }
  if (node.type === "link") {
    return `Link (${node.url})`;
  }
  if (node.type === "list") {
    return node.ordered === true ? "Ordered list" : "Bullet list";
  }
  if (node.type === "listItem") {
    return listItemLabel(node.checked);
  }
  return LABELS[node.type] ?? node.type;
};

const rangeOf = (node: Readonly<Nodes>): SourceRange | undefined =>
  node.position
    ? {
        end: { column: node.position.end.column, line: node.position.end.line },
        start: {
          column: node.position.start.column,
          line: node.position.start.line,
        },
      }
    : undefined;

const compare = (a: SourcePoint, b: SourcePoint): number =>
  a.line === b.line ? a.column - b.column : a.line - b.line;

const contains = (range: SourceRange, point: SourcePoint): boolean =>
  compare(range.start, point) <= 0 && compare(point, range.end) <= 0;

/**
 * The nodes from just below `parent` down to the innermost one that holds
 * `point`, outermost first.
 */
const nodePathAt = (
  parent: Readonly<Parents>,
  point: SourcePoint,
): readonly Nodes[] => {
  const child = parent.children.find((candidate) => {
    const range = rangeOf(candidate);
    return range !== undefined && contains(range, point);
  });
  if (child === undefined) {
    return [];
  }
  return "children" in child ? [child, ...nodePathAt(child, point)] : [child];
};

/**
 * The heading sections of a document. A section runs from its heading to
 * the end of the last block before the next heading of the same or a
 * higher level. Only headings at the top level of the document open one.
 */
const sectionsOf = (root: Readonly<Root>): MarkdownElement[] => {
  const blocks = root.children;
  return blocks.flatMap((heading, index) => {
    if (heading.type !== "heading") {
      return [];
    }
    const next = blocks.findIndex(
      (later, laterIndex) =>
        laterIndex > index &&
        later.type === "heading" &&
        later.depth <= heading.depth,
    );
    const last = blocks[next === -1 ? blocks.length - 1 : next - 1];
    const start = rangeOf(heading);
    const end = last === undefined ? undefined : rangeOf(last);
    if (start === undefined || end === undefined) {
      return [];
    }
    return [
      {
        label: `Section (h${String(heading.depth)}) ${titleOf(heading)}`,
        range: { end: end.end, start: start.start },
      },
    ];
  });
};

/**
 * Parse markdown, with the GitHub extensions (tables, task lists,
 * strikethrough, footnotes, autolinks).
 *
 * @param markdown - The document text.
 * @returns The mdast tree.
 */
const parse = (markdown: string): Root =>
  fromMarkdown(markdown, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  });

/**
 * Find every element that contains a point of a markdown document: the
 * heading sections it falls in, then the blocks and inline elements down to
 * the innermost one.
 *
 * @param markdown - The document text.
 * @param point - The cursor, with line and column counted from 1.
 * @returns The elements, outermost first. Empty when none holds the point.
 */
const elementsAt = (
  markdown: string,
  point: SourcePoint,
): MarkdownElement[] => {
  const root = parse(markdown);
  const sections = sectionsOf(root).filter((section) =>
    contains(section.range, point),
  );
  const nodes = nodePathAt(root, point)
    .filter((node) => !SKIPPED_TYPES.has(node.type))
    .flatMap((node) => {
      const range = rangeOf(node);
      return range === undefined ? [] : [{ label: labelOf(node), range }];
    });
  return [...sections, ...nodes];
};

/**
 * Write a range the way the editor status bar names positions.
 *
 * @param range - The range.
 * @returns For example `Ln 3, Col 1 to Ln 5, Col 12`.
 */
const formatRange = (range: SourceRange): string =>
  `Ln ${String(range.start.line)}, Col ${String(range.start.column)} to ` +
  `Ln ${String(range.end.line)}, Col ${String(range.end.column)}`;

/**
 * Describe the elements at the cursor in one line, innermost first, since
 * that is the one the user asked about.
 *
 * @param elements - The elements, outermost first, as `elementsAt` returns.
 * @param point - The cursor, to name when there is no element.
 * @returns The text of the notification.
 */
const describeElements = (
  elements: readonly MarkdownElement[],
  point: SourcePoint,
): string => {
  if (elements.length === 0) {
    return `No markdown element at Ln ${String(point.line)}, Col ${String(point.column)}.`;
  }
  const parts: string[] = [];
  for (const element of elements) {
    parts.unshift(`${element.label}: ${formatRange(element.range)}`);
  }
  return parts.join("; in ");
};

export {
  describeElements,
  elementsAt,
  formatRange,
  type MarkdownElement,
  type SourcePoint,
  type SourceRange,
};
