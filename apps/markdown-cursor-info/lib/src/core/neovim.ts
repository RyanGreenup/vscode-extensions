// Entering insert mode in an editor driven by vscode-neovim, which the Lua
// plugin did with `startinsert` after writing a new heading or list item.
// Neovim counts columns in bytes and VS Code in UTF-16 code units, so the
// position is converted here and sent with the command, rather than trusting
// the editor's cursor to have synced to Neovim first.

const encoder = new TextEncoder();

/**
 * The Lua that puts Neovim's cursor at a position and starts insert mode
 * there, appending when the position is at or past the end of the line.
 *
 * @param lineText - The text of the cursor's line.
 * @param line - The 0-based line.
 * @param character - The 0-based UTF-16 character.
 * @returns Lua for the vscode-neovim.lua command.
 */
const startInsertLua = (
  lineText: string,
  line: number,
  character: number,
): string => {
  const atEnd = character >= lineText.length;
  const column = encoder.encode(lineText.slice(0, character)).length;
  const row = line + 1;
  return atEnd
    ? `vim.api.nvim_win_set_cursor(0, { ${String(row)}, 0 }); vim.cmd.startinsert({ bang = true })`
    : `vim.api.nvim_win_set_cursor(0, { ${String(row)}, ${String(column)} }); vim.cmd.startinsert()`;
};

export { startInsertLua };
