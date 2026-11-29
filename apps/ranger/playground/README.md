# Ranger playground

A browser page for trying `@ryangreenup/component-ranger` against a real folder
on disk, without VS Code.

```sh
pnpm --filter @ryangreenup/ranger-playground dev
```

Open the URL Vite prints and select **Browse files**. Use `j`/`k` to move,
`l`/`h` to enter or leave a folder, and `Enter` to show a file in the page.

The page browses the working directory. To browse another folder, set
`RANGER_ROOT` in the environment or in a `.env` file:

```sh
RANGER_ROOT=~/notes pnpm --filter @ryangreenup/ranger-playground dev
```

## How it works

- `server/vite-plugin.ts` adds a read-only API to the Vite dev server:
  `/__ranger/children?id=` lists a folder and `/__ranger/file?id=` reads a file.
- `server/file-system.ts` does the file system work. Ids are paths relative to
  the root. It refuses any id that leaves the root, also through a symbolic
  link, and shows at most 256 KB of a file.
- `src/file-source.ts` is the component's `RangerDataSource` over that API.
- `src/app.tsx` is the page.

The API exists only on the dev server, so there is no build. The playground
cannot create, rename, move or delete files.
