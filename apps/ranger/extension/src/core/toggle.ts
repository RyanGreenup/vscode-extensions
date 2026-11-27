/** What the toggle command can see of the dialog. */
export interface DialogPresence {
  /** The dialog is open: its editor group is grown to fill the editor area. */
  readonly open: boolean;
  /** The dialog's panel is the active editor. */
  readonly focused: boolean;
}

/** What the toggle command should do next. */
export type ToggleAction = "dismiss" | "focus" | "open";

/**
 * Decide what the toggle command does. An open dialog that lost focus is
 * focused rather than dismissed, so one keypress always takes you to it, and
 * a second one puts it away.
 *
 * @param presence - Whether the dialog is open and focused.
 * @returns "open" when it is closed, "focus" when it is open elsewhere, and
 * "dismiss" when it is open and focused.
 */
export const toggleAction = (presence: DialogPresence): ToggleAction => {
  if (!presence.open) {
    return "open";
  }
  return presence.focused ? "dismiss" : "focus";
};
