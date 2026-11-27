# Webview Example: page

The SolidJS page that the `webview-example` extension shows in its webview. It
is a counter that keeps its count while the view is hidden and across a window
reload.

## Files

- `src/protocol.ts`: the messages between page and extension, with guards. The
  extension imports it as `@ryangreenup/webview-example-web/protocol`.
- `src/host.ts`: the page's handle on the extension. Inside VS Code it wraps
  `acquireVsCodeApi()`; elsewhere it is an in-memory stand-in.
- `src/app.tsx`: the page. `createApp(host)` binds the host once.
- `src/main.tsx`: the entry point that Vite builds.

## Build output

`vite build` writes exactly two files, with fixed names, so the extension can
link them without a manifest:

- `dist/webview.js`
- `dist/webview.css`

The extension's tsdown build copies them to its own `dist/webview/`.

## Commands

```sh
pnpm --filter @ryangreenup/webview-example-web dev    # the page in a browser
pnpm --filter @ryangreenup/webview-example-web build
pnpm --filter @ryangreenup/webview-example-web test
```

Under `vite dev` there is no extension: the `--vscode-*` theme variables fall
back to defaults and messages go nowhere.

See `AGENTS.md` for the Solid 2.0 rules; they differ from Solid 1.x.
