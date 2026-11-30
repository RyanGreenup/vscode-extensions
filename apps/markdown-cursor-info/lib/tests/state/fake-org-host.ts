// An in-memory OrgHost: one document, edits applied for real, prompts answered
// from a queue, and everything the commands did recorded for assertions.

import type {
  CursorPlacement,
  OrgHost,
  OrgSelection,
  OrgSettings,
  Position,
  RegionRequest,
} from "../../src/index.js";

import { apply_text_edits } from "../../src/core/org/markdown-edits.js";
import { DEFAULT_ORG_SETTINGS } from "../../src/index.js";

const DOCUMENT_ID = "file:///notes/todo.md";

interface FakeOrgHost {
  readonly answers: (string | undefined)[];
  readonly host: OrgHost;
  readonly placements: CursorPlacement[];
  readonly regions: RegionRequest[];
  readonly state: {
    cursor: Position;
    isMarkdown: boolean;
    refuseEdits: boolean;
    selection: OrgSelection | undefined;
    settings: OrgSettings;
    text: string;
  };
  readonly warnings: string[];
}

/**
 * A host holding one document, with the cursor at `cursor`.
 *
 * @param text - The document.
 * @param cursor - The 0-based cursor, the start of the document by default.
 * @returns The host and what it records.
 */
const createFakeOrgHost = (
  text: string,
  cursor?: Readonly<Position>,
): FakeOrgHost => {
  const answers: (string | undefined)[] = [];
  const placements: CursorPlacement[] = [];
  const regions: RegionRequest[] = [];
  const warnings: string[] = [];
  const state: FakeOrgHost["state"] = {
    cursor: { character: cursor?.character ?? 0, line: cursor?.line ?? 0 },
    isMarkdown: true,
    refuseEdits: false,
    selection: undefined,
    settings: { ...DEFAULT_ORG_SETTINGS },
    text,
  };

  const host: OrgHost = {
    activeDocument: () => ({
      cursor: state.cursor,
      id: DOCUMENT_ID,
      isMarkdown: state.isMarkdown,
      path: "/notes/todo.md",
      selection: state.selection,
      text: state.text,
    }),
    applyEdits: (_id, edits) => {
      if (state.refuseEdits) {
        return Promise.resolve(false);
      }
      state.text = apply_text_edits(state.text, [...edits]);
      return Promise.resolve(true);
    },
    ask: () => Promise.resolve(answers.shift()),
    documentText: (id) => (id === DOCUMENT_ID ? state.text : undefined),
    openRegion: (request) => {
      regions.push(request);
      return Promise.resolve();
    },
    pick: () => Promise.resolve(answers.shift()),
    placeCursor: (_id, placement) => {
      placements.push({ ...placement });
      state.cursor = { ...placement.position };
    },
    settings: () => state.settings,
    warn: (message) => {
      warnings.push(message);
    },
  };

  return { answers, host, placements, regions, state, warnings };
};

export { createFakeOrgHost, DOCUMENT_ID };
export type { FakeOrgHost };
