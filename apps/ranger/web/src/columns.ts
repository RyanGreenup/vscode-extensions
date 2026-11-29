// How many columns the browser shows, changed with `+` and `-`, as in
// ranger. The controller reads the count through an accessor, so a change
// redraws the columns at once.

import type { ExtraBinding } from "@ryangreenup/component-ranger";
import type { Accessor } from "solid-js";

import { createSignal } from "solid-js";

/** Three columns to start with: the parent, the folder, and one more. */
const DEFAULT_COLUMNS = 3;
const MIN_COLUMNS = 1;
const MAX_COLUMNS = 8;

/** The column count, and the keys that change it. */
interface Columns {
  readonly bindings: ExtraBinding[];
  readonly count: Accessor<number>;
}

/**
 * Make the column count and its keys: `+` (or `=`) adds a column, `-` takes
 * one away.
 *
 * @param initial - The count to start with.
 * @returns The count and the bindings.
 */
const createColumns = (initial: number = DEFAULT_COLUMNS): Columns => {
  const [count, setCount] = createSignal(initial);
  // The count as last set. A signal read lags its write until the next
  // microtask, so two changes in one task would both start from the old
  // count; this does not.
  const state = { current: initial };
  const change =
    (delta: number): ExtraBinding["run"] =>
    ({ controller }) => {
      state.current = Math.max(
        MIN_COLUMNS,
        Math.min(state.current + delta, MAX_COLUMNS),
      );
      setCount(state.current);
      controller.announce(`${String(state.current)} columns`);
      return true;
    };
  return {
    bindings: [
      { key: "+", run: change(1) },
      { key: "=", run: change(1) },
      { key: "-", run: change(-1) },
    ],
    count,
  };
};

export {
  type Columns,
  createColumns,
  DEFAULT_COLUMNS,
  MAX_COLUMNS,
  MIN_COLUMNS,
};
