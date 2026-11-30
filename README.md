# VSCode Extensions

## Overview

VSCode extensions and extension pack to centralize my config.

Semi scratch space. Install with:

```sh
cd apps/extension-pack && just install
```

## New extension

```sh
pnpm gen:extension
```

This asks for a kebab-case name, a display name, a description, and whether to
include a CLI. It then writes `apps/<name>/{lib,extension[,cli]}` with the same
layout as `apps/vscode-extension-template`, adds the new packages to the root
`test:e2e` filter, runs `pnpm install`, adds the extension to the extension pack
in `apps/extension-pack`, and formats the files. The templates are in
`turbo/generators/templates/vscode-extension/`.

To skip the prompts:

```sh
pnpm turbo gen vscode-extension --args my-ext "My Ext" "What it does" true
```
