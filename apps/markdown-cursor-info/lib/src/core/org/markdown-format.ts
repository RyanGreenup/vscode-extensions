// Prettier for markdown, without losing this server's callouts.
//
// Prettier reads `> [!NOTE]` as ordinary text, so the break after the marker is
// collapsible whitespace and reflowing the paragraph - the default here - pulls
// the marker onto the body. The printer below pins that break, and only it.

import type { Result } from "neverthrow";
import type { AstPath, Printer } from "prettier";

import { err, ok } from "neverthrow";
// The standalone build, which loads only the plugins passed to it: the full
// entry point would bundle every parser prettier has into the extension.
import { builders } from "prettier/doc";
// The whole plugin, because its `options` (proseWrap among them) are not in
// its type declarations, and standalone prettier only knows options a plugin
// passed to it declares.
// oxlint-disable-next-line import/no-namespace
import * as markdownPlugin from "prettier/plugins/markdown";
import { format } from "prettier/standalone";

/**
 * A callout marker as a whole word - prettier has already split off any title.
 *
 * Case and the `-`/`+` fold suffix are accepted, as in ./markdown-admonition.ts.
 */
const CALLOUT_MARKER = /^\[![A-Za-z]+\][-+]?$/u;

/** Prettier's markdown AST is not published, so only the parts read here are named. */
interface MarkdownNode {
  type: string;
  value?: string;
  children?: MarkdownNode[];
}

/**
 * Whether `path` is the break ending a callout's marker line.
 *
 * Only the first break of the first sentence of a blockquote's first paragraph,
 * which is what closes `[!TIP]` or its to-end-of-line title. Later breaks are
 * prose, free to reflow.
 */
function isCalloutMarkerLineBreak(path: AstPath<MarkdownNode>): boolean {
  const { node } = path;
  if (node.type !== "whitespace" || node.value?.includes("\n") !== true) {
    return false;
  }

  const sentence = path.getParentNode(0);
  const paragraph = path.getParentNode(1);
  const blockquote = path.getParentNode(2);
  if (sentence?.type !== "sentence") {
    return false;
  }
  if (paragraph?.type !== "paragraph" || paragraph.children?.[0] !== sentence) {
    return false;
  }
  if (
    blockquote?.type !== "blockquote" ||
    blockquote.children?.[0] !== paragraph
  ) {
    return false;
  }

  const children = sentence.children ?? [];
  if (!CALLOUT_MARKER.test(children[0]?.value ?? "")) {
    return false;
  }
  return (
    children.find((child) => child.value?.includes("\n") === true) === node
  );
}

const mdast: Printer<MarkdownNode> = {
  ...markdownPlugin.printers.mdast,
  print(...printArgs: Parameters<Printer<MarkdownNode>["print"]>) {
    if (isCalloutMarkerLineBreak(printArgs[0])) {
      return builders.hardline;
    }
    return markdownPlugin.printers.mdast.print(...printArgs);
  },
};

/** Prettier's own markdown support, with the callout marker break pinned. */
const CALLOUT_PLUGIN = { ...markdownPlugin, printers: { mdast } };

/**
 * `md_text` as prettier writes it, with callout markers left on their own line.
 *
 * `prose_wrap` defaults to reflowing paragraphs to prettier's print width, the
 * case the printer above exists for; `"preserve"` keeps every break as it was.
 * Errors carry prettier's own message.
 */
export async function formatMarkdown(
  md_text: string,
  prose_wrap: "preserve" | "always" | "never" = "always",
): Promise<Result<string, string>> {
  try {
    return ok(
      await format(md_text, {
        parser: "markdown",
        proseWrap: prose_wrap,
        plugins: [CALLOUT_PLUGIN],
      }),
    );
  } catch (error) {
    return err(error instanceof Error ? error.message : String(error));
  }
}
