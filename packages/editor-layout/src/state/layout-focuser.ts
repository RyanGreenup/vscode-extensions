// The "grow one group, then put everything back" use case. It owns an Animator
// and talks to the editor only through the LayoutHost port, so it never
// imports an editor API.

import type { EditorLayout } from "../core/layout.js";
import type { Animator } from "./animator.js";

import { focusLeaf, lerpLayout } from "../core/layout.js";
import { easeInOutCubic } from "../core/math.js";
import { createAnimator } from "./animator.js";

const DEFAULT_SHARE = 1;

type Settled<T> =
  | { readonly error: unknown; readonly ok: false }
  | { readonly ok: true; readonly value: T };

// Run the body to the end, success or failure, without throwing.
const settle = async <T>(
  body: () => PromiseLike<T> | T,
): Promise<Settled<T>> => {
  try {
    return { ok: true, value: await body() };
  } catch (error: unknown) {
    return { error, ok: false };
  }
};

interface AnimateInput {
  from: EditorLayout;
  groupCount: number;
  to: EditorLayout;
}

/** What the focuser needs from the editor. An adapter implements it. */
export interface LayoutHost {
  /** Milliseconds a transition should take. 0 jumps straight to the end. */
  animationDurationMs: () => number;
  getLayout: () => PromiseLike<EditorLayout>;
  groupCount: () => number;
  setLayout: (layout: EditorLayout) => PromiseLike<void>;
}

export interface LayoutFocuserOptions {
  animator?: Animator;
  host: LayoutHost;
  /**
   * Share of each split, 0 to 1, that the focused group takes. The default,
   * 1, shrinks every other group to the smallest size VS Code allows.
   * See focusLeaf for why the share never quite reaches 1.
   */
  share?: number;
}

/** How a focus ended. */
export type FocusEnd = "restored" | "unrestorable";

/** Grows one editor group for a while, then restores the layout. */
export interface LayoutFocuser {
  /** Stop the transition that is running, if any. */
  cancel: () => void;
  /**
   * Note the layout, grow one editor group, run `body`, then animate back to
   * the noted layout. The restore runs however `body` ends, so a caller
   * cannot forget it. Hand in a body that settles when the user is done,
   * for example a promise that a "close" command resolves.
   *
   * The layout is not restored when editor groups were opened or closed in
   * the meantime: the noted layout would bring the old groups back.
   *
   * @param leafIndex - Position of the group to grow, counting leaves depth
   * first, which is the order of `window.tabGroups.all`.
   * @param body - Runs while the group is grown.
   * @returns What body returned, and whether the layout was restored.
   */
  whileFocused: <T>(
    leafIndex: number,
    body: () => PromiseLike<T> | T,
  ) => Promise<{ readonly end: FocusEnd; readonly value: T }>;
}

/**
 * Create a layout focuser bound to one editor host.
 *
 * @param options - The editor host, plus an optional share and animator.
 * @returns The focuser.
 */
export const createLayoutFocuser = (
  options: LayoutFocuserOptions,
): LayoutFocuser => {
  const { animator = createAnimator(), host, share = DEFAULT_SHARE } = options;

  const animate = async (input: AnimateInput): Promise<void> => {
    const { from, groupCount, to } = input;
    await animator.run({
      durationMs: host.animationDurationMs(),
      frame: (progress) =>
        host.setLayout(
          lerpLayout({ from, progress: easeInOutCubic(progress), to }),
        ),
      shouldAbort: () => host.groupCount() !== groupCount,
    });
  };

  return {
    cancel: () => {
      animator.cancel();
    },
    whileFocused: async (leafIndex, body) => {
      animator.cancel();
      const groupCount = host.groupCount();
      const saved = await host.getLayout();
      await animate({
        from: saved,
        groupCount,
        to: focusLeaf({ layout: saved, leafIndex, ratio: share }),
      });
      // Settle the body first, success or failure, so the restore below
      // always runs and its outcome can be reported.
      const outcome = await settle(body);
      const end: FocusEnd =
        host.groupCount() === groupCount ? "restored" : "unrestorable";
      if (end === "restored") {
        await animate({ from: await host.getLayout(), groupCount, to: saved });
      }
      if (!outcome.ok) {
        throw outcome.error;
      }
      return { end, value: outcome.value };
    },
  };
};
