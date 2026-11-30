// Runs under mocha inside a real VS Code window (see vscode-test.config.mjs), with
// the built extension loaded. `describe` and `it` are mocha's globals here.

import type { TextEditor } from "vscode";

import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import {
  commands,
  extensions,
  Position,
  Selection,
  window,
  workspace,
} from "vscode";

const EXTENSION_ID = "ryangreenup.markdown-cursor-info";
const PREFIX = "markdown-cursor-info.";
const POLL_MS = 50;
const POLL_TRIES = 100;
const REGION = "markdown-org-region";

/**
 * Open an untitled markdown document with the cursor at a 0-based position.
 *
 * @param content - The document text.
 * @param line - The cursor's line.
 * @param character - The cursor's character.
 * @returns The editor.
 */
const openMarkdown = async (
  content: string,
  line: number,
  character: number,
): Promise<TextEditor> => {
  const document = await workspace.openTextDocument({
    content,
    language: "markdown",
  });
  const editor = await window.showTextDocument(document);
  const position = new Position(line, character);
  editor.selection = new Selection(position, position);
  return editor;
};

const run = (command: string, ...args: unknown[]): Promise<unknown> =>
  Promise.resolve(commands.executeCommand(`${PREFIX}${command}`, ...args));

/** Wait until a condition holds, such as a closed tab's group going away. */
const until = async (condition: () => boolean): Promise<void> => {
  for (let tries = 0; tries < POLL_TRIES && !condition(); tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- polling, one wait at a time
    await sleep(POLL_MS);
  }
  assert.ok(condition(), "condition never held");
};

describe("markdown org mode", () => {
  beforeEach(async () => {
    await extensions.getExtension(EXTENSION_ID)?.activate();
  });

  afterEach(async () => {
    await commands.executeCommand(
      "workbench.action.revertAndCloseActiveEditor",
    );
    await commands.executeCommand("workbench.action.closeAllEditors");
  });

  it("demotes and promotes the list item under the cursor", async () => {
    const editor = await openMarkdown("- alpha\n- beta\n", 1, 2);

    assert.equal(await run("demote"), true);
    assert.equal(editor.document.getText(), "- alpha\n  - beta\n");

    await run("promote");

    assert.equal(editor.document.getText(), "- alpha\n- beta\n");
  });

  it("inserts a sibling heading and puts the cursor on it", async () => {
    const editor = await openMarkdown("# One\n\ntext\n", 0, 0);

    await run("insertSibling");

    assert.match(editor.document.getText(), /\n# \n?/u);
    const { line } = editor.selection.active;
    assert.equal(editor.document.lineAt(line).text, "# ");
  });

  it("flips a task marker and lines up a table with the dwim command", async () => {
    const editor = await openMarkdown(
      "TODO x\n\n| a | bb |\n| - | -- |\n",
      0,
      0,
    );

    await run("dwimAtPoint");
    editor.selection = new Selection(2, 0, 2, 0);
    await run("dwimAtPoint");

    assert.equal(
      editor.document.getText(),
      "DONE x\n\n| a   | bb  |\n| --- | --- |\n",
    );
  });

  it("steps between table cells", async () => {
    const editor = await openMarkdown(
      "| a | b |\n| - | - |\n| 1 | 2 |\n",
      0,
      2,
    );

    assert.equal(await run("nextCell"), "moved");
    assert.deepEqual(
      [editor.selection.active.line, editor.selection.active.character],
      [0, 6],
    );
  });

  it("runs a JavaScript block and writes its output below", async () => {
    const editor = await openMarkdown("```js\nconsole.log(6 * 7)\n```\n", 1, 0);

    assert.equal(await run("executeCodeBlock"), true);
    assert.equal(
      editor.document.getText(),
      "```js id=js-1\nconsole.log(6 * 7)\n```\n\n```text output-of=js-1\n42\n```\n",
    );
  });

  it("writes a code block back on save, and returns to the source on close", async () => {
    const source = await openMarkdown("# A\n\n```python\nx = 1\n```\n", 3, 0);

    await run("editRegion");

    const region = window.activeTextEditor;
    assert.equal(region?.document.uri.scheme, REGION);
    assert.equal(region.document.languageId, "python");
    assert.equal(region.document.getText(), "x = 1");

    await region.edit((edit) => {
      edit.insert(new Position(0, 5), "\ny = 2");
    });
    await region.document.save();

    assert.equal(
      source.document.getText(),
      "# A\n\n```python\nx = 1\ny = 2\n```\n",
    );
    // A save keeps the tab, as `:w` keeps the plugin's popup.
    assert.equal(window.activeTextEditor?.document.uri.scheme, REGION);

    // What `ZZ` does after its save. Only the region tab may close.
    await commands.executeCommand("workbench.action.closeActiveEditor");
    await until(() => window.tabGroups.all.length === 1);
    // Back in the source, on the line the region was opened from.
    await until(
      () =>
        window.activeTextEditor?.document.uri.toString() ===
          source.document.uri.toString() &&
        window.activeTextEditor.selection.active.line === 3,
    );

    assert.equal(window.tabGroups.all[0]?.tabs.length, 1);
  });

  it("discards a region edit", async () => {
    const source = await openMarkdown("- item\n  child\n", 0, 0);

    await run("editRegion");
    await window.activeTextEditor?.edit((edit) => {
      edit.insert(new Position(0, 0), "changed ");
    });
    await run("abortRegion");
    await until(() => window.tabGroups.all.length === 1);

    assert.equal(source.document.getText(), "- item\n  child\n");
  });
});
