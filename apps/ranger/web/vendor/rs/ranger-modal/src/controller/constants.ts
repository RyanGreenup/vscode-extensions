import type { CreatingState } from "../types";

export const PATH_DEPTH_MIN = 1;
export const DIRECTION_UP = -1;
export const SINGLE_ITEM = 1;

/* Sentinel standing in for the null root parentId wherever a string key
 * or id is required (selection map keys, the synthetic root crumb). */
export const ROOT_KEY = "::root::";

/* Sliding window cap for rendered columns (SPEC item 2). */
export const DEFAULT_MAX_VISIBLE_COLUMNS = 5;

/* Two `g` presses within this window form the gg chord (SPEC item 6).
 * Tests drive the window with vitest fake timers, so a plain setTimeout
 * is the injectable seam. */
export const G_TIMEOUT_MS = 500;

export const noId = (): string | undefined => undefined;

export const noCreating = (): CreatingState | undefined => undefined;

/**
 * Gives the plural suffix for a count of items.
 * @param count The number of items.
 * @returns An empty string for one item, otherwise "s".
 */
export function getItemPluralSuffix(count: number): string {
  if (count === SINGLE_ITEM) {
    return "";
  }
  return "s";
}

/**
 * "N item" / "N items" for live-region announcements (SPEC item 28).
 * @param count The number of items.
 * @returns The count followed by "item" or "items".
 */
export function pluralItems(count: number): string {
  return `${count} item${getItemPluralSuffix(count)}`;
}
