import { createEffect } from "solid-js";

import type { ControllerParts } from "./parts";

import { pluralItems } from "./constants";

/**
 * Live-region announcements (SPEC item 28). Centralized as effects on the
 * state the actions already drive, so the action layer stays lean:
 * - active column load start/finish (polite) and load failure (assertive)
 * - mutation failures mirror the visible `state.error` (assertive)
 * - a delete confirmation prompt (assertive)
 * @param parts The modules of the controller.
 */
function setupAnnouncements(
  parts: Pick<ControllerParts, "core" | "der" | "announcer">,
): void {
  const { state } = parts.core;
  const { der } = parts;
  const { announce } = parts.announcer;

  let wasLoading = false;
  createEffect(
    () => {
      const col = der.activeColumn();
      return {
        count: col.items.length,
        error: col.error,
        loading: col.loading,
      };
    },
    ({ count, error, loading }) => {
      if (loading && !wasLoading) {
        announce("Loading");
      } else if (!loading && wasLoading) {
        if (error === null) {
          announce(pluralItems(count));
        } else {
          announce(error, "assertive");
        }
      }
      wasLoading = loading;
    },
  );
  createEffect(
    () => state.error,
    (message) => {
      if (message !== undefined) {
        announce(message, "assertive");
      }
    },
  );
  createEffect(
    /* The name to confirm, or null when no delete waits for confirmation. */
    () => {
      const { mode } = state;
      if (mode.kind !== "confirmDelete") {
        return null;
      }
      const node = der.activeColumn().items.find((it) => it.id === mode.id);
      return node?.name ?? "item";
    },
    (name) => {
      if (name !== null) {
        announce(`Delete ${name}? Press Enter to confirm`, "assertive");
      }
    },
  );
}

export { setupAnnouncements };
