# `@ryangreenup/component-ranger`

SolidJS file browser with ranger-style columns and keyboard navigation. Import
`RangerModal` and provide a `RangerDataSource`; the component does not access
the filesystem directly.

```tsx
import { RangerModal } from "@ryangreenup/component-ranger";

<RangerModal
  dataSource={dataSource}
  open={open}
  onClose={() => setOpen(false)}
  onOpenNote={(note) => openNote(note.id)}
/>;
```

Load the design system in the host's Tailwind stylesheet:

```css
@import "tailwindcss";
@import "@ryangreenup/component-ranger/base.css";
@import "@ryangreenup/component-ranger/shadcn.css";
```

The base stylesheet registers the component's utility classes with Tailwind. The
host may override the theme tokens.

## Vendored sources

`vendor/` contains the nov-14 controller and UI with the shadcn theme. Local
changes expose `clearCut`, preserve column identity on same-folder refresh, and
allow columns to shrink to 120 px. The reactivity fixes of nov-14 commits
`2d3880c` and `584114e` are ported: the selection prefetch writes a column only
when its fetch lands, loads write columns leaf by leaf, and rows and breadcrumbs
are keyed by id. The Solid 2 Ark UI archive and Zag patches are declared in the
root `pnpm-workspace.yaml`.

The same file patches `@solidjs/start-devtools` 1.0.1. The toolbar read stores
and component props outside `untrack`, so the playground logged
`STRICT_READ_UNTRACKED` for reads that the toolbar made, not the component.

Run `pnpm --filter @ryangreenup/component-ranger build` to compile the library.
