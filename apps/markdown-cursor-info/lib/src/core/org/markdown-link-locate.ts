// Finding the link under a cursor, whichever of markdown's spellings it was
// written in. See ./markdown-link.ts for why the node alone cannot say.

import type { Definition, Image, Link, LinkReference, Nodes } from "mdast";

import { visit } from "unist-util-visit";

import type { WithPosition } from "./markdown-heading.js";

import { hasPosition, MDAST_FEATURES } from "./markdown-heading.js";
import { markdownToMdast } from "./parse.js";

/** How a link was written, which decides how a rewrite of it is written back. */
type LinkForm = "inline" | "image" | "autolink" | "bare" | "wiki" | "reference";

/** What the client is told about the link under the cursor, and all it needs. */
interface FoundLink {
  form: LinkForm;
  /** Where it points. A reference reports its definition's url, not its label. */
  url: string;
  /** What is shown, empty where the spelling has no room for it. */
  text: string;
}

/** A link located in the source, with everything a rewrite of it needs. */
interface LocatedLink extends FoundLink {
  /** The link's own span, as offsets into the document */
  start: number;
  end: number;
  title: string | undefined;
  /** Reference links only: the label, and the definition to rewrite alongside. */
  identifier?: string | undefined;
  reference_type?: LinkReference["referenceType"] | undefined;
  definition?:
    | { start: number; end: number; title: string | undefined }
    | undefined;
}

/** Anything the parser gave a position, with offsets that may be absent. */
interface Positioned {
  position: {
    start: { offset?: number | undefined };
    end: { offset?: number | undefined };
  };
}

interface Span {
  start: number;
  end: number;
}

/** The characters a wikilink spends on brackets at each end. */
const WIKI_BRACKETS = 2;

/** The source offsets a node covers. */
function span_of(node: Positioned): Span {
  return {
    start: node.position.start.offset ?? 0,
    end: node.position.end.offset ?? 0,
  };
}

/** Whether `offset` falls inside `node`. */
function covers(node: Positioned, offset: number): boolean {
  const { start, end } = span_of(node);
  return start <= offset && offset < end;
}

/**
 * Which spelling produced this `link` node, read off the source it covers.
 *
 * The node cannot say. A wikilink, an autolink and a bare url all arrive as
 * `link`, and only the characters at its offsets tell them apart.
 */
function form_of(source: string): Exclude<LinkForm, "image" | "reference"> {
  if (source.startsWith("[[")) {
    return "wiki";
  }
  if (source.startsWith("<")) {
    return "autolink";
  }
  if (source.startsWith("[")) {
    return "inline";
  }
  return "bare";
}

/**
 * The source a node's children cover, which is the link's display text.
 *
 * Sliced from the document rather than taken off the children's values,
 * because the values are the rendered text: `[**bold**](url)` has one `strong`
 * child whose own child is `bold`, and rewriting the link from that would
 * quietly drop the emphasis.
 */
function children_source(md_text: string, node: Link | LinkReference): string {
  const [first] = node.children;
  const last = node.children.at(-1);
  if (first === undefined || last === undefined) {
    return "";
  }
  if (!hasPosition(first) || !hasPosition(last)) {
    return "";
  }

  return md_text.slice(span_of(first).start, span_of(last).end);
}

/**
 * The display half of a wikilink: what follows the `|`, and nothing when there
 * is no `|` at all.
 *
 * `[[Target]]` shows its target, so it has no display text of its own to edit,
 * and reporting the target as text would offer to rewrite it in two places.
 */
function wiki_text(source: string): string {
  const inner = source.slice(WIKI_BRACKETS, -WIKI_BRACKETS);
  const bar = inner.indexOf("|");
  return bar === -1 ? "" : inner.slice(bar + 1);
}

/** The text a `link` node of this spelling offers for editing. */
function link_text(md_text: string, link: Link, source: string): string {
  const form = form_of(source);
  if (form === "wiki") {
    return wiki_text(source);
  }
  // An autolink and a bare url show their destination and nothing else, so
  // there is no text to prefill and an empty answer leaves them alone.
  return form === "inline" ? children_source(md_text, link) : "";
}

function image_located(image: WithPosition<Image>): LocatedLink {
  return {
    form: "image",
    url: image.url,
    text: image.alt ?? "",
    title: image.title ?? undefined,
    ...span_of(image),
  };
}

function link_located(md_text: string, link: WithPosition<Link>): LocatedLink {
  const span = span_of(link);
  const source = md_text.slice(span.start, span.end);
  const form = form_of(source);

  return {
    form,
    url: link.url,
    text: link_text(md_text, link, source),
    title: link.title ?? undefined,
    ...span,
  };
}

function reference_located(
  md_text: string,
  reference: WithPosition<LinkReference>,
  definitions: Map<string, WithPosition<Definition>>,
): LocatedLink {
  // Always present: a `[text][id]` whose `[id]:` is missing is not parsed
  // as a reference at all, only as the characters it is written with.
  const definition = definitions.get(reference.identifier);
  return {
    form: "reference",
    url: definition?.url ?? "",
    text: children_source(md_text, reference),
    title: definition?.title ?? undefined,
    ...span_of(reference),
    identifier: reference.identifier,
    reference_type: reference.referenceType,
    definition:
      definition === undefined
        ? undefined
        : { ...span_of(definition), title: definition.title ?? undefined },
  };
}

/** Every definition in the tree by identifier, for references to resolve against. */
function collect_definitions(
  ast: ReturnType<typeof markdownToMdast>,
): Map<string, WithPosition<Definition>> {
  const definitions = new Map<string, WithPosition<Definition>>();
  visit(ast, "definition", (node) => {
    if (hasPosition(node)) {
      definitions.set(node.identifier, node);
    }
  });
  return definitions;
}

interface Search {
  md_text: string;
  offset: number;
  definitions: Map<string, WithPosition<Definition>>;
}

/** The link `node` is, when it is one and covers the cursor. */
function locate_node(node: Nodes, search: Search): LocatedLink | undefined {
  if (!hasPosition(node) || !covers(node, search.offset)) {
    return undefined;
  }
  if (node.type === "image") {
    return image_located(node);
  }
  if (node.type === "link") {
    return link_located(search.md_text, node);
  }
  if (node.type === "linkReference") {
    return reference_located(search.md_text, node, search.definitions);
  }
  return undefined;
}

/**
 * The innermost link covering `offset`, or undefined where there is none.
 *
 * Innermost because links nest: an image inside a link is the more specific
 * answer for a cursor inside the image. The walk is `visit`, which is pre-order,
 * so the last match is the deepest.
 */
function locate_link(md_text: string, offset: number): LocatedLink | undefined {
  const ast = markdownToMdast(md_text, { features: MDAST_FEATURES });
  const search: Search = {
    md_text,
    offset,
    definitions: collect_definitions(ast),
  };

  const hits: LocatedLink[] = [];
  visit(ast, (node) => {
    const hit = locate_node(node, search);
    if (hit !== undefined) {
      hits.push(hit);
    }
  });

  return hits.at(-1);
}

export { locate_link };
export type { FoundLink, LinkForm, LocatedLink };
