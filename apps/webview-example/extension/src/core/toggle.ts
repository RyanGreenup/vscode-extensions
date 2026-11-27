/** What the toggle command can see of the view. */
export interface ViewPresence {
  /** The view is on screen. */
  readonly visible: boolean;
  /** The page inside the view has keyboard focus. */
  readonly focused: boolean;
}

/** What the toggle command should do next. */
export type ToggleAction = "hide" | "reveal";

/**
 * Decide what the toggle command does. A view that is on screen but not
 * focused is focused rather than hidden, so one keypress always takes you to
 * the counter, and a second one puts it away.
 *
 * @param presence - Whether the view is visible and focused.
 * @returns "hide" when the view is visible and focused, else "reveal".
 */
export const toggleAction = (presence: ViewPresence): ToggleAction =>
  presence.visible && presence.focused ? "hide" : "reveal";
