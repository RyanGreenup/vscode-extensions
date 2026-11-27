import { describe, expect, it, vi } from "vitest";

import { createAnimator, systemClock } from "../../src/index.js";
import { createFakeClock } from "./fakes.js";

vi.setConfig({ testTimeout: 5000 });

describe("createAnimator", () => {
  it("emits rising progress and ends on exactly 1", async () => {
    const animator = createAnimator({ clock: createFakeClock(), frameMs: 25 });
    const seen: number[] = [];

    const finished = await animator.run({
      durationMs: 100,
      frame: (progress) => {
        seen.push(progress);
      },
    });

    expect(finished).toBe(true);
    expect(seen).toStrictEqual([0, 0.25, 0.5, 0.75, 1]);
  });

  it("applies only the final frame when the duration is zero", async () => {
    const seen: number[] = [];

    await createAnimator({ clock: createFakeClock() }).run({
      durationMs: 0,
      frame: (progress) => {
        seen.push(progress);
      },
    });

    expect(seen).toStrictEqual([1]);
  });

  it("cancels the previous run when a new one starts", async () => {
    const animator = createAnimator({ clock: createFakeClock(), frameMs: 25 });
    const frame = vi.fn<() => void>();

    const results = await Promise.all([
      animator.run({ durationMs: 100, frame }),
      animator.run({ durationMs: 100, frame }),
    ]);

    expect(results).toStrictEqual([false, true]);
  });

  it("stops when cancelled", async () => {
    const animator = createAnimator({ clock: createFakeClock(), frameMs: 25 });

    const finished = await animator.run({
      durationMs: 100,
      frame: () => {
        animator.cancel();
      },
    });

    expect(finished).toBe(false);
  });

  it("stops when the request asks to abort", async () => {
    const frame = vi.fn<() => void>();

    const finished = await createAnimator({ clock: createFakeClock() }).run({
      durationMs: 100,
      frame,
      shouldAbort: () => true,
    });

    expect(finished).toBe(false);
    expect(frame).toHaveBeenCalledOnce();
  });

  it("runs on the system clock by default", async () => {
    const before = systemClock.now();
    const frame = vi.fn<() => void>();

    const finished = await createAnimator({ frameMs: 1 }).run({
      durationMs: 5,
      frame,
    });

    expect(finished).toBe(true);
    expect(frame).toHaveBeenLastCalledWith(1);
    expect(systemClock.now()).toBeGreaterThanOrEqual(before);
  });
});
