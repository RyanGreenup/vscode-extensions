import { describe, expect, it, vi } from "vitest";

import { formatMarkdown } from "../../../src/core/org/markdown-format.js";

vi.setConfig({ testTimeout: 5000 });

/** The formatted text, so a case reads as before and after. */
async function formatted(
  md_text: string,
  prose_wrap?: "preserve" | "always" | "never",
): Promise<string> {
  const result = await formatMarkdown(md_text, prose_wrap);
  return result._unsafeUnwrap();
}

describe("formatting markdown", () => {
  it("lays a table out", async () => {
    await expect(formatted("| a | b |\n|-|-|\n| 1 | 2 |\n")).resolves.toBe(
      "| a   | b   |\n| --- | --- |\n| 1   | 2   |\n",
    );
  });

  it("reflows a paragraph to the print width", async () => {
    const long = `${"word ".repeat(30).trim()}\n`;
    const wrapped = await formatted(long);
    expect(wrapped).not.toBe(long);
    expect(wrapped.split("\n").every((line) => line.length <= 80)).toBe(true);
  });

  it("leaves every break alone when asked to preserve", async () => {
    const long = `${"word ".repeat(30).trim()}\n`;
    await expect(formatted(long, "preserve")).resolves.toBe(long);
  });
});

// Prettier reads `[!NOTE]` as ordinary text, so without the printer in
// ./markdown-format.ts the break after the marker is free to collapse.
describe("callout markers", () => {
  it("keeps a marker on its own line", async () => {
    await expect(formatted("> [!NOTE]\n> Body.\n")).resolves.toBe(
      "> [!NOTE]\n> Body.\n",
    );
  });

  it("keeps a marker on its own line while the body reflows under it", async () => {
    const wrapped = await formatted(
      `> [!NOTE]\n> ${"word ".repeat(30).trim()}\n`,
    );
    expect(wrapped.startsWith("> [!NOTE]\n> word word")).toBe(true);
    expect(wrapped.split("\n").length).toBeGreaterThan(2);
  });

  it("accepts a lowercase type", async () => {
    await expect(formatted("> [!note]\n> Body.\n")).resolves.toBe(
      "> [!note]\n> Body.\n",
    );
  });

  it("accepts a type this server would write but GitHub does not know", async () => {
    await expect(formatted("> [!custom]\n> Body.\n")).resolves.toBe(
      "> [!custom]\n> Body.\n",
    );
  });

  it("accepts an Obsidian fold suffix", async () => {
    await expect(formatted("> [!warning]-\n> Body.\n")).resolves.toBe(
      "> [!warning]-\n> Body.\n",
    );
  });

  it("leaves a title on the marker line where the author put it", async () => {
    await expect(formatted("> [!TIP] With a title\n> Body.\n")).resolves.toBe(
      "> [!TIP] With a title\n> Body.\n",
    );
  });

  it("lays out a table inside a callout", async () => {
    await expect(
      formatted("> [!TIP]\n>\n> | a | b |\n> |-|-|\n> | 1 | 2 |\n"),
    ).resolves.toBe(
      "> [!TIP]\n>\n> | a   | b   |\n> | --- | --- |\n> | 1   | 2   |\n",
    );
  });

  // The pin is specific: anything that is not a marker reflows like the prose
  // it is, which is what stops the printer from freezing ordinary quotations.
  it("does not pin a break in an ordinary quotation", async () => {
    await expect(formatted("> Not a callout.\n> Second line.\n")).resolves.toBe(
      "> Not a callout. Second line.\n",
    );
  });

  it("does not pin a break after a bracketed word that is not a marker", async () => {
    await expect(formatted("> [!not a marker]\n> Body.\n")).resolves.toBe(
      "> [!not a marker] Body.\n",
    );
  });

  it("holds the marker line when wrapping is turned off entirely", async () => {
    const joined = await formatted(
      `> [!NOTE]\n> ${"word ".repeat(30).trim()}\n`,
      "never",
    );
    expect(joined.startsWith("> [!NOTE]\n> word")).toBe(true);
  });

  // A title is read to the end of the marker line, so letting the body reflow
  // up into it would change what the title says.
  it("does not let the body reflow up into a title", async () => {
    await expect(
      formatted("> [!TIP] Title\n> Body text here.\n"),
    ).resolves.toBe("> [!TIP] Title\n> Body text here.\n");
  });

  it("reflows the body under a title without touching the title", async () => {
    const wrapped = await formatted(
      `> [!TIP] Title\n> ${"word ".repeat(30).trim()}\n`,
    );
    expect(wrapped.startsWith("> [!TIP] Title\n> word word")).toBe(true);
  });

  it("is idempotent over a callout", async () => {
    const once = await formatted("> [!NOTE]\n> Body.\n> More.\n");
    await expect(formatted(once)).resolves.toBe(once);
  });
});
