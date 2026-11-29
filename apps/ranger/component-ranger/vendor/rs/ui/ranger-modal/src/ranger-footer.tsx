import type { JSX } from "@solidjs/web";

import { For, Show } from "solid-js";

import type {
  RangerKeymap,
  VaultFolder,
  VaultNode,
} from "../../../ranger-modal/src";

import { buildHints } from "../../../ranger-modal/src";
import { Kbd, KbdGroup } from "../../kbd/src";
import { Separator } from "../../separator/src";

interface RangerFooterProps {
  /** Takes the place of the key hints. */
  hints: (() => JSX.Element) | undefined;
  /** The keymap the controller resolved. The key hints are read from it. */
  keymap: RangerKeymap;
  path: VaultFolder[];
  selectedNode: VaultNode | undefined;
}

const selectedPath = (
  path: readonly VaultFolder[],
  selectedNode: VaultNode | undefined,
): string =>
  [...path.map((segment) => segment.name), selectedNode?.name]
    .filter((name) => name !== undefined)
    .join("/");

const RangerKeyHints = (
  props: Pick<RangerFooterProps, "keymap">,
): JSX.Element => (
  <For each={buildHints(props.keymap)}>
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

/** The selection and its path, then the keys that drive the modal. */
const RangerFooter = (props: RangerFooterProps): JSX.Element => (
  <div
    class="flex h-9 shrink-0 items-center gap-3 overflow-hidden border-t px-3 text-xs text-muted-foreground"
    data-part="footer"
  >
    <span
      class="max-w-40 shrink-0 truncate font-medium text-foreground"
      data-part="footer-name"
    >
      {props.selectedNode?.name ?? "-"}
    </span>
    <Separator class="h-3" orientation="vertical" />
    <span class="min-w-12 flex-1 truncate font-mono" data-part="footer-path">
      {selectedPath(props.path, props.selectedNode)}
    </span>
    <Show
      fallback={<RangerKeyHints keymap={props.keymap} />}
      when={props.hints}
    >
      {(slot) => (
        <span class="flex shrink-0 items-center gap-1" data-part="hint">
          {slot()()}
        </span>
      )}
    </Show>
  </div>
);

export { RangerFooter };
