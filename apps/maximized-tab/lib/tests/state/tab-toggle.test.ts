import { describe, expect, it, vi } from "vitest";

import type { TabHost } from "../../src/index.js";

import { createTabToggle } from "../../src/index.js";

vi.setConfig({ testTimeout: 5000 });

interface FakeHost {
  host: TabHost;
  /** The tabs that are open, by id. */
  open: Set<string>;
  /** What the next closeTab() call answers, as if the user chose it. */
  state: { allowClose: boolean; opened: number };
}

const createFakeHost = (): FakeHost => {
  const open = new Set<string>();
  const state = { allowClose: true, opened: 0 };

  return {
    host: {
      closeTab: async (id) => {
        await Promise.resolve();
        if (state.allowClose) {
          open.delete(id);
        }

        return state.allowClose;
      },
      isTabOpen: (id) => open.has(id),
      openMaximizedTab: async () => {
        await Promise.resolve();
        state.opened += 1;
        const id = `untitled:${String(state.opened)}`;
        open.add(id);

        return id;
      },
    },
    open,
    state,
  };
};

describe("createTabToggle", () => {
  it("starts with no tab", () => {
    const { host } = createFakeHost();

    expect(createTabToggle({ host }).openTab()).toBeUndefined();
  });

  it("opens a maximized tab, then closes it on the next toggle", async () => {
    const fake = createFakeHost();
    const toggle = createTabToggle({ host: fake.host });

    await expect(toggle.toggle()).resolves.toBe("opened");
    expect(toggle.openTab()).toBe("untitled:1");

    await expect(toggle.toggle()).resolves.toBe("closed");
    expect(toggle.openTab()).toBeUndefined();
    expect(fake.open.size).toBe(0);
  });

  it("opens a new tab when the user closed the last one by hand", async () => {
    const fake = createFakeHost();
    const toggle = createTabToggle({ host: fake.host });
    await toggle.toggle();
    fake.open.clear();

    await expect(toggle.toggle()).resolves.toBe("opened");
    expect(toggle.openTab()).toBe("untitled:2");
  });

  it("keeps tracking the tab when the user cancels the close", async () => {
    const fake = createFakeHost();
    const toggle = createTabToggle({ host: fake.host });
    await toggle.toggle();
    fake.state.allowClose = false;

    await expect(toggle.toggle()).resolves.toBe("close-cancelled");
    expect(toggle.openTab()).toBe("untitled:1");
  });
});
