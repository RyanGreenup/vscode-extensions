# Markdown Cursor Info

Show the range of the markdown element under the cursor.

## Command

| Command                                             | Key (Linux, Windows) | Key (macOS)       |
| --------------------------------------------------- | -------------------- | ----------------- |
| Markdown Cursor Info: Describe Element Under Cursor | `ctrl+shift+alt+i`   | `cmd+shift+alt+i` |

The key works only when a markdown editor has focus. The command shows a
notification that lists the element under the cursor and every element that
contains it, innermost first, each with its start and end. For example, with the
cursor in a nested list item:

```text
Paragraph: Ln 9, Col 6 to Ln 9, Col 12; in List item: Ln 9, Col 3 to Ln 9,
Col 12; in Ordered list: ...; in Bullet list: Ln 7, Col 1 to Ln 9, Col 12;
in Section (h2) "Install": Ln 5, Col 1 to Ln 13, Col 4; ...
```

Positions read like the status bar: lines and columns start at 1, and the end is
the cursor position just after the element's last character.

It knows CommonMark and the GitHub extensions: headings, paragraphs, bullet,
ordered and task lists, code blocks, blockquotes, tables, footnotes, links,
images and inline formatting. A heading section runs from its heading to the
last block before the next heading of the same or a higher level.

The command also returns what it found, so another extension or a test can call
`executeCommand("markdown-cursor-info.describeElement")` and read the `elements`
and `message`.

## Layout

The layout follows `apps/vscode-extension-template`:

- `../lib/src/core/elements.ts`: parses the markdown (mdast) and finds and names
  the elements that contain a point.
- `../lib/src/state/inspector.ts`: `createCursorInspector`, which reads the
  cursor and shows the notification through the `CursorHost` port.
- `src/vscode/workbench.ts`: the only code that calls the VS Code API; it
  implements `CursorHost`.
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
