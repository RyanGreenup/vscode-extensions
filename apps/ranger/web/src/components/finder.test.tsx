import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@solidjs/testing-library";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { FileList } from "./finder-state";

import { Finder } from "./finder";

vi.setConfig({ testTimeout: 5000 });

const FILES: FileList = {
  files: [
    { id: "0:a.md", path: "a.md" },
    { id: "0:b.md", path: "b.md" },
    { id: "0:c.md", path: "c.md" },
  ],
  truncated: false,
};

const loadFiles = (): Promise<FileList> => Promise.resolve(FILES);

const ignore = (): void => {
  // Not under test.
};

const isSelected = (index: number): boolean =>
  screen.getAllByRole("option")[index]?.dataset["selected"] === "true";

// Wait until the row at the index is the one selected row. Solid applies
// changes in a flush after the event, not during it.
const expectSelected = async (index: number): Promise<void> => {
  await waitFor(() => {
    expect(isSelected(index)).toBe(true);
  });
  expect(
    screen
      .getAllByRole("option")
      .filter((row) => row.dataset["selected"] === "true"),
  ).toHaveLength(1);
};

const renderFinder = async (): Promise<HTMLElement> => {
  render(() => (
    <Finder
      folderName="project"
      load={loadFiles}
      onClose={ignore}
      onPick={ignore}
      open
    />
  ));
  await waitFor(() => {
    expect(screen.getAllByRole("option")).toHaveLength(FILES.files.length);
  });
  return screen.getByRole("combobox");
};

describe("finder", () => {
  // A VS Code webview forwards the keys that reach its window to the
  // workbench; this listener stands in for it.
  const forwarded = vi.fn<(event: KeyboardEvent) => void>();
  beforeAll(() => {
    globalThis.addEventListener("keydown", forwarded);
    return () => {
      globalThis.removeEventListener("keydown", forwarded);
    };
  });
  afterEach(() => {
    cleanup();
    forwarded.mockClear();
  });

  it("marks the selected row, the first one to start with", async () => {
    await renderFinder();

    await expectSelected(0);
    expect(isSelected(1)).toBe(false);
  });

  it.each([
    ["ArrowDown", false],
    ["j", true],
    ["n", true],
  ])("moves down with %s (ctrl: %s)", async (key, ctrlKey) => {
    const input = await renderFinder();

    fireEvent.keyDown(input, { ctrlKey, key });

    await expectSelected(1);
    expect(input.getAttribute("aria-activedescendant")).toBe(
      screen.getAllByRole("option")[1]?.id,
    );
  });

  it.each([
    ["ArrowUp", false],
    ["k", true],
    ["p", true],
  ])("moves up with %s (ctrl: %s)", async (key, ctrlKey) => {
    const input = await renderFinder();
    // One key per flush, as a user types them.
    fireEvent.keyDown(input, { key: "ArrowDown" });
    await expectSelected(1);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    await expectSelected(2);

    fireEvent.keyDown(input, { ctrlKey, key });

    await expectSelected(1);
    expect(isSelected(2)).toBe(false);
  });

  // Ark closes the dialog on Escape; jsdom does not run its focus and
  // layer setup, so the close itself is checked in a real browser.
  it("keeps Escape from the window, so the browser stays open", async () => {
    const input = await renderFinder();

    fireEvent.keyDown(input, { key: "Escape" });

    expect(forwarded).not.toHaveBeenCalled();
  });

  it("keeps the keys it handles from the window", async () => {
    const input = await renderFinder();

    fireEvent.keyDown(input, { ctrlKey: true, key: "p" });
    fireEvent.keyDown(input, { key: "a" });

    expect(forwarded.mock.calls.map(([event]) => event.key)).toStrictEqual([
      "a",
    ]);
  });
});
