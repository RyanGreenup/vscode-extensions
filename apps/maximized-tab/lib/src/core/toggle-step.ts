// Pure decision logic for the toggle. No state and no editor API.

/** What the toggle does next. */
export type ToggleStep = "close" | "open";

export interface ToggleStepInput {
  /** Whether the tab that the toggle opened is still open. */
  tabIsOpen: boolean;
}

/**
 * Decide what the toggle does next. When the tab it opened is still open, the
 * toggle closes it (state 1). Otherwise it opens a new one (state 0). A tab
 * that the user closed by hand therefore counts as closed.
 *
 * @param input - Whether the tracked tab is still open.
 * @returns The next step.
 */
export const nextToggleStep = (input: ToggleStepInput): ToggleStep =>
  input.tabIsOpen ? "close" : "open";
