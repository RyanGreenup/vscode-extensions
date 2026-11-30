// The edit shapes the ported modules produce. They are LSP's, which the neovim
// plugin took from vscode-languageserver-protocol: 0-based lines and
// characters, the end exclusive. The extension turns them into VS Code edits.

/** A 0-based line and character. */
export interface Position {
  character: number;
  line: number;
}

/** A span between two positions, the end exclusive. */
export interface Range {
  end: Position;
  start: Position;
}

/** Replace the text in `range` with `newText`. */
export interface TextEdit {
  newText: string;
  range: Range;
}
