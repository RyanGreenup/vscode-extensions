# Maximized Tab

Toggle a new maximized tab with one keybinding.

Press `ctrl+alt+m` (`cmd+alt+m` on macOS), or run "Maximized Tab: Toggle
Maximized Tab":

- State 0: opens a new empty tab in a new editor group and maximizes that group,
  so the tab fills the editor area.
- State 1: closes that tab. Its group goes with it, so the old layout comes
  back. If the tab has unsaved text, VS Code asks to save first; cancel to keep
  it open.

If you close the tab by hand, the next press opens a new one.

Generated with `pnpm gen:extension`. The layout follows
`apps/vscode-extension-template`:

- `../lib`: pure functions in `src/core`, stateful `create*` objects in
  `src/state`. Neither imports `vscode`; they reach the editor through ports
  such as `MessageHost`.
- `src/vscode/`: the only code that calls the VS Code API.
- `src/commands.ts`: the table of commands. Every id must also be under
  `contributes.commands` in `package.json`; a unit test checks this.
- `src/extension.ts`: wires services to the command table.

## Develop

```sh
just run        # open codium with the extension loaded
just watch      # rebuild on change
just test       # unit tests
just test-e2e   # end-to-end tests in a downloaded VS Code
```
