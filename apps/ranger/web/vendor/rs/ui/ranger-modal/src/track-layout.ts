import type { Accessor } from "solid-js";

import { createMemo, createSignal, onCleanup } from "solid-js";

/** How many column shares the preview pane takes. */
const PREVIEW_WIDTH_RATIO = 1.6;

/**
 * The narrowest a column may be, in pixels. Lowered from 220 for the VS Code
 * extension, where the user picks the column count with `+` and `-` and the
 * columns shrink to fit it, as in ranger.
 */
const COLUMN_MIN_WIDTH = 120;

interface TrackLayout {
  /** Give this to the element that holds the columns, as its `ref`. */
  setTrack: (element: HTMLElement) => void;
  /** Whether a column and the preview pane fit side by side. */
  showPreview: Accessor<boolean>;
  /** How many columns of the stack fit beside the preview pane. */
  visibleColumnCount: Accessor<number>;
}

/**
 * Follows the width of the columns track, and works out how many columns and
 * whether the preview pane fit in it.
 * @param maxColumns The most columns to show, whatever the width.
 * @returns The ref for the track and what fits in it.
 */
const createTrackLayout = (maxColumns: Accessor<number>): TrackLayout => {
  const [trackWidth, setTrackWidth] = createSignal(0);
  const observer = new ResizeObserver((entries) => {
    setTrackWidth(entries.at(-1)?.target.clientWidth ?? 0);
  });
  onCleanup(() => {
    observer.disconnect();
  });
  // A ref callback, because a ref variable can still be unset on mount
  const setTrack = (element: HTMLElement): void => {
    observer.disconnect();
    observer.observe(element);
  };
  const showPreview = createMemo(
    (): boolean => trackWidth() >= COLUMN_MIN_WIDTH * (1 + PREVIEW_WIDTH_RATIO),
  );
  const visibleColumnCount = createMemo((): number => {
    // One column until the first measurement, so the stack does not flash
    if (trackWidth() === 0 || !showPreview()) {
      return 1;
    }
    const shares = trackWidth() / COLUMN_MIN_WIDTH - PREVIEW_WIDTH_RATIO;
    return Math.min(maxColumns(), Math.max(1, Math.floor(shares)));
  });
  return { setTrack, showPreview, visibleColumnCount };
};

export { createTrackLayout, PREVIEW_WIDTH_RATIO };
