import { describe, expect, it, vi } from "vitest";

import type { CursorHost, CursorSnapshot } from "../../src/index.js";

import {
  createCursorInspector,
  NOT_MARKDOWN_MESSAGE,
} from "../../src/index.js";

vi.setConfig({ testTimeout: 5000 });

interface FakeHost {
  readonly host: CursorHost;
  readonly shown: string[];
}

const createFakeHost = (snapshot?: CursorSnapshot): FakeHost => {
  const shown: string[] = [];

  return {
    host: {
      currentCursor: () => snapshot,
      showInformation: (message) => {
        shown.push(message);
      },
    },
    shown,
  };
};

describe("createCursorInspector", () => {
  it("shows the elements at the cursor of a markdown document", () => {
    const fake = createFakeHost({
      cursor: { column: 3, line: 1 },
      isMarkdown: true,
      text: "# Hi",
    });

    const inspection = createCursorInspector(fake.host).inspect();

    expect(inspection.elements).toHaveLength(2);
    expect(fake.shown).toStrictEqual([
      'Heading (h1) "Hi": Ln 1, Col 1 to Ln 1, Col 5; ' +
        'in Section (h1) "Hi": Ln 1, Col 1 to Ln 1, Col 5',
    ]);
    expect(inspection.message).toBe(fake.shown[0]);
  });

  it("asks for a markdown file when the document is something else", () => {
    const fake = createFakeHost({
      cursor: { column: 1, line: 1 },
      isMarkdown: false,
      text: "# not markdown",
    });

    const inspection = createCursorInspector(fake.host).inspect();

    expect(inspection.elements).toStrictEqual([]);
    expect(fake.shown).toStrictEqual([NOT_MARKDOWN_MESSAGE]);
  });

  it("asks for a markdown file when no editor is open", () => {
    const fake = createFakeHost();

    createCursorInspector(fake.host).inspect();

    expect(fake.shown).toStrictEqual([NOT_MARKDOWN_MESSAGE]);
  });
});
