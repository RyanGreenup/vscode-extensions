# VSCode Extension Template

TypeScript CLI, library, SolidJS web apps, and a Rust-backed OpenTUI example.

## Packages

- `apps/vscode-extension-template/lib` exports reusable placeholder library
  functions.
- `apps/vscode-extension-template/extension` is the VS Code extension. It
  bundles the library into one CommonJS file and depends on it via
  `workspace:*`. See "VS Code extension" below.
- `apps/vscode-extension-template/cli` exposes the
  `vscode-extension-template-cli` command and depends on
  `@ryangreenup/vscode-extension-template-lib` via `workspace:*`.
- `apps/vscode-extension-template-rs` is a Cargo workspace with the
  `vscode_extension_template` library crate, a thin `cli` crate (clap, with
  shell completions) and `workspace_checks`, whose tests enforce the workspace
  rules. Its `package.json` wraps `cargo` and `just` so the root `build`,
  `lint`, `check-types`, `test`, `format` and `fix` tasks include it. `lint` and
  `test` need `just`, `cargo-nextest` and `cargo-deny`, which `mise.toml` lists;
  see its README.
- `packages/oxlint-config` provides shared oxlint and oxfmt config consumed by
  both packages. Its `generate-artifacts` task writes the recommended-rule JSON
  under `src/generated/`, which is gitignored; `build`, `lint`, `test` and
  `check-types` depend on that task.
- `packages/typescript_config` provides shared strict TypeScript presets. See
  its README for Node, CommonJS, Next.js, Solid/Vite, and Strapi usage.

## VS Code extension

The extension is an exemplar with three commands: `Hello World`, `Create Split`
(split the active editor to the right) and `Resize Split` (animate the active
editor group to a new share of its split, cycling through 50%, 70% and 30%). The
code is split into three layers:

| Layer            | Location               | Rule                                                                                                             |
| ---------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Pure TypeScript  | `lib/src/core`         | Functions only. No state, no `vscode`.                                                                           |
| Stateful objects | `lib/src/state`        | Built by `create*` factories. Reach the editor through the `EditorHost` port, and time through the `Clock` port. |
| VS Code          | `extension/src/vscode` | The only code that calls the VS Code API. Implements the ports.                                                  |

`extension/src/commands.ts` is the one table of commands, and
`extension/src/extension.ts` wires the services to it. To add a command, add it
to that table and to `contributes.commands` in the extension's `package.json`; a
unit test fails when the two differ.

### Rust logic in the extension

`Resize Split (Rust)` (`vscode-extension-template.resizeSplit-rs`) does the same
resize, but the frames are computed in Rust. It shows one way to use Rust from
an extension: ship the Rust CLI as a binary and run it as a child process.

1. `crates/vscode_extension_template` in the Rust workspace holds the logic
   (`plan_resize`), a variant of the TypeScript in `lib/src/core`.
2. `crates/cli` exposes it as `vscode-extension-template resize-plan`: the
   editor layout goes in on stdin as JSON, and the planned frames come out on
   stdout as JSON.
3. The extension depends on the Rust package (`workspace:*`), so turbo builds
   the binary first, and `tsdown.config.ts` copies it to `dist/bin/`.
4. `extension/src/rust/planner.ts` runs the binary and checks its output. It
   implements the `ResizePlanner` port of `lib/src/state`, and
   `createPlannedSplitResizer` plays the frames back.

`extension/tests/planner.test.ts` runs the real binary and compares its answer
with the TypeScript library, so the two implementations cannot drift apart
unnoticed. The binary is built for the machine that builds it: a packaged
extension is therefore platform-specific, and needs one build per target.

```sh
just run-extension            # build, then open codium with the extension loaded
just run-extension ~/a/folder # extra arguments go to codium
pnpm --dir apps/vscode-extension-template/extension run test      # unit tests, `vscode` stubbed
pnpm --dir apps/vscode-extension-template/extension run test:e2e  # inside a real VS Code
```

`just run-extension` uses a throwaway editor profile in `.codium-dev/`, so your
own settings and extensions are neither used nor changed. The end-to-end tests
download VS Code into the package's `.vscode-test/` on first use and open a
window, so they need a desktop session; `pnpm run check` runs them.
`engines.vscode` is `^1.143.0`, and the `@types/vscode` catalog entry stays at
or below it so that only supported API type checks.

## Rust example

```sh
pnpm exec turbo run build --filter=@ryangreenup/vscode-extension-template-rs
./apps/vscode-extension-template-rs/target/release/vscode-extension-template add 2 3
```

