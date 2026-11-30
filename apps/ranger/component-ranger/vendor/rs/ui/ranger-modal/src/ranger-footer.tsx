import type { JSX } from "@solidjs/web";

import { For, Show } from "solid-js";

import type { VaultFolder, VaultNode } from "../../../ranger-modal/src";

import { buildHints, useRanger } from "../../../ranger-modal/src";
import { Kbd, KbdGroup } from "../../kbd/src";
import { Separator } from "../../separator/src";
import { useRangerView } from "./ranger-view";

const selectedPath = (
  path: readonly VaultFolder[],
  selectedNode: VaultNode | undefined,
): string =>
  [...path.map((segment) => segment.name), selectedNode?.name]
    .filter((name) => name !== undefined)
    .join("/");

/** The key hints, read from the keymap the controller resolved. */
const RangerKeyHints = (): JSX.Element => {
  const ranger = useRanger();
  return (
    <For each={buildHints(ranger.keymap)}>
      {(hint) => (
        <span class="flex shrink-0 items-center gap-1" data-part="hint">
          <KbdGroup>
            <For each={hint.keys}>
              {(key) => <Kbd data-part="kbd">{key}</Kbd>}
            </For>
          </KbdGroup>
          <span>{hint.label}</span>
        </span>
      )}
    </For>
  );
};

/** The selection and its path, then the keys that drive the modal. */
const RangerFooter = (): JSX.Element => {
  const ranger = useRanger();
  const view = useRangerView();
  return (
    <div
      class="flex h-9 shrink-0 items-center gap-3 overflow-hidden border-t px-3 text-xs text-muted-foreground"
      data-part="footer"
    >
      <span
        class="max-w-40 shrink-0 truncate font-medium text-foreground"
        data-part="footer-name"
      >
        {ranger.selectedNode()?.name ?? "-"}
      </span>
      <Separator class="h-3" orientation="vertical" />
      <span class="min-w-12 flex-1 truncate font-mono" data-part="footer-path">
        {selectedPath(view.crumbPath, ranger.selectedNode())}
      </span>
      <Show fallback={<RangerKeyHints />} when={view.footerHints}>
        {(slot) => (
          <span class="flex shrink-0 items-center gap-1" data-part="hint">
            {slot()()}
          </span>
        )}
      </Show>
    </div>
  );
};

export { RangerFooter };
