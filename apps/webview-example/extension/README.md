# Webview Example

Exemplar for a VS Code extension with a stateful webview that acts as a dialog.
The page is a SolidJS app built by `../web`.

## Commands

| Command                         | What it does                                                    |
| ------------------------------- | --------------------------------------------------------------- |
| Webview Example: Toggle Counter | Opens the dialog, focuses it, or dismisses it. See below.       |
| Webview Example: Reset Counter  | Sets the count to zero. Also a button in the panel's title bar. |
| Webview Example: Show Count     | Shows the page's count, and returns it to `executeCommand`.     |

No keybinding is set. Bind `webview-example.toggle` in `apps/keybindings` to use
it as a one-key toggle.

## What the toggle does

1. **Open** (the dialog is closed): note the editor layout and the active
   editor, show the Counter panel in the active editor group, animate that group
   until it fills the editor area, and focus the panel.
2. **Focus** (the dialog is open, but another editor has focus): bring the panel
   back to the front and focus it.
3. **Dismiss** (the dialog is open and focused): animate back to the noted
   layout and give focus back to the editor that had it.

Closing the panel's tab also dismisses the dialog and restores the layout.

The animation comes from `@ryangreenup/editor-layout`. Its `whileFocused` notes
the layout, grows the group, runs a body, and restores the layout however the
body ends. Here the body waits for the dismiss, so a restore cannot be
forgotten.

The animation takes `webview-example.animationDuration` milliseconds (200 by
default). Set it to 0, or set `workbench.reduceMotion` to `on`, to switch
instantly.

## How the state survives

- The panel is created with `retainContextWhenHidden`. On dismiss it stays open
  as a background tab, so the page keeps running and reopening is instant.
- The page saves its state with the webview `setState`. A panel serializer
  restores the panel after a window reload, and the page reads that state back.

## How it fits together

- `src/extension.ts` registers the panel serializer and the command table.
- `src/commands.ts` is the single table of commands. A unit test checks it
  against `contributes.commands` in `package.json`.
- `src/vscode/counter-dialog.ts` is the only code that calls the webview API. It
  creates and adopts the panel, and runs one session per opening.
- `src/vscode/layout.ts` builds the layout focuser from the settings.
- `src/core/` holds pure functions: the page HTML with its content security
  policy, and the toggle decision.
- The protocol lives in the web package, `src/protocol.ts`, and both sides
  import it. Add a message there and both sides are type checked against it.

To start a new webview extension, copy `apps/webview-example/` and rename the
ids in both `package.json` files.

## Limits

- The layout is not restored when editor groups were opened or closed while the
  dialog was open, because the noted layout would bring the old groups back.
- With only one editor group there is nothing to grow; the panel just opens.
- Other groups shrink to the smallest width VS Code allows, not to nothing.
- If the window reloads while the dialog is open, it reloads with the grown
  layout; there is no session left to restore it.

## Develop

```sh
just run      # build both packages and open codium with the extension loaded
just watch    # rebuild the extension on change
just test
pnpm --filter webview-example test:e2e   # in a real VS Code; needs a desktop session
```
