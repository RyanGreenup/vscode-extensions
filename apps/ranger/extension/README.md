# Ranger

A ranger-style file browser for the workspace, in a VS Code webview. It shows
folders as columns: each column is one folder, the selection opens the next, and
a preview pane follows the selection. It is driven from the keyboard.

Run **Ranger: Toggle File Browser** (`ranger.toggle`), or press `<leader> -` in
normal mode with the extension pack's vscode-neovim keymap. The browser opens as
a dialog: an editor tab in the active group, which grows to fill the editor
area. Toggle again, or press Escape, to dismiss it. The layout and focus go back
to where they were, and the page keeps running in a background tab, so the next
toggle is instant. It reloads its folders each time it is shown again.

## Keys

The keys come from the ranger controller (see `apps/ranger/web/README.md`). The
ones that change files:

| Key       | Action                                                 |
| --------- | ------------------------------------------------------ |
| `Enter`   | Open the file in an editor and dismiss the browser     |
| `n` / `N` | Create a file / a folder in the current folder         |
| `r`       | Rename                                                 |
| `d`       | Delete, after a confirmation. Goes to the trash        |
| `space`   | Mark an item; `y`, `x` and `d` act on the marked items |
| `y`       | Copy the marked items, or the focused one              |
| `x`       | Cut the marked items, or the focused one               |
| `p`       | Paste into the current folder: whichever came last     |

A copy into the folder it came from gets a free name: `a copy.md`,
`a copy 2.md`, and so on. A move or rename never overwrites: a name that is
taken is an error, shown in the browser.

Where the trash cannot take an item (a tmpfs, some network drives), a modal asks
whether to delete it permanently, as VS Code's explorer does.

## Workspace folders

With one workspace folder, the top of the browser is that folder. With several,
the top lists the workspace folders, and new items go inside one of them. With
no folder open, the browser is empty.

## Settings

- `ranger.animationDuration` (default `0`): how long, in milliseconds, the
  dialog takes to grow and to shrink back. `0` switches instantly; so does
  `workbench.reduceMotion` set to `on`.

## Speed

The browser should feel instant:

- The panel keeps running while hidden, so a toggle after the first only reveals
  it (about 5 ms). The first toggle creates the webview and loads the page,
  about a quarter of a second.
- The page lists a folder for every move onto one, to fill the preview. On a
  local disk the listing reads with `node:fs` (about 1 ms). Only remote and
  virtual file systems go through `workspace.fs`, which costs an RPC per entry.
  Changes always use `workspace.fs`.
- Opening a file restores the layout and opens the file in the same group,
  without first giving focus back to the editor that had it.

## Files

| Path                            | Role                                                               |
| ------------------------------- | ------------------------------------------------------------------ |
| `src/extension.ts`              | Composition root: builds the dialog, registers the command table   |
| `src/commands.ts`               | The command table, checked against `contributes.commands`          |
| `src/core/file-browser.ts`      | One function per file request of the page, over a `FileSystemPort` |
| `src/core/file-ids.ts`          | Page ids: `<folder index>:<path below it>`                         |
| `src/core/file-names.ts`        | Name checks, free names for copies, size and date labels           |
| `src/core/html.ts`              | The webview HTML and its content security policy                   |
| `src/core/toggle.ts`            | What the toggle command does next                                  |
| `src/vscode/workspace-files.ts` | The `FileSystemPort` over `workspace.fs`                           |
| `src/vscode/ranger-dialog.ts`   | The panel, the channel, and the dialog's open and dismiss          |
| `src/vscode/layout.ts`          | The layout focuser, with its timing from the settings              |

The messages between the extension and the page are declared once, in
`apps/ranger/web/src/protocol.ts`, and imported here through the web package's
`./protocol` export.

## Limits

- `files.exclude` is not applied: the browser lists every entry, including
  `.git` and `node_modules`.
- A rename or move uses `workspace.fs`, not a `WorkspaceEdit`, so open editors
  of a moved file are not retargeted and no import updates run.
- After a window reload the browser tab is gone; the next toggle opens a fresh
  one.
- Sort by size compares the size labels as text.

## Scripts

```sh
pnpm --filter ranger test       # unit tests, with a fake vscode module
pnpm --filter ranger test:e2e   # a real VS Code window; needs a desktop session
just run                        # codium with this extension, in a throwaway profile
```

The end-to-end tests open a fresh folder under `.vscode-test/workspaces/` and
run the file operations against the real `workspace.fs`. The delete test moves a
folder named `archive` to your trash.
