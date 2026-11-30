// The toggle use case. It remembers the tab it opened and reaches the editor
// only through the TabHost port, so it never imports `vscode`.

import { nextToggleStep } from "../core/toggle-step.js";

/**
 * What the toggle needs from the editor. An adapter implements it. A tab is
 * identified by a string id of the host's choosing, such as the URI of its
 * document.
 */
export interface TabHost {
  /**
   * Close a tab.
   *
   * @returns False when the tab stays open, for example because the user
   * cancelled a save prompt.
   */
  closeTab: (id: string) => PromiseLike<boolean>;
  /** Whether a tab is still open in any editor group. */
  isTabOpen: (id: string) => boolean;
  /** Open a new empty tab in a new editor group, and maximize that group. */
  openMaximizedTab: () => PromiseLike<string>;
}

export interface TabToggleOptions {
  host: TabHost;
}

/** What one call of toggle() did. */
export type ToggleResult = "close-cancelled" | "closed" | "opened";

/** Opens a maximized tab, and closes it again on the next toggle. */
export interface TabToggle {
  /** The id of the open tab that the toggle tracks, if any. */
  openTab: () => string | undefined;
  /** Open a maximized tab (state 0) or close the tracked one (state 1). */
  toggle: () => Promise<ToggleResult>;
}

/**
 * Create a tab toggle bound to one tab host.
 *
 * @param options - The host that opens and closes tabs.
 * @returns The toggle.
 */
export const createTabToggle = (options: TabToggleOptions): TabToggle => {
  const { host } = options;
  const state: { tab: string | undefined } = { tab: undefined };
  const trackedOpenTab = (): string | undefined =>
    state.tab !== undefined && host.isTabOpen(state.tab)
      ? state.tab
      : undefined;

  return {
    openTab: trackedOpenTab,
    toggle: async () => {
      const tab = trackedOpenTab();
      const step = nextToggleStep({ tabIsOpen: tab !== undefined });
      if (step === "close" && tab !== undefined) {
        const closed = await host.closeTab(tab);
        if (!closed) {
          return "close-cancelled";
        }
        state.tab = undefined;

        return "closed";
      }
      state.tab = await host.openMaximizedTab();

      return "opened";
    },
  };
};
