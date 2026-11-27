import type { Accessor } from "solid-js";

import { onSettled } from "solid-js";

import type { KeyboardContext } from "./types";

import { handleKeyboardAction, runExtraBindings } from "./keyboard-actions";
import { handleKeyboardEscape } from "./keyboard-escape";

/**
 * Listens for keydown on the window while the owner is mounted and routes
 * each key to Escape handling, the builtin actions, then the extension
 * bindings.
 * @param open Whether the modal is open. Keys are ignored while it is closed.
 * @param suppressKeys Whether a host overlay owns the keyboard.
 * @param ctx The state and actions the key handlers work on.
 */
export function setupKeyboard(
  open: Accessor<boolean>,
  suppressKeys: Accessor<boolean>,
  ctx: KeyboardContext,
): void {
  const onKey = (ev: KeyboardEvent): void => {
    if (!open()) {
      return;
    }
    /* A host-owned overlay (e.g. a sibling palette) has full claim on the
     * keyboard; this is a complete no-op, including Escape. */
    if (suppressKeys()) {
      return;
    }
    /* No binding fires mid IME composition (SPEC item 23). */
    if (ev.isComposing) {
      return;
    }
    if (ev.key === "Escape") {
      handleKeyboardEscape(ctx, ev);
      return;
    }
    /* While an input owns the keyboard, printable keys type normally,
     * so built-ins are suppressed; only Escape (above) and extension
     * bindings gated 'always' keep their global meaning (SPEC item
     * 24). */
    const isTyping = ctx.der.typing();
    if (!isTyping && handleKeyboardAction(ctx, ev)) {
      return;
    }
    runExtraBindings(ctx, ev, isTyping);
  };
  onSettled(() => {
    globalThis.addEventListener("keydown", onKey);
    return (): void => {
      globalThis.removeEventListener("keydown", onKey);
    };
  });
}
