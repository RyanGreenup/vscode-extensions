import type {
  RangerController,
  RangerKeyContext,
} from "@ryangreenup/component-ranger";

import { createRoot, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";

import {
  createColumns,
  DEFAULT_COLUMNS,
  MAX_COLUMNS,
  MIN_COLUMNS,
} from "./columns";

vi.setConfig({ testTimeout: 5000 });

const context = (): RangerKeyContext => {
  // A stand-in with only announce, the one member the keys use.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const controller = {
    announce: vi.fn<RangerController["announce"]>(),
  } as unknown as RangerController;
  // oxlint-disable-next-line unicorn/no-null -- the top folder is null
  return { activeFolderId: null, controller, focused: undefined };
};

const press = (
  columns: ReturnType<typeof createColumns>,
  key: string,
  times = 1,
): void => {
  const binding = columns.bindings.find((candidate) => candidate.key === key);
  for (let count = 0; count < times; count += 1) {
    binding?.run(context());
  }
};

// Keys fire from DOM events, outside any reactive owner; so do these.
const make = (): {
  columns: ReturnType<typeof createColumns>;
  dispose: () => void;
} => createRoot((dispose) => ({ columns: createColumns(), dispose }));

describe("createColumns", () => {
  it("starts at three columns and steps with + = and -", () => {
    const { columns, dispose } = make();
    const start = columns.count();

    press(columns, "+");
    press(columns, "=");
    press(columns, "-");
    flush();

    expect([start, columns.count()]).toStrictEqual([
      DEFAULT_COLUMNS,
      DEFAULT_COLUMNS + 1,
    ]);
    dispose();
  });

  it("stays between one and eight columns", () => {
    const { columns, dispose } = make();

    press(columns, "-", 10);
    flush();
    const fewest = columns.count();
    press(columns, "+", 20);
    flush();

    expect([fewest, columns.count()]).toStrictEqual([MIN_COLUMNS, MAX_COLUMNS]);
    dispose();
  });
});
