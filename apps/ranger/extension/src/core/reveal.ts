// Which file the browser selects when it is opened.

/**
 * Whether every opening of the browser selects the file of the editor it was
 * opened from. The first opening always does. Set it to false to have later
 * openings keep the selection where the browser was left.
 */
export const REVEAL_CURRENT_FILE_EACH_TIME = true;

export interface RevealInput {
  /** The page id of the file in the editor the browser is opened from. */
  readonly currentFileId: string | undefined;
  /** Whether later openings select the current file too. */
  readonly eachTime: boolean;
  /** Whether this opening creates the browser's page. */
  readonly firstOpen: boolean;
}

/**
 * Decide which file an opening of the browser selects.
 *
 * @param input - The current file, and whether this is the first opening.
 * @returns The id of the file to select, or undefined to leave the
 * selection alone.
 */
export const fileToReveal = (input: RevealInput): string | undefined =>
  input.firstOpen || input.eachTime ? input.currentFileId : undefined;
