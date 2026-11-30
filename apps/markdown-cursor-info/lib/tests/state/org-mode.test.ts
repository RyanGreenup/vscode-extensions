import { ok } from "neverthrow";
import { describe, expect, it, vi } from "vitest";

import type { CodeRunner } from "../../src/index.js";

import { createOrgMode } from "../../src/index.js";
import { createFakeOrgHost } from "./fake-org-host.js";

vi.setConfig({ testTimeout: 5000 });

const OUTLINE = ["# Title", "", "prose", "", "- alpha", "- beta", ""].join(
  "\n",
);
const TABLE = ["| a | bb |", "| - | -- |", "| 1 | 2 |", ""].join("\n");

const printing =
  (stdout: string): CodeRunner =>
  () =>
    Promise.resolve(ok({ exit_code: 0, stderr: "", stdout, timed_out: false }));

describe("createOrgMode outline commands", () => {
  it("demotes the list item under the cursor and promotes it back", async () => {
    const fake = createFakeOrgHost(OUTLINE, { character: 2, line: 5 });
    const org = createOrgMode({ host: fake.host });

    await expect(org.demote(false)).resolves.toBe(true);
    expect(fake.state.text).toContain("- alpha\n  - beta");

    await expect(org.promote(false)).resolves.toBe(true);
    expect(fake.state.text).toBe(OUTLINE);
  });

  it("demotes the section heading from prose, subtree included", async () => {
    const fake = createFakeOrgHost("# A\n\n## B\n\ntext\n", {
      character: 0,
      line: 4,
    });

    await createOrgMode({ host: fake.host }).demote(true);

    expect(fake.state.text).toBe("# A\n\n### B\n\ntext\n");
  });

  it("says why an H1 cannot be promoted", async () => {
    const fake = createFakeOrgHost(OUTLINE);

    await expect(
      createOrgMode({ host: fake.host }).promote(false),
    ).resolves.toBe(false);
    expect(fake.warnings).toHaveLength(1);
  });

  it("inserts a sibling item and asks for insert mode from a modal key", async () => {
    const fake = createFakeOrgHost(OUTLINE, { character: 0, line: 4 });

    await createOrgMode({ host: fake.host }).insertSibling({ modal: true });

    expect(fake.state.text).toContain("- alpha\n- \n- beta");
    expect(fake.placements).toStrictEqual([
      { position: { character: 2, line: 5 }, startInsert: true },
    ]);
  });

  it("inserts a child item without insert mode from a plain key", async () => {
    const fake = createFakeOrgHost(OUTLINE, { character: 0, line: 5 });

    await createOrgMode({ host: fake.host }).insertChild();

    expect(fake.state.text).toContain("- beta\n  - ");
    expect(fake.placements[0]?.startInsert).toBe(false);
  });

  it("toggles a task marker, and is silent on a line without one", async () => {
    const fake = createFakeOrgHost("TODO write\nplain\n");
    const org = createOrgMode({ host: fake.host });

    await expect(org.toggleTodo()).resolves.toBe(true);
    expect(fake.state.text).toBe("DONE write\nplain\n");

    fake.state.cursor = { character: 0, line: 1 };

    await expect(org.toggleTodo()).resolves.toBe(false);
    expect(fake.warnings).toStrictEqual([]);
  });

  it("completes every open task", async () => {
    const fake = createFakeOrgHost("TODO a\nDONE b\nTODO c\n");
    const org = createOrgMode({ host: fake.host });

    await expect(org.completeAllTodos()).resolves.toBe(true);
    expect(fake.state.text).toBe("DONE a\nDONE b\nDONE c\n");
    await expect(org.completeAllTodos()).resolves.toBe(false);
  });

  it("does nothing outside markdown", async () => {
    const fake = createFakeOrgHost("TODO a\n");
    fake.state.isMarkdown = false;
    const org = createOrgMode({ host: fake.host });

    await expect(org.toggleTodo()).resolves.toBe(false);
    await expect(org.demote(false)).resolves.toBe(false);
    await expect(org.formatTable()).resolves.toBe(false);
    await expect(org.editRegion()).resolves.toBe(false);
    expect(fake.state.text).toBe("TODO a\n");
  });

  it("warns when the editor refuses an edit", async () => {
    const fake = createFakeOrgHost("TODO a\n");
    fake.state.refuseEdits = true;

    await expect(createOrgMode({ host: fake.host }).toggleTodo()).resolves.toBe(
      false,
    );
    expect(fake.warnings).toStrictEqual(["The editor refused the edit"]);
  });
});

