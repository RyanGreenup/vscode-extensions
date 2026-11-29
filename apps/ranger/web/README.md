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

## Finder and columns

`z` opens the finder (`src/components/finder.tsx`), a dialog above the browser;
the browser's keys are suppressed while it is open. It asks the extension for
every file below the current folder (`listFiles`) and matches them in the page:

- `src/finder/scoring.ts`: fzf's scoring constants, character classes and
  per-position bonuses, with its path scheme.
- `src/finder/fuzzy.ts`: fzf's FuzzyMatchV2, the scoring table and the walk back
  that finds the positions to highlight. Scoring shares one table, so ranking
  allocates nothing per file.
- `src/finder/query.ts`: the extended syntax (`'exact`, `^prefix`, `suffix$`,
  `!not`, space-separated terms) and smart case.
- `src/finder/rank.ts`: ranking with fzf's tiebreaks, and highlights.
- `src/finder/search.ts`: like fzf, a query that extends the last one searches
  only the last results.

The finder draws at most 50 results. With about 2,700 files a key press takes 14
ms on average, layout included.

`src/columns.ts` binds `+` (and `=`) and `-` to the number of columns, from 1 to
8, passed to the controller as `maxVisibleColumns`.

## Vendored design system

`vendor/` holds a copy of the nov-14 component library
(`component-libraries/nov-14`): the headless controller `@rs/ranger-modal`, the
view `@rs/ui-ranger-modal`, the `@rs/ui-*` packages the view is built from, and
the `@rs/design-system` CSS (with only the `shadcn` theme). `vite.config.ts`
aliases and `tsconfig.json` paths resolve the `@rs/*` imports to these sources.
The vendored code is not linted here.

Changes from the upstream copy:

- `@rs/ranger-modal` exposes `clearCut` on the controller.
- `@rs/ranger-modal` updates loading and error fields in place when refreshing
  an existing column, keeping its identity and stale items until the fetch
  completes.
- `@rs/ui-ranger-modal`'s `track-layout.ts` lets a column shrink to 120 px (was
  220), so the column count the user picks wins over the width.

The `@ark-ui/solid` build those packages need is installed from
`vendor/ark-ui-solid-6.0.0-next.0-solid2.tgz` at the repository root, with the
zag-js patches under `patches/` (see `pnpm-workspace.yaml`).

## Theme

`src/main.css` loads Tailwind, the design system and its `shadcn` theme, then
sets the theme tokens from VS Code's `--vscode-*` colour variables, so the
browser follows the editor's colour theme.

## Solid DevTools

Run `pnpm --filter @ryangreenup/ranger-web dev` and open the URL Vite prints.
Click the grip at the bottom of the page or press `Alt+Shift+D` to inspect
runtime issues, activity, and the reactive graph. The dev server also exposes
`GET /__solid/diagnostics` for diagnostics bridge status.

Neither the toolbar nor the diagnostics bridge ships in the VS Code webview
build.

## Scripts

```sh
pnpm --filter @ryangreenup/ranger-web build
pnpm --filter @ryangreenup/ranger-web test
```