Turbo hashes only the crates' sources, the Cargo manifests, `Cargo.lock` and
`rust-toolchain.toml`, and caches only the release binary; `target/` is cargo's
own incremental cache. A pre-commit hook runs `cargo fmt` when `.rs` files in
this workspace are staged. Delete the directory and its line in
`pnpm-workspace.yaml` if you do not need it.

The following independent web apps are included under `apps/storybook/`:

| Directory                                | Stack                                        |
| ---------------------------------------- | -------------------------------------------- |
| `web-app`                                | SolidJS + Vite                               |
| `web-app-with-storybook`                 | SolidJS + Vite + Storybook, plain CSS        |
| `web-app-with-storybook-tailwind`        | SolidJS + Vite + Storybook + Tailwind CSS    |
| `web-app-with-storybook-vanilla-extract` | SolidJS + Vite + Storybook + vanilla-extract |

Delete any app directories you do not want, then run `pnpm install` to refresh
the lockfile. No workspace-glob or shared-package changes are required. Keep
Node 26+ while using these web apps.

The shared presets inherit `@tsconfig/strictest` and require erasable syntax,
type-only imports, and explicit exported declaration types. TypeScript checks
without emitting; `tsdown` emits JavaScript and declarations using the `tsgo`
generator. The Strapi preset keeps its independent CommonJS build settings.

## Commands

```sh
pnpm install
pnpm run build
pnpm run test
pnpm run check
pnpm --dir apps/vscode-extension-template/cli run cli -- World
```

`check` validates package scripts, the lockfile and catalog versions, then runs
build, lint, type checks, unit tests, and the CLI end-to-end tests without
running source-writing `format` or `fix` tasks. Dependency boundaries are
checked last, because they resolve built and generated files. Run
`pnpm run format` and `pnpm run fix` explicitly to apply changes before
checking. Run `pnpm run test:e2e` to build the CLI and its dependencies before
testing the built executable.

Run `pnpm run deps:cruise` to check dependency boundaries on their own. It runs
dependency-cruiser in each workspace package with a `tsconfig.json`, using the
shared `.dependency-cruiser.cjs` rules.

Turbo caches `test:coverage` output under each package's `coverage/` directory.
Lint tasks also track the workspace `.gitignore`; the shared ESLint package
tracks workspace manifests and Turbo configs because its Turbo rule reads them.

## Web apps and Storybook

Run one app or Storybook variant at a time; all apps default to Vite port 3000,
and all Storybooks default to port 6006. Override the port when running more
than one.

```sh
pnpm --dir apps/storybook/web-app run dev
pnpm --dir apps/storybook/web-app-with-storybook run storybook
pnpm --dir apps/storybook/web-app-with-storybook run build-storybook
pnpm --dir apps/storybook/web-app-with-storybook exec playwright install chromium
pnpm --dir apps/storybook/web-app-with-storybook exec vitest run --project storybook
```

Substitute either styling variant's directory to use Tailwind or
vanilla-extract. The root build/check tasks include all retained web apps. Build
Storybooks and run their browser tests separately using the commands above; each
app README lists its scripts. Linux hosts may need
`playwright install-deps chromium`.

## Terminal UI example

`apps/tui/app` runs the SolidJS/OpenTUI list example, `apps/tui/ui` provides the
component kit and themes, and `apps/tui/lib` owns the list model in Rust through
N-API bindings. Install Bun, Rust/Cargo, and a native linker toolchain before
building or checking these packages. `pnpm install` installs Lefthook hooks when
Git is initialized. If you initialize Git later, run `pnpm run prepare` to
install the hooks.

```sh
pnpm exec turbo run build --filter=@ryangreenup/opentui-template-app...
pnpm --dir apps/tui/app run start
```

Build through Turbo so the native backend and component kit are ready, then run
the app directly so it owns the terminal. Use `j`/`k` or arrow keys to move,
Enter to choose, `t` to cycle themes, and `q` to quit. To supply your own items
or run the compiled executable:

```sh
pnpm --dir apps/tui/app run start first second third
./apps/tui/app/dist/rust-example first second third
```

The root build/check tasks include all three TUI packages. Keep the TUI's named
catalogs: its Solid runtime must match its JSX compiler. Delete `apps/tui/` and
run `pnpm install` if you do not need the terminal example or Rust toolchain.

## Shell completions

`mise` enter hooks build the CLI, `bun link` it, and source
`vscode-extension-template-cli complete <shell>` for fish, bash and zsh. Set
`cli_auto_setup = false` under `[vars]` in `mise.toml` to turn all of that off.
