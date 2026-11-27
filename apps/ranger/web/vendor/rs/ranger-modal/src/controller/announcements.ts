import { createEffect } from "solid-js";

import type { ControllerParts } from "./parts";

import { pluralItems } from "./constants";

/**
 * Live-region announcements (SPEC item 28). Centralized as effects on the
 * signals the actions already drive, so the action layer stays lean:
 * - active column load start/finish (polite) and load failure (assertive)
 * - mutation failures mirror the visible mutationError (assertive)
 * - a delete confirmation prompt (assertive)
 * @param parts The modules of the controller.
 */
function setupAnnouncements(
  parts: Pick<ControllerParts, "sig" | "der" | "announcer">,
): void {
  const { sig, der } = parts;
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
    () => sig.mutationError(),
    (message) => {
      if (message !== undefined) {
        announce(message, "assertive");
      }
    },
  );
  createEffect(
    /* The name to confirm, or null when no delete waits for confirmation. */
    () => {
      const id = sig.confirmDeleteId();
      if (id === undefined) {
        return null;
      }
      const node = der.activeColumn().items.find((it) => it.id === id);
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
