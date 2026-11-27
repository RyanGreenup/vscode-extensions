# Ryan's Extensions

An extension pack. Installing it installs every VS Code extension in this
monorepo.

## How the list is kept

`scripts/sync-extension-pack.mjs` reads the pnpm workspace and finds each
package whose `package.json` has both `publisher` and `engines.vscode`. It
writes the IDs (`<publisher>.<name>`) to `extensionPack`, sorted.

- `pnpm --filter ryans-extensions fix` writes the list.
- `pnpm --filter ryans-extensions lint` fails when the list is stale, so
  `turbo run lint` catches a new extension that is not in the pack.

You do not edit `extensionPack` by hand.

## Notes

- An extension pack installs its members from the marketplace (or Open VSX) by
  ID. Each member must be published under the ID in the list before the pack is
  useful to other people.
- `just run` opens codium with every member loaded from source, for local
  testing without publishing.
