// Key handlers and channel listeners are synchronous; these run async work
// from them and report a failure instead of leaving a floating promise.

/**
 * Read the message of anything thrown.
 *
 * @param error - What was thrown.
 * @returns Its message.
 */
const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Run a task without waiting for it.
 *
 * @param task - The work to do.
 * @param onError - Told the message of the error, if the task fails.
 */
const runTask = (
  task: () => Promise<unknown>,
  onError: (message: string) => void,
): void => {
  const run = async (): Promise<void> => {
    try {
      await task();
    } catch (error: unknown) {
      onError(errorMessage(error));
    }
  };
  // oxlint-disable-next-line promise/prefer-await-to-then
  run().catch(() => {
    // run() reports the task's errors; only onError itself can get here.
  });
};

export { errorMessage, runTask };
