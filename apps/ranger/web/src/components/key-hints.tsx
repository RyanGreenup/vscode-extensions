import type { RangerHint } from "@ryangreenup/component-ranger";
import type { JSX } from "@solidjs/web";

import { Kbd, KbdGroup } from "@ryangreenup/component-ranger";
import { For } from "solid-js";

/** The hints to show, in order. */
interface KeyHintsProps {
  readonly hints: readonly RangerHint[];
}

/**
 * The key hints of the browser's footer, drawn the way the built-in ones are.
 *
 * @param props - The hints.
 * @returns One key group and label per hint.
 */
const KeyHints = (props: KeyHintsProps): JSX.Element => (
  <For each={props.hints}>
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

export { KeyHints };
