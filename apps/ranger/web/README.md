# `@ryangreenup/ranger-web`

The SolidJS page that the ranger extension shows in its webview: the
`RangerModal` file browser, always open. The extension shows and hides the panel
it lives in.

`vite build` writes `dist/webview.js` and `dist/webview.css`, fixed names that
the extension links from its HTML; tsdown copies them into the extension's
`dist/webview/`.

## How it talks to the extension

`src/protocol.ts` declares the messages, with zod/mini schemas, for
`@ryangreenup/webview-channel`:

- Requests to the extension: `getChildren`, `getPathTo`, `createFile`,
  `createFolder`, `rename`, `remove`, `move`, `copy` and `open`. The extension
  does all file system work. An id is opaque to the page.
- Events to the extension: `close`, when the user closes the browser.
- Events to the page: `refresh`, when the browser is shown again.

`src/data-source.ts` turns the requests into the controller's
`RangerDataSource`. A note of the controller is a file.

## Copy and paste

The controller has cut (`x`) and paste (`p`), done with the data source's
`move`, but no copy. `src/clipboard.ts` adds it: `y` remembers the marked items
(or the focused one), and `p` pastes whichever of the cut and the copy came
last. The built-in paste key is turned off for that, and the footer hints are
redrawn to show `y x p`.

## Vendored design system

`vendor/` holds a copy of the nov-14 component library
(`component-libraries/nov-14`): the headless controller `@rs/ranger-modal`, the
view `@rs/ui-ranger-modal`, the `@rs/ui-*` packages the view is built from, and
the `@rs/design-system` CSS (with only the `shadcn` theme). `vite.config.ts`
aliases and `tsconfig.json` paths resolve the `@rs/*` imports to these sources.
The vendored code is not linted here.

Changes from the upstream copy:

- `@rs/ranger-modal` exposes `clearCut` on the controller.

The `@ark-ui/solid` build those packages need is installed from
`vendor/ark-ui-solid-6.0.0-next.0-solid2.tgz` at the repository root, with the
zag-js patches under `patches/` (see `pnpm-workspace.yaml`).

## Theme

`src/main.css` loads Tailwind, the design system and its `shadcn` theme, then
sets the theme tokens from VS Code's `--vscode-*` colour variables, so the
browser follows the editor's colour theme.

## Scripts

```sh
pnpm --filter @ryangreenup/ranger-web build
pnpm --filter @ryangreenup/ranger-web test
```
