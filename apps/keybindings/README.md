# Ryan's Keybindings

My keybindings, as an extension. The `ryans-extensions` pack installs it.

All keybindings live in `package.json` under `contributes.keybindings`.

## Multi-chord keybindings

A key can be a sequence of any number of chords, separated by spaces. VS Code
1.77 added support for three or more chords
([microsoft/vscode#175253](https://github.com/microsoft/vscode/pull/175253)).

Every chord binding here starts with `ctrl+alt+g` (git), which nothing else
binds. The keys after it are plain letters that spell out the command. Once a
chord has started, VS Code waits for the next key, so the letters do not type
into the file.

| Keys               | Command               | Reads as                 |
| ------------------ | --------------------- | ------------------------ |
| `ctrl+alt+g s f`   | `git.stage`           | git, stage, file         |
| `ctrl+alt+g s a`   | `git.stageAll`        | git, stage, all          |
| `ctrl+alt+g c a s` | `git.commitAllSigned` | git, commit, all, signed |

## Order matters

For the chords pressed so far, VS Code runs the last binding in the list whose
`when` clause holds. So a later binding hides an earlier one that starts with
the same keys wherever its `when` clause holds. A chord prefix that no other
binding uses, like `ctrl+alt+g`, avoids this.

`pnpm --filter ryans-keybindings test` fails when a binding can never run
because a later binding without a `when` clause shares a prefix with it.