describe("createOrgMode table commands", () => {
  it("lines up a table", async () => {
    const fake = createFakeOrgHost(TABLE);

    await createOrgMode({ host: fake.host }).formatTable();

    expect(fake.state.text).toBe(
      ["| a   | bb  |", "| --- | --- |", "| 1   | 2   |", ""].join("\n"),
    );
  });

  it("says so off a table, unless asked quietly", async () => {
    const fake = createFakeOrgHost("prose\n");
    const org = createOrgMode({ host: fake.host });

    await expect(org.formatTableQuiet()).resolves.toBe(false);
    expect(fake.warnings).toStrictEqual([]);
    await expect(org.formatTable()).resolves.toBe(false);
    expect(fake.warnings).toHaveLength(1);
  });

  it("adds a row and a column", async () => {
    const fake = createFakeOrgHost(TABLE, { character: 2, line: 2 });
    const org = createOrgMode({ host: fake.host });

    await org.insertTableRow();
    await org.insertTableColumn();

    expect(fake.state.text.split("\n")).toHaveLength(5);
    expect(fake.state.text.split("\n")[0]?.split("|")).toHaveLength(5);
  });

  it("creates a table of the size asked for", async () => {
    const fake = createFakeOrgHost("prose\n");
    fake.answers.push("2x1");

    await createOrgMode({ host: fake.host }).createTable({ modal: true });

    expect(fake.state.text).toContain("|     |     |");
    expect(fake.placements[0]?.startInsert).toBe(true);
  });

  it("refuses a size it cannot read, and stops when the prompt is dismissed", async () => {
    const fake = createFakeOrgHost("prose\n");
    fake.answers.push("big", undefined);
    const org = createOrgMode({ host: fake.host });

    await expect(org.createTable()).resolves.toBe(false);
    await expect(org.createTable()).resolves.toBe(false);
    expect(fake.warnings).toStrictEqual([
      'Cannot read "big" as a table size, try 3x2',
    ]);
  });

  it("steps to the next cell, skipping the delimiter row", async () => {
    const fake = createFakeOrgHost(TABLE, { character: 2, line: 0 });
    const org = createOrgMode({ host: fake.host });

    await expect(org.nextCell()).resolves.toBe("moved");
    expect(fake.state.cursor).toStrictEqual({ character: 6, line: 0 });

    await org.nextCell();

    expect(fake.state.cursor).toStrictEqual({ character: 2, line: 2 });
  });

  it("steps back to the previous cell", async () => {
    const fake = createFakeOrgHost(TABLE, { character: 2, line: 2 });

    await expect(
      createOrgMode({ host: fake.host }).previousCell(),
    ).resolves.toBe("moved");
    expect(fake.state.cursor).toStrictEqual({ character: 6, line: 0 });
  });

  it("grows the table off its last cell and lands in the new row", async () => {
    const fake = createFakeOrgHost(TABLE, { character: 6, line: 2 });
    const org = createOrgMode({ host: fake.host });

    await expect(org.nextCell()).resolves.toBe("grew");
    expect(fake.state.text.split("\n")).toHaveLength(5);
    expect(fake.state.cursor.line).toBe(3);
  });

  it("falls through off a table and backwards off its front", async () => {
    const fake = createFakeOrgHost(`prose\n\n${TABLE}`);
    const org = createOrgMode({ host: fake.host });

    await expect(org.nextCell()).resolves.toBe("none");

    fake.state.cursor = { character: 2, line: 2 };

    await expect(org.previousCell()).resolves.toBe("none");
  });
});

