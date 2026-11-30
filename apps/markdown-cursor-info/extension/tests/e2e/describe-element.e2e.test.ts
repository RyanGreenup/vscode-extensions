// Runs under mocha inside a real VS Code window (see vscode-test.config.mjs), with
// the built extension loaded. `describe` and `it` are mocha's globals here.

import type { Inspection } from "@ryangreenup/markdown-cursor-info-lib";

import assert from "node:assert/strict";
import {
  commands,
  extensions,
  Position,
  Selection,
  window,
  workspace,
} from "vscode";

const COMMAND = "markdown-cursor-info.describeElement";
const EXTENSION_ID = "ryangreenup.markdown-cursor-info";

const MARKDOWN = ["# Notes", "", "- first", "- second", "  more", ""].join(
  "\n",
);

/**
 * Open an untitled document and put the cursor at a 0-based position.
 *
 * @param language - The document's language id.
 * @param content - The document text.
 * @param position - Where the cursor goes.
 */
const openAt = async (
  language: string,
  content: string,
  position: Readonly<Position>,
): Promise<void> => {
  const document = await workspace.openTextDocument({ content, language });
  const editor = await window.showTextDocument(document);
  editor.selection = new Selection(position, position);
};

const describeAtCursor = (): Promise<Inspection | undefined> =>
  Promise.resolve(commands.executeCommand<Inspection | undefined>(COMMAND));

describe("markdown-cursor-info", () => {
  // VS Code activates the extension on the first run of its command; do it
  // up front so the registration check does not depend on test order.
  // Activating again is a no-op.
  beforeEach(async () => {
    await extensions.getExtension(EXTENSION_ID)?.activate();
  });

  afterEach(async () => {
    await commands.executeCommand("workbench.action.closeAllEditors");
  });

  it("registers its command", async () => {
    const all = await commands.getCommands(true);

    assert.ok(all.includes(COMMAND));
  });

  it("describes the list item under the cursor", async () => {
    // Line 5 ("  more"), column 3: a continuation of the second item.
    await openAt("markdown", MARKDOWN, new Position(4, 2));

    const inspection = await describeAtCursor();

    assert.deepEqual(
      inspection?.elements.map((element) => element.label),
      ['Section (h1) "Notes"', "Bullet list", "List item", "Paragraph"],
    );
    assert.equal(
      inspection.message,
      "Paragraph: Ln 4, Col 3 to Ln 5, Col 7; " +
        "in List item: Ln 4, Col 1 to Ln 5, Col 7; " +
        "in Bullet list: Ln 3, Col 1 to Ln 5, Col 7; " +
        'in Section (h1) "Notes": Ln 1, Col 1 to Ln 5, Col 7',
    );
  });

  it("describes a heading", async () => {
    await openAt("markdown", MARKDOWN, new Position(0, 3));

    const inspection = await describeAtCursor();

    assert.equal(inspection?.elements.at(-1)?.label, 'Heading (h1) "Notes"');
  });

  it("asks for a markdown file in other languages", async () => {
    await openAt("plaintext", "# not markdown", new Position(0, 0));

    const inspection = await describeAtCursor();

    assert.deepEqual(inspection?.elements, []);
  });
});
