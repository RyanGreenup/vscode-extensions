# Ryan's Extensions

My editor setup as one extension pack. Installing it installs:

- every VS Code extension in this monorepo,
- the Open VSX extensions listed in `extensions.json`,
- my settings, keybindings and the Neovim init file for vscode-neovim.

```sh
just install          # into codium
just install code     # into another editor CLI
```

`just install` packages each workspace extension and the pack as a `.vsix`,
installs them, and fails if any `extensionPack` member did not install.
Workspace extensions go in first, because they are not on Open VSX. The editor
then fetches the rest of the pack from Open VSX.

The editor binary itself comes from home-manager (`codium` in
`~/.config/home-manager/home.nix`). That wrapper adds the GPU flags, the
`--enable-proposed-api` and `--password-store` launch flags, and puts the
language servers and formatters that these settings call on the editor's PATH.

## Extensions

`scripts/sync-extension-pack.mjs` writes `extensionPack` in `package.json`. It
takes:

- each workspace package whose `package.json` has both `publisher` and
  `engines.vscode`, as `<publisher>.<name>`;
- every ID in `extensions.json`. Groups there are only for reading.

Commands:

- `pnpm --filter ryans-extensions fix` writes the list.
- `pnpm --filter ryans-extensions lint` fails when the list is stale.

You do not edit `extensionPack` by hand. To add an Open VSX extension, add its
ID to `extensions.json` and run `fix`. Check the ID exists first:

```sh
curl -s https://open-vsx.org/api/<publisher>/<name> | jq .version
```

## Corporate policy

Some extensions are not allowed on a work machine. `$rejected` in
`extensions.json` maps each one to the reason. The sync script, and so `lint`,
fails if a rejected ID is in any group. Before you add an extension, check:

- what it sends off the machine (code, dependency lists, telemetry, an AI
  service);
- whether it needs an account, an API key or a device ID;
- its licence, and when it last had a release;
- whether it opens a network port or downloads binaries at runtime.

Workspace trust stays on (the VS Code default), so a cloned repository opens in
restricted mode until you trust it. Then tasks, debug configurations and
`.envrc` files do not run by themselves.

## Settings

Settings live in `package.json` under `contributes.configurationDefaults`. They
are defaults, so any value in your own `settings.json` wins.

VS Code ignores a default there for an application-scoped setting, for example
`update.mode` or `telemetry.telemetryLevel`. At startup the pack writes each
such setting to your user `settings.json` when the default did not apply and you
have not set it yourself. Its output channel, "Ryan's Extensions", lists what it
wrote. Delete one of those entries and it is written again at the next start.

Tools are found on PATH (for example `"nix.serverPath": "nil"`), not by Nix
store path.

## Keybindings and commands

Keybindings live under `contributes.keybindings`. The pack also adds:

- **Open in Neovide** (`ryans-extensions.openInNeovide`, `ctrl+alt+n`): opens
  the current file in Neovide at the cursor.

## Neovim

`nvim/init.lua` is the init file for vscode-neovim only, so it never touches
`~/.config/nvim`. The pack sets `vscode-neovim.neovimInitVimPaths.linux` to it
at startup. The path holds the pack version, so it is rewritten after an
upgrade, and vscode-neovim restarts.

## Not on Open VSX

Microsoft's Pylance, Remote - SSH, Dev Containers and Live Share are not on Open
VSX. The pack uses basedpyright and Open Remote - SSH instead, and has no
replacement for Dev Containers or Live Share.

## Development

`just run` opens codium with every workspace extension loaded from source, in a
throwaway profile.
