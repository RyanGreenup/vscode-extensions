# Markdown Org Mode

Org-mode editing for markdown, ported from the neovim plugin
`markdown-org-mode.nvim`. It covers:

- promoting and demoting headings and list items
- inserting headings and list items
- tables: lining up, growing and stepping between cells
- links, footnotes and admonitions
- task markers
- running code blocks in place
- editing a block, list item or section in its own tab

Every key works only in a markdown editor. Where the plugin opened a floating
popup, this extension opens a maximized tab instead, the way the `maximized-tab`
extension does.

## Keys

| Key                                  | Command                     | What it does                                                                                          |
| ------------------------------------ | --------------------------- | ----------------------------------------------------------------------------------------------------- |
| `alt+h` / `alt+l`                    | Promote / Demote            | The heading or list item under the cursor. In prose, the section's heading.                           |
| `alt+shift+h` / `alt+shift+l`        | ... with Children           | The same, plus everything nested under it.                                                            |
| `alt+enter`                          | Insert Below                | A heading or list item at the same level, after its children.                                         |
| `alt+shift+enter`                    | Insert Child                | The same, one level deeper.                                                                           |
| `alt+e`                              | Edit Region                 | Opens the region under the cursor in a maximized tab (see below).                                     |
| `ctrl+c ctrl+c`                      | Run Block, Format or Toggle | Runs the code block, lines up the table, or flips `TODO`/`DONE`.                                      |
| `ctrl+c ctrl+l`                      | Insert or Edit Link         | Wraps the selection, edits the link under the cursor, or writes a new link.                           |
| `ctrl+c ctrl+r`                      | Convert Link to Reference   | `[text](https://x.test)` becomes `[text]` plus a `[text]: https://x.test` definition below its block. |
| `ctrl+c` `\|`                        | Create Table                | Asks for a size such as `3x2`, as org does.                                                           |
| `alt+t`                              | Format Table                | Lines up the pipes. A table that is already straight is left unchanged.                               |
| `alt+shift+right` / `alt+shift+down` | Insert Column / Row         | Only on a table row. Elsewhere VS Code's own command for the key runs.                                |
| `tab` / `shift+tab`                  | Next / Previous Cell        | Only on a table row. `tab` past the last cell adds a row.                                             |
| `alt+a`                              | Insert Admonition           | Picks a callout type. With a selection, wraps the selected lines.                                     |
| `alt+f`                              | Insert Footnote             | Asks for the note and writes the reference and its definition.                                        |
| `ctrl+shift+alt+i`                   | Describe Element            | Shows the markdown elements under the cursor and their ranges.                                        |

The `ctrl+c` chords are for vscode-neovim. They need vscode-neovim running and
not in insert mode, so plain VS Code keeps `ctrl+c` for copy. They also need `c`
left out of `vscode-neovim.ctrlKeysForNormalMode`, which the extension pack
sets.

When a key is pressed in vscode-neovim's normal mode and the command writes
something to type into, Neovim switches to insert mode. This applies to Insert
Below, Insert Child, Create Table and Insert Admonition. The extension pack's
`init.lua` also lines up the table under the cursor when you leave insert mode,
as the plugin did.

Every command is also in the command palette under "Markdown Org Mode". The
palette has more:

- explicit region kinds: Edit Code Block, Edit List Item, Edit Section, Edit
  Admonition, Edit Math Block and Edit Footnote
- Run Code Block
- Toggle TODO/DONE
- Mark Every TODO as DONE

## Editing a region in a maximized tab

`alt+e` opens the innermost region under the cursor in a new editor group, then
maximizes that group. A region is one of these:

- a code block, in its own language
- a `$$` math block
- an admonition, with the `>` markers stripped
- a list item's children
- a footnote's body
- a section

Save writes the region back into the document and keeps the tab open, as `:w`
does in the plugin's popup. To leave, close the tab: `ZZ` or `:wq` saves and
closes, `:q` closes, and `:q!` closes without saving. Closing the tab also
closes its group, so the old layout returns and the cursor goes back where it
was.

`ctrl+c` discards the edit and closes the tab. That works in vscode-neovim's
normal mode, or in plain VS Code with nothing selected.

The tab is not a file on disk. It lives on the extension's own file system, so
every save goes through the extension. The tab is named after the source and the
region, for example `README.code-41.py`, so it gets the right language mode.
Most language servers only attach to files on disk, so a block will not get the
completion and diagnostics the plugin's popup could.

## Running code blocks

The run part of `ctrl+c ctrl+c` runs the fenced block with the interpreter for
its language: `node`, `python3`, `bash`, `evcxr` and others. It writes what the
block printed into a block underneath. The two blocks are linked by name:

````markdown
```js id=js-1
console.log(6 * 7);
```

```text output-of=js-1
42
```
````

The code runs as you, as `:!` would. It runs only when you press the key.

## Settings

| Setting                                  | Default       | Meaning                                                                      |
| ---------------------------------------- | ------------- | ---------------------------------------------------------------------------- |
| `markdown-cursor-info.keepWithinList`    | `true`        | Refuse a promote that would take an item out of its list.                    |
| `markdown-cursor-info.linkReference`     | `true`        | Write new links as references. Turn off for inline `[text](https://x.test)`. |
| `markdown-cursor-info.footnoteKeyLength` | `7`           | Hex characters of the content hash used as a footnote key.                   |
| `markdown-cursor-info.admonitionTypes`   | GitHub's five | Callout types offered by `alt+a`.                                            |
| `markdown-cursor-info.outputMode`        | `stdout`      | `stdout`, `combined` or `separate`. A block can override it with `results=`. |
| `markdown-cursor-info.executeTimeoutMs`  | `10000`       | How long a block may run before it is killed.                                |
| `markdown-cursor-info.interpreters`      | `{}`          | Add a language or change how one runs.                                       |

## Layout

Generated with `pnpm gen:extension`. The layout follows
`apps/vscode-extension-template`:

- `../lib/src/core/org/`: the plugin's server modules, copied and trimmed. These
  are pure functions from markdown text to edits. The plugin parsed with
  satteri, a native addon. `parse.ts` builds the same mdast with micromark
  instead, so the extension bundles to one file.
- `../lib/src/state/org-*.ts`: what each LSP command did together with its Lua
  client: prompts, cursor placement and region sessions. These reach the editor
  only through the `OrgHost` port.
- `src/vscode/`: the only code that calls the VS Code API. It holds the
  `OrgHost` adapter, the region tab and its file system, and the in-table
  context key.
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
