# Ranger

A ranger-style file browser for the workspace, in a VS Code webview. It shows
folders as columns: each column is one folder, the selection opens the next, and
a preview pane follows the selection. It is driven from the keyboard.

Run **Ranger: Toggle File Browser** (`ranger.toggle`), or press `<leader> -` in
normal mode with the extension pack's vscode-neovim keymap. The browser opens as
a dialog: an editor tab in a new editor group of its own, which is maximized to
fill the editor area. Toggle again, or press Escape, to dismiss it. The tab
moves back to the group you opened it from, its own group closes, and the layout
and focus go back to where they were. The page keeps running in that background
tab, so the next toggle is instant. It reloads its folders each time it is shown
again. If the dialog is open but another editor has focus, the toggle focuses
the dialog first.

Closing the dialog's group relies on `workbench.editor.closeEmptyGroups`, which
is on by default. With it off, the emptied group stays behind, maximized.

Opening the browser selects the file you were editing, so you start next to it.
The first opening always does this. Later openings do too while
`REVEAL_CURRENT_FILE_EACH_TIME` in `src/core/reveal.ts` is `true` (the default);
set it to `false` to have them keep the selection where you left it. Files
outside the workspace folders, and editors without a file, leave the selection
alone.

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
| `z`       | Find a file below the current folder (see below)       |
| `+` / `-` | Show one column more / fewer (1 to 8; 3 to start)      |

A copy into the folder it came from gets a free name: `a copy.md`,
`a copy 2.md`, and so on. A move or rename never overwrites: a name that is
taken is an error, shown in the browser.

Where the trash cannot take an item (a tmpfs, some network drives), a modal asks
whether to delete it permanently, as VS Code's explorer does.

## Finding files

`z` opens a finder over every file below the folder the cursor is in, like fzf.
Type to narrow the list; the best match is first and the matched characters are
marked.

| Key                                              | Action                       |
| ------------------------------------------------ | ---------------------------- |
| `Enter`                                          | Show the file in the browser |
| `Ctrl+Enter` (or `Shift+Enter`)                  | Open the file in an editor   |
| `Ctrl+J` / `Ctrl+K`, `Ctrl+N` / `Ctrl+P`, arrows | Move the selection           |
| `PageDown` / `PageUp`                            | Move the selection ten rows  |
| `Escape`                                         | Close the finder             |

The matching is a port of fzf's own algorithm (FuzzyMatchV2, with
`--scheme=path`), so it ranks as fzf does: a match that starts a file or folder
name, a word after `-`, `_` or `.`, or a camelCase hump scores more, and a run
of matched characters scores more than scattered ones. Ties go to the path whose
file name holds the match, then to the shorter path. fzf's extended syntax works
too:

| Query   | Matches                          |
| ------- | -------------------------------- |
| `rdlg`  | fuzzy: r, d, l, g in order       |
| `a b`   | both terms, in any order         |
| `'app`  | the exact text `app`             |
| `^src`  | paths that start with `src`      |
| `.ts$`  | paths that end with `.ts`        |
| `!test` | paths that do not contain `test` |

A term is case-sensitive only when it has an upper-case letter (smart case).

The extension lists the files when the finder opens. On a local disk it reads
each folder once, with no stat per file; elsewhere it uses VS Code's search. It
skips `.git` and every folder that a `**/name` pattern in `files.exclude` or
`search.exclude` hides (other glob forms are not applied), and stops at 50,000
files, which the count marks with a `+`.

## Workspace folders

With one workspace folder, the top of the browser is that folder. With several,
the top lists the workspace folders, and new items go inside one of them. With
no folder open, the browser is empty.

## Speed

The browser should feel instant:

- The panel keeps running while hidden, so a toggle after the first only moves
  it into the new group (about 5 ms). The first toggle creates the webview and
  loads the page, about a quarter of a second.
- The page lists a folder for every move onto one, to fill the preview. On a
  local disk the listing reads with `node:fs` (about 1 ms). Only remote and
  virtual file systems go through `workspace.fs`, which costs an RPC per entry.
  Changes always use `workspace.fs`.
- Opening a file restores the layout and opens the file in the group the dialog
  was opened from, without first giving focus back to the editor that had it.

## Files

| Path                            | Role                                                               |
| ------------------------------- | ------------------------------------------------------------------ |
| `src/extension.ts`              | Composition root: builds the dialog, registers the command table   |
| `src/commands.ts`               | The command table, checked against `contributes.commands`          |
| `src/core/file-browser.ts`      | One function per file request of the page, over a `FileSystemPort` |
| `src/core/file-ids.ts`          | Page ids: `<folder index>:<path below it>`                         |
| `src/core/file-finder.ts`       | The finder's file list: every file below a folder                  |
| `src/core/excludes.ts`          | The folder names the finder skips, from the exclude settings       |
| `src/core/file-names.ts`        | Name checks, free names for copies, size and date labels           |
| `src/core/html.ts`              | The webview HTML and its content security policy                   |
| `src/core/toggle.ts`            | What the toggle command does next                                  |
| `src/vscode/workspace-files.ts` | The `FileSystemPort` over `workspace.fs`                           |
| `src/vscode/ranger-dialog.ts`   | The panel, the channel, and the dialog's open and dismiss          |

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
