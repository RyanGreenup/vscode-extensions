import type {
  RangerController,
  RangerKeyContext,
} from "@ryangreenup/component-ranger";

import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";

import type { CopyItems } from "./clipboard";

import { createClipboard } from "./clipboard";

vi.setConfig({ testTimeout: 5000 });

const FILE = {
  id: "0:a.md",
  kind: "note",
  name: "a.md",
  updated: "2026-11-27 18:00",
} as const;

interface Stub {
  readonly controller: RangerController;
  readonly cut: Set<string>;
  readonly marked: Set<string>;
}

// The parts of the controller that the clipboard uses.
const stubController = (): Stub => {
  const cut = new Set<string>();
  const marked = new Set<string>();
  const stub = {
    announce: vi.fn<RangerController["announce"]>(),
    clearCut: vi.fn<() => void>(() => {
      cut.clear();
    }),
    clearMarks: vi.fn<() => void>(() => {
      marked.clear();
    }),
    cutIds: () => [...cut],
    invalidate: vi.fn<() => Promise<void>>(async () => {
      await Promise.resolve();
    }),
    markedIds: () => [...marked],
    paste: vi.fn<() => Promise<void>>(async () => {
      await Promise.resolve();
    }),
  };
  // A stand-in with only the members above; the rest are never called.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return { controller: stub as unknown as RangerController, cut, marked };
};

const context = (
  controller: RangerController,
  activeFolderId: string | null,
): RangerKeyContext => ({ activeFolderId, controller, focused: FILE });

const settle = async (): Promise<void> => {
  await sleep(0);
};

const keys = (
  copy = vi.fn<CopyItems>(async () => {
    await Promise.resolve();
  }),
): {
  copy: typeof copy;
  yank: (ctx: RangerKeyContext) => unknown;
  paste: (ctx: RangerKeyContext) => unknown;
} => {
  const { bindings } = createClipboard(copy);
  const [yank, paste] = bindings;
  if (yank === undefined || paste === undefined) {
    throw new Error("createClipboard returned no bindings");
  }
  return { copy, paste: paste.run, yank: yank.run };
};

describe("createClipboard", () => {
  it("binds y and p, and turns off the built-in paste", () => {
    const clipboard = createClipboard(vi.fn<CopyItems>());

    expect(clipboard.bindings.map((binding) => binding.key)).toStrictEqual([
      "y",
      "p",
    ]);
    expect(clipboard.keymap.paste).toBeNull();
    expect(clipboard.hints.at(-1)).toStrictEqual({
      keys: ["y", "x", "p"],
      label: "copy/cut/paste",
    });
  });

  it("copies the focused item into the active folder", async () => {
    const { controller } = stubController();
    const { copy, paste, yank } = keys();

    expect(yank(context(controller, "0:"))).toBe(true);
    expect(paste(context(controller, "0:docs"))).toBe(true);
    await settle();

    expect(copy).toHaveBeenCalledWith([FILE.id], "0:docs");
    expect(controller.invalidate).toHaveBeenCalledWith("0:docs");
    expect(controller.announce).toHaveBeenLastCalledWith("Copied 1 item");
  });

  it("copies the marked items, and clears the marks and the cut", () => {
    const { controller, cut, marked } = stubController();
    marked.add("0:b.md").add("0:c.md");
    cut.add("0:d.md");
    const { yank } = keys();

    yank(context(controller, "0:"));

    expect(marked.size).toBe(0);
    expect(cut.size).toBe(0);
    expect(controller.announce).toHaveBeenCalledWith("2 items copied");
  });

  it("pastes a cut made after the copy by moving, and forgets the copy", async () => {
    const { controller, cut } = stubController();
    const { copy, paste, yank } = keys();
    yank(context(controller, "0:"));
    cut.add("0:b.md");

    paste(context(controller, "0:docs"));
    cut.clear();
    const again = paste(context(controller, "0:docs"));
    await settle();

    expect(controller.paste).toHaveBeenCalledOnce();
    expect(copy).not.toHaveBeenCalled();
    expect(again).toBe(false);
  });

  it("leaves p alone when nothing is copied or cut", () => {
    const { controller } = stubController();
    const { paste } = keys();

    expect(paste(context(controller, "0:"))).toBe(false);
  });

  it("reports a failed copy", async () => {
    const { controller } = stubController();
    const { paste, yank } = keys(
      vi.fn<CopyItems>(async () => {
        await Promise.reject(new Error("disk full"));
      }),
    );
    yank(context(controller, "0:"));

    paste(context(controller, "0:docs"));
    await settle();

    expect(controller.announce).toHaveBeenLastCalledWith(
      "Paste failed: disk full",
      "assertive",
    );
  });
});
