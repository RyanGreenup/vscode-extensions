import type { Clock, EditorHost, EditorLayout } from "../../src/index.js";

import { leafRatio } from "../../src/index.js";

export interface FakeHostState {
  /** The share of the first group after each setLayout call. */
  applied: number[];
  groups: number;
  layout: EditorLayout;
}

export interface FakeHost {
  host: EditorHost;
  state: FakeHostState;
}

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

/**
 * Create an in-memory editor with two equal groups, the first one focused.
 *
 * @param durationMs - How long the host says a resize should take.
 * @returns The host, and the state behind it for assertions.
 */
export const createFakeHost = (durationMs: number): FakeHost => {
  const state: FakeHostState = {
    applied: [],
    groups: 2,
    layout: { groups: [{ size: 500 }, { size: 500 }], orientation: 0 },
  };

  return {
    host: {
      activeGroupIndex: () => 0,
      animationDurationMs: () => durationMs,
      getLayout: async () => {
        await Promise.resolve();

        return state.layout;
      },
      groupCount: () => state.groups,
      setLayout: async (layout) => {
        await Promise.resolve();
        state.layout = layout;
        state.applied.push(leafRatio({ layout, leafIndex: 0 }) ?? Number.NaN);
      },
    },
    state,
  };
};
