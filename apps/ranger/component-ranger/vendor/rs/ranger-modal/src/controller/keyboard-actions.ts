import type { RangerController } from "./controller-type";
import type { BuiltinAction } from "./keymap";
import type { ControllerParts } from "./parts";
import type { ExtraBinding } from "./types";

import { clearPendingG, handleChordJump } from "./keyboard-chord";
import { ACTIONS } from "./keyboard-registry";
import { ALIAS_ACTIONS } from "./keymap";

const KEY_SCROLL_HALF_DOWN = "d";
const KEY_SCROLL_HALF_UP = "u";
const PREVIEW_SCROLL_FRACTION = 0.5;

function getPreviewScrollDirection(ev: KeyboardEvent): number | undefined {
  if (
    ev.ctrlKey &&
    (ev.key === KEY_SCROLL_HALF_DOWN || ev.key === KEY_SCROLL_HALF_UP)
  ) {
    return ev.key === KEY_SCROLL_HALF_DOWN ? 1 : -1;
  }
  if (ev.key === "PageDown") {
    return 1;
  }
  if (ev.key === "PageUp") {
    return -1;
  }
  return undefined;
}

/* Half-page preview scroll (SPEC item 11): Ctrl+d / Ctrl+u plus
 * PageDown / PageUp; plain `d` stays delete (item 19). */
function handlePreviewScroll(ctx: ControllerParts, ev: KeyboardEvent): boolean {
  const direction = getPreviewScrollDirection(ev);
  if (direction === undefined) {
    return false;
  }
  const el = ctx.core.elements.preview;
  if (el !== undefined) {
    el.scrollTop += direction * PREVIEW_SCROLL_FRACTION * el.clientHeight;
  }
  ev.preventDefault();
  return true;
}

/**
 * Gives the key a keydown event is looked up by. Shift-composed keys
 * resolve to their uppercase form BEFORE the keymap lookup, so shifted
 * defaults (N, G, X) and shifted overrides (`Q`) are targetable as plain
 * strings (SPEC item 24).
 * @param ev The keydown event.
 * @returns The lookup key.
 */
function getActionForKey(ev: KeyboardEvent): string {
  if (ev.shiftKey && ev.key.length === 1) {
    return ev.key.toUpperCase();
  }
  return ev.key;
}

/* Ctrl+w closes the tab as an alias for closeTab (SPEC item 21); the
 * preventDefault is guarded by a successful close, and embedders may not
 * allow canceling a browser tab-close at all (see README). Returns
 * true/false when it owns the event, undefined when it does not apply. */
function handleCloseTabAlias(
  ctx: ControllerParts,
  ev: KeyboardEvent,
): boolean | undefined {
  if (!ev.ctrlKey || ev.key !== "w" || !ctx.tabsEnabled) {
    return undefined;
  }
  if (ctx.tabs.closeTab()) {
    ev.preventDefault();
    return true;
  }
  return false;
}

/* Enter's confirm meaning is fixed on the physical key (SPEC items 18,
 * 19): while a delete or bulk confirmation is pending it commits,
 * regardless of what `open` is mapped to. */
function handleEnterConfirm(ctx: ControllerParts, ev: KeyboardEvent): boolean {
  if (ev.key !== "Enter") {
    return false;
  }
  const { kind } = ctx.core.state.mode;
  if (kind === "confirmDelete") {
    ctx.util.confirmDelete();
    ev.preventDefault();
    return true;
  }
  if (kind === "bulkConfirm") {
    ctx.util.confirmBulkDelete();
    ev.preventDefault();
    return true;
  }
  return false;
}

/* Runs the registry entry of an action. Returns false when feature
 * detection makes the action inert, so the event falls through. */
function runRegistryEntry(
  ctx: ControllerParts,
  ev: KeyboardEvent,
  actionName: BuiltinAction,
): boolean {
  const entry = ACTIONS[actionName];
  if (entry.can !== undefined && !entry.can(ctx.can)) {
    return false;
  }
  entry.execute(ctx, ev);
  if (entry.preventDefault === true) {
    ev.preventDefault();
  }
  return true;
}

/**
 * Dispatch a non-Escape key through the resolved keymap. Order: preview
 * scroll -> Ctrl+w -> Enter confirm commit -> gg chord -> registry entry.
 * @param ctx The modules of the controller.
 * @param ev The keydown event.
 * @returns True when a builtin consumed the event, so extension bindings
 *   (item 24) only see unclaimed keys.
 */
function handleKeyboardAction(
  ctx: ControllerParts,
  ev: KeyboardEvent,
): boolean {
  if (handlePreviewScroll(ctx, ev)) {
    return true;
  }
  const closed = handleCloseTabAlias(ctx, ev);
  if (closed !== undefined) {
    return closed;
  }
  const actionName =
    ctx.keymap.keyToAction.get(getActionForKey(ev)) ?? ALIAS_ACTIONS[ev.key];
  /* Any key other than a second chord prefix cancels a pending prefix;
   * the interrupting key still performs its own action. */
  const hadPendingG = ctx.core.chord.pending;
  if (actionName !== "jumpFirst") {
    clearPendingG(ctx);
  }
  if (handleEnterConfirm(ctx, ev)) {
    return true;
  }
  if (actionName === undefined) {
    return false;
  }
  if (actionName === "jumpFirst") {
    handleChordJump(ctx, ev, hadPendingG);
    return true;
  }
  return runRegistryEntry(ctx, ev, actionName);
}

/* A binding gated 'notTyping' (default) is inert while an input owns the
 * keyboard; one gated 'always' fires regardless. */
const bindingApplies = (
  binding: ExtraBinding,
  key: string,
  isTyping: boolean,
): boolean => {
  if (binding.key !== key) {
    return false;
  }
  return !(isTyping && (binding.when ?? "notTyping") === "notTyping");
};

/**
 * Extension bindings (SPEC item 24): run after built-ins, in
 * registration order, on keys no built-in claimed. A binding gated
 * 'notTyping' (default) is inert while an input owns the keyboard; one
 * gated 'always' fires regardless. `run` returning true consumes the
 * event.
 * @param ctx The modules of the controller.
 * @param controller The controller, handed to the binding to act on.
 * @param ev The keydown event.
 * @param isTyping Whether a text input owns the keyboard.
 * @returns True when a binding consumed the event.
 */
function runExtraBindings(
  ctx: ControllerParts,
  controller: RangerController,
  ev: KeyboardEvent,
  isTyping: boolean,
): boolean {
  const key = getActionForKey(ev);
  for (const binding of ctx.options.extraBindings ?? []) {
    if (bindingApplies(binding, key, isTyping)) {
      const consumed = binding.run({
        focused: ctx.der.selectedNode(),
        activeFolderId: ctx.der.currentFolderId(),
        controller,
      });
      if (consumed === true) {
        ev.preventDefault();
        return true;
      }
    }
  }
  return false;
}

export { getActionForKey, handleKeyboardAction, runExtraBindings };
