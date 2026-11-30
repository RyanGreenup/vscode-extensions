import { onSettled } from "solid-js";

import type { RangerController } from "./controller-type";
import type { ControllerParts } from "./parts";

import { handleKeyboardAction, runExtraBindings } from "./keyboard-actions";
import { handleKeyboardEscape } from "./keyboard-escape";

/**
 * Listens for keydown on the window while the owner is mounted and routes
 * each key to Escape handling, the builtin actions, then the extension
 * bindings.
 *
 * Keys are ignored while the modal is closed (`options.open`) and while a
 * host overlay owns the keyboard (`options.suppressKeys`).
 * @param ctx The modules the builtin key handlers work on.
 * @param controller The controller, handed to the extension bindings.
 */
export function setupKeyboard(
  ctx: ControllerParts,
  controller: RangerController,
): void {
  const { options } = ctx;
  const onKey = (ev: KeyboardEvent): void => {
    if (!options.open()) {
      return;
    }
    /* A host-owned overlay (e.g. a sibling palette) has full claim on the
     * keyboard; this is a complete no-op, including Escape. */
    if (options.suppressKeys?.() === true) {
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
    runExtraBindings(ctx, controller, ev, isTyping);
  };
  onSettled(() => {
    globalThis.addEventListener("keydown", onKey);
    return (): void => {
      globalThis.removeEventListener("keydown", onKey);
    };
  });
}
