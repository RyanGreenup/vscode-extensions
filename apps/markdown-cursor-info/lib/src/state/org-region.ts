// Editing a region in a tab of its own: the neovim plugin's popup. The region
// is read when the tab opens and written back through the same parse when the
// tab is saved, so the document only changes by an edit computed here.

import type { RegionKind } from "../core/org/markdown-region.js";
import type { OrgHost } from "./org-host.js";

import {
  markdownRegionGet,
  markdownRegionSetEdits,
} from "../core/org/markdown-region.js";
import { regionPath } from "../core/region-path.js";
import { applyEdits, markdownDocument, valueOrWarn } from "./org-context.js";

const SOURCE_CLOSED = "The document this region came from is no longer open";

/**
 * Write a region's new text back into its source. The anchor (fence, bullet
 * or heading) finds the region again, however the edit moved its end.
 *
 * @param host - The editor.
 * @param region - Which region, by its source, kind and anchor.
 * @param text - The region's new contents.
 * @returns Whether the source now holds them.
 */
const saveRegion = async (
  host: Readonly<OrgHost>,
  region: Readonly<{ anchorLine: number; kind: RegionKind; sourceId: string }>,
  text: string,
): Promise<boolean> => {
  const source = host.documentText(region.sourceId);
  if (source === undefined) {
    host.warn(SOURCE_CLOSED);
    return false;
  }
  const edits = valueOrWarn(
    host,
    markdownRegionSetEdits({
      kind: region.kind,
      md_text: source,
      new_text: text,
      start_line: region.anchorLine + 1,
    }),
  );
  return (
    edits !== undefined && (await applyEdits(host, region.sourceId, edits))
  );
};

/**
 * Open the region under the cursor in its own maximized tab. "auto" takes
 * the innermost of code block, math, admonition, list item, footnote and
 * section; a named kind says when there is none rather than falling back.
 *
 * @param host - The editor.
 * @param kind - Which kind of region.
 * @returns Whether a tab opened.
 */
const editRegion = async (
  host: Readonly<OrgHost>,
  kind: RegionKind | "auto",
): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return false;
  }
  const region = valueOrWarn(
    host,
    markdownRegionGet({
      kind,
      md_text: document.text,
      start_line: document.cursor.line + 1,
    }),
  );
  if (region === undefined) {
    return false;
  }
  const identity = {
    anchorLine: region.anchor_line,
    kind: region.kind,
    sourceId: document.id,
  };
  await host.openRegion({
    cursor: document.cursor,
    path: regionPath(document.path, {
      anchorLine: region.anchor_line,
      kind: region.kind,
      lang: region.lang ?? undefined,
    }),
    save: (text) => saveRegion(host, identity, text),
    sourceId: document.id,
    text: region.value,
  });
  return true;
};

export { editRegion };
