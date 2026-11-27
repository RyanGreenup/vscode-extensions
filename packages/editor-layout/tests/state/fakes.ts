import type { Clock, EditorLayout, LayoutHost } from "../../src/index.js";

/**
 * Create a clock that only moves when somebody sleeps on it.
 *
 * @returns The fake clock.
 */
export const createFakeClock = (): Clock => {
  const state = { time: 0 };

  return {
    now: () => state.time,
    sleep: async (ms) => {
      state.time += ms;
      await Promise.resolve();
    },
  };
};

export interface FakeLayoutHost {
  readonly host: LayoutHost;
  /** Every layout passed to setLayout, in order. */
  readonly applied: EditorLayout[];
  readonly state: { groups: number; layout: EditorLayout };
}

/**
 * Create a layout host that keeps the layout in memory.
 *
 * @param layout - The starting layout. Its top-level groups are the groups.
 * @returns The host, what it was asked to apply, and its state.
 */
export const createFakeLayoutHost = (layout: EditorLayout): FakeLayoutHost => {
  const applied: EditorLayout[] = [];
  const state = { groups: layout.groups.length, layout };

  return {
    applied,
    host: {
      animationDurationMs: () => 100,
      getLayout: () => Promise.resolve(state.layout),
      groupCount: () => state.groups,
      setLayout: (next) => {
        applied.push(next);
        state.layout = next;
        return Promise.resolve();
      },
    },
    state,
  };
};
