// Copy and paste for the ranger browser. The controller has cut (`x`) and
// paste (`p`) built in, and pastes a cut with the data source's `move`. It
// has no copy, so this module adds one: `y` remembers the marked items (or
// the focused one), and `p` pastes whichever of the two came last, a cut by
// moving or a copy by asking the extension to copy.
//
// `y` clears the cut, so while something is cut, the cut is the newer of the
// two. A paste of a cut also forgets the copied items.

import type {
  ExtraBinding,
  RangerController,
  RangerHint,
  RangerKeymap,
  VaultNode,
} from "@ryangreenup/component-ranger";

import { buildHints, DEFAULT_KEYMAP } from "@ryangreenup/component-ranger";

import { runTask } from "./run-task";

/** Copies items into a folder. Rejects with a message the user can read. */
type CopyItems = (
  ids: readonly string[],
  targetId: string | null,
) => Promise<void>;

/** What the browser needs to copy and paste. */
interface Clipboard {
  /** The `y` and `p` bindings. */
  readonly bindings: ExtraBinding[];
  /** Turns off the built-in paste key, which `p` replaces. */
  readonly keymap: RangerKeymap;
  /** The key hints for the footer, with copy and paste in them. */
  readonly hints: readonly RangerHint[];
}

const COPY_KEY = "y";
const CUT_KEY = DEFAULT_KEYMAP.cut;
const PASTE_KEY = DEFAULT_KEYMAP.paste;

const plural = (count: number): string =>
  count === 1 ? "1 item" : `${String(count)} items`;

// The marked items, or the focused one when nothing is marked.
const selection = (
  controller: RangerController,
  focused: VaultNode | undefined,
): string[] => {
  const marked = controller.markedIds();
  if (marked.length > 0) {
    return marked;
  }
  return focused === undefined ? [] : [focused.id];
};

// Key handlers are synchronous: run a paste and report a failure.
const runPaste = (
  controller: RangerController,
  paste: () => Promise<void>,
): void => {
  runTask(paste, (message) => {
    controller.announce(`Paste failed: ${message}`, "assertive");
  });
};

// The built-in hints without cut and paste, which `y`, `x` and `p` replace.
const keyHints = (): RangerHint[] => [
  ...buildHints(DEFAULT_KEYMAP).filter((hint) => hint.label !== "cut/paste"),
  { keys: [COPY_KEY, CUT_KEY, PASTE_KEY], label: "copy/cut/paste" },
];

/**
 * Make the copy and paste keys.
 *
 * @param copy - Copies items into a folder, through the extension.
 * @returns The bindings, keymap and hints to give the browser.
 */
const createClipboard = (copy: CopyItems): Clipboard => {
  let copied: readonly string[] = [];

  const yank: ExtraBinding = {
    key: COPY_KEY,
    run: ({ controller, focused }) => {
      const ids = selection(controller, focused);
      if (ids.length === 0) {
        return false;
      }
      controller.clearCut();
      controller.clearMarks();
      copied = ids;
      controller.announce(`${plural(ids.length)} copied`);
      return true;
    },
  };

  const paste: ExtraBinding = {
    key: PASTE_KEY,
    run: ({ activeFolderId, controller }) => {
      if (controller.cutIds().length > 0) {
        copied = [];
        // The controller reports the move, and any error, itself.
        runPaste(controller, controller.paste);
        return true;
      }
      if (copied.length === 0) {
        return false;
      }
      const ids = copied;
      runPaste(controller, async () => {
        await copy(ids, activeFolderId);
        await controller.invalidate(activeFolderId);
        controller.announce(`Copied ${plural(ids.length)}`);
      });
      return true;
    },
  };

  return {
    bindings: [yank, paste],
    hints: keyHints(),
    // oxlint-disable-next-line unicorn/no-null -- RangerKeymap turns an action off with null
    keymap: { paste: null },
  };
};

export { type Clipboard, type CopyItems, createClipboard };
