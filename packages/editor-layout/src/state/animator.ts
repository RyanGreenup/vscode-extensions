// Stateful, but free of any editor API: time comes in through the Clock port,
// so tests can drive an animation with a fake clock.

import { setTimeout as sleep } from "node:timers/promises";

interface StepInput {
  began: number;
  request: AnimationRequest;
  ticket: number;
}

const DEFAULT_FRAME_MS = 16;

/** The source of time that an animator runs on. */
export interface Clock {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

export interface AnimationRequest {
  durationMs: number;
  /** Receives the linear progress, ending on exactly 1 for the last frame. */
  frame: (progress: number) => PromiseLike<void> | void;
  /** Checked after every frame. Return true to abandon the animation. */
  shouldAbort?: () => boolean;
}

/** Runs one animation at a time. */
export interface Animator {
  /** Stop the animation that is running, if any. */
  cancel: () => void;
  /**
   * Run one animation. Starting a new run cancels the previous one.
   *
   * @returns True when the final frame was applied, false when the run was
   * cancelled or aborted first.
   */
  run: (request: AnimationRequest) => Promise<boolean>;
}

export interface AnimatorOptions {
  clock?: Clock;
  frameMs?: number;
}

/** A clock backed by the real system time. */
export const systemClock: Clock = {
  now: () => Date.now(),
  sleep: async (ms) => {
    await sleep(ms);
  },
};

/**
 * Create an animator. It keeps one piece of state, the ticket of the newest
 * run, and only the run that holds that ticket may keep going.
 *
 * @param options - The clock to run on and the delay between frames.
 * @returns The animator.
 */
export const createAnimator = (options: AnimatorOptions = {}): Animator => {
  const { clock = systemClock, frameMs = DEFAULT_FRAME_MS } = options;
  const state = { ticket: 0 };

  const step = async (input: StepInput): Promise<boolean> => {
    const { began, request, ticket } = input;
    const progress =
      request.durationMs > 0 ? (clock.now() - began) / request.durationMs : 1;
    if (progress >= 1) {
      await request.frame(1);

      return true;
    }
    await request.frame(progress);
    await clock.sleep(frameMs);
    if (ticket !== state.ticket || request.shouldAbort?.() === true) {
      return false;
    }

    return step(input);
  };

  return {
    cancel: () => {
      state.ticket += 1;
    },
    run: (request) => {
      state.ticket += 1;

      return step({ began: clock.now(), request, ticket: state.ticket });
    },
  };
};
