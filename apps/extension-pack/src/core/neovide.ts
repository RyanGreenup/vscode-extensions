/** Where the cursor is, 1-based as Vim counts. */
export interface CursorPosition {
  readonly line: number;
  readonly column: number;
}

/**
 * Build the Neovide arguments that open a file with the cursor at a position.
 * Arguments after `--` go to Neovim.
 *
 * @param file - The absolute path of the file.
 * @param cursor - The 1-based line and column.
 * @returns The arguments for the `neovide` command.
 */
export const neovideArgs = (
  file: string,
  cursor: CursorPosition,
): readonly string[] => [
  file,
  "--",
  `+call cursor(${String(cursor.line)}, ${String(cursor.column)})`,
];
