/** The part of a keyboard event the key owners read. */
interface OwnedKeyEvent {
  readonly key: string;
  stopPropagation: () => void;
  readonly target: EventTarget | null;
}

const TAB_KEYS = new Set(["ArrowLeft", "ArrowRight", "End", "Home"]);

/**
 * Keeps Enter and Space on a focused button away from the controller.
 *
 * The controller listens for keys on the window and reads Enter as "open the
 * selection". A button that has focus already acts on Enter and Space, so
 * without this one press would do two things.
 * @param event The keydown event, on its way up from the button.
 */
const ownButtonKeys = (event: OwnedKeyEvent): void => {
  const isActivation = event.key === "Enter" || event.key === " ";
  if (isActivation && event.target instanceof HTMLButtonElement) {
    event.stopPropagation();
  }
};

/**
 * Keeps the keys that move between tabs away from the controller while a tab
 * has focus. The tab list acts on them, and the controller would move the
 * selection as well.
 * @param event The keydown event, on its way up from the tab.
 */
const ownTabKeys = (event: OwnedKeyEvent): void => {
  if (
    TAB_KEYS.has(event.key) &&
    event.target instanceof HTMLElement &&
    event.target.role === "tab"
  ) {
    event.stopPropagation();
  }
};

export { ownButtonKeys, ownTabKeys };