describe("createOrgMode prompted writes", () => {
  it("inserts the admonition type picked", async () => {
    const fake = createFakeOrgHost("prose\n", { character: 0, line: 0 });
    fake.answers.push("TIP");

    await createOrgMode({ host: fake.host }).insertAdmonition({ modal: true });

    expect(fake.state.text).toContain("> [!TIP]");
    expect(fake.placements[0]?.startInsert).toBe(true);
  });

  it("wraps whole selected lines in an admonition", async () => {
    const fake = createFakeOrgHost("one\ntwo\n\nthree\n");
    fake.state.selection = {
      end: { character: 0, line: 2 },
      start: { character: 0, line: 0 },
    };
    fake.answers.push("NOTE");

    await createOrgMode({ host: fake.host }).insertAdmonition({ modal: true });

    expect(fake.state.text).toBe("> [!NOTE]\n> one\n> two\n\nthree\n");
    expect(fake.placements[0]?.startInsert).toBe(false);
  });

  it("writes nothing when the admonition picker is dismissed", async () => {
    const fake = createFakeOrgHost("prose\n");

    await expect(
      createOrgMode({ host: fake.host }).insertAdmonition(),
    ).resolves.toBe(false);
  });

  it("inserts a footnote and keeps the cursor after the reference", async () => {
    const fake = createFakeOrgHost("Some prose here.\n", {
      character: 10,
      line: 0,
    });
    fake.answers.push("A note.");

    await createOrgMode({ host: fake.host }).insertFootnote();

    expect(fake.state.text).toMatch(/^Some prose\[\^[0-9a-f]{7}\] here\./u);
    expect(fake.state.text).toContain("A note.");
    expect(fake.state.cursor.line).toBe(0);
  });

  it("ignores a blank footnote", async () => {
    const fake = createFakeOrgHost("prose\n");
    fake.answers.push("  ");

    await expect(
      createOrgMode({ host: fake.host }).insertFootnote(),
    ).resolves.toBe(false);
  });

  it("writes a new link inline when references are off", async () => {
    const fake = createFakeOrgHost("see \n", { character: 4, line: 0 });
    fake.state.settings = { ...fake.state.settings, linkReference: false };
    fake.answers.push("https://example.com", "example");

    await createOrgMode({ host: fake.host }).insertLink();

    expect(fake.state.text).toBe("see [example](https://example.com)\n");
  });

  it("wraps the selection in a link, asking only for the URL", async () => {
    const fake = createFakeOrgHost("see this\n");
    fake.state.settings = { ...fake.state.settings, linkReference: false };
    fake.state.selection = {
      end: { character: 8, line: 0 },
      start: { character: 4, line: 0 },
    };
    fake.answers.push("https://x.test");

    await createOrgMode({ host: fake.host }).insertLink();

    expect(fake.state.text).toBe("see [this](https://x.test)\n");
  });

  it("offers the existing link's URL and text when editing it", async () => {
    const fake = createFakeOrgHost("[old](https://old.test)\n", {
      character: 2,
      line: 0,
    });
    const asked: string[] = [];
    const replies = ["https://old.test", "new"];
    fake.host.ask = (_prompt, value) => {
      asked.push(value);
      return Promise.resolve(replies.shift());
    };

    await createOrgMode({ host: fake.host }).insertLink();

    expect(asked).toStrictEqual(["https://old.test", "old"]);
    expect(fake.state.text).toBe("[new](https://old.test)\n");
  });

  it("turns an inline link into a reference", async () => {
    const fake = createFakeOrgHost("[x](https://x.test)\n", {
      character: 1,
      line: 0,
    });

    await createOrgMode({ host: fake.host }).linkToReference();

    expect(fake.state.text).toBe("[x]\n\n[x]: https://x.test\n");
  });
});

describe("createOrgMode regions", () => {
  it("opens the code block under the cursor and writes it back", async () => {
    const fake = createFakeOrgHost("# A\n\n```python\nx = 1\n```\n", {
      character: 0,
      line: 3,
    });

    await expect(createOrgMode({ host: fake.host }).editRegion()).resolves.toBe(
      true,
    );
    const [request] = fake.regions;

    expect(request?.text).toBe("x = 1");
    expect(request?.path).toBe("/notes/todo.code-2.py");
    await expect(request?.save("x = 2\ny = 3")).resolves.toBe(true);
    expect(fake.state.text).toBe("# A\n\n```python\nx = 2\ny = 3\n```\n");
  });

  it("says when there is no region of the kind asked for", async () => {
    const fake = createFakeOrgHost("prose\n");

    await expect(
      createOrgMode({ host: fake.host }).editRegion("code"),
    ).resolves.toBe(false);
    expect(fake.warnings).toHaveLength(1);
  });
});

describe("createOrgMode code blocks", () => {
  it("runs the block and writes its output below it", async () => {
    const fake = createFakeOrgHost("```python\nprint(1)\n```\n", {
      character: 0,
      line: 1,
    });

    await createOrgMode({
      host: fake.host,
      run: printing("1\n"),
    }).executeCodeBlock();

    expect(fake.state.text).toBe(
      "```python id=python-1\nprint(1)\n```\n\n```text output-of=python-1\n1\n```\n",
    );
  });

  it("refuses a block with no interpreter", async () => {
    const fake = createFakeOrgHost("```\nplain\n```\n", {
      character: 0,
      line: 1,
    });

    await createOrgMode({
      host: fake.host,
      run: printing(""),
    }).executeCodeBlock();

    expect(fake.warnings[0]).toContain("no language");
  });

  it("dwim runs a block, lines up a table, or flips a marker", async () => {
    const fake = createFakeOrgHost(`TODO x\n\n${TABLE}`);
    const org = createOrgMode({ host: fake.host, run: printing("") });

    await org.dwimAtPoint();

    expect(fake.state.text.startsWith("DONE x")).toBe(true);

    fake.state.cursor = { character: 0, line: 2 };
    await org.dwimAtPoint();

    expect(fake.state.text).toContain("| a   | bb  |");
  });
});
