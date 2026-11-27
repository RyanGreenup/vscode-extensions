# Webview Example

Exemplar for a VS Code extension with a stateful webview. It adds a **Counter**
view to the bottom panel. The page is a SolidJS app built by `../web`.

## Commands

| Command                         | What it does                                                     |
| ------------------------------- | ---------------------------------------------------------------- |
| Webview Example: Toggle Counter | Shows and focuses the view. When it already has focus, hides it. |
| Webview Example: Reset Counter  | Sets the count to zero. Also a button in the view's title bar.   |

No keybinding is set. Bind `webview-example.toggle` in `apps/keybindings` to use
it as a one-key toggle.

## How the state survives

- The view is registered with `retainContextWhenHidden`, so hiding it does not
  unload the page. Showing it again is instant, and in-memory state is kept.
- The page also saves its state with the webview `setState`, which VS Code keeps
  across a window reload.

## How it fits together

- `src/extension.ts` registers the view provider and the command table.
- `src/commands.ts` is the single table of commands. A unit test checks it
  against `contributes.commands` in `package.json`.
- `src/vscode/counter-view.ts` is the only code that calls the webview API. It
  writes the page, queues messages until the page reports `ready`, and tracks
  focus from the page's `focus` messages.
- `src/core/` holds pure functions: the page HTML with its content security
  policy, and the toggle decision.
- The protocol lives in the web package, `src/protocol.ts`, and both sides
  import it. Add a message there and both sides are type checked against it.

To start a new webview extension, copy `apps/webview-example/` and rename the
ids in both `package.json` files.

## Limits

VS Code has no command to hide one view. The toggle closes the bottom panel. If
you drag the view somewhere else, the toggle still closes the panel.

## Develop

```sh
just run     # build both packages and open codium with the extension loaded
just watch   # rebuild the extension on change
just test
```
