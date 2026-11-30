# @rs/ranger-modal

The headless controller for a ranger-style file browser in SolidJS. It holds the
state of the browser (a stack of columns, the selection in each, tabs, marks,
the filter and the sort) and listens for the vim-like keys that drive it. It
draws nothing.

The view is a separate package, `@rs/ui-ranger-modal`, which draws this
controller with the design system components. Use that package unless you need a
view of your own.

```ts
import { createRangerController } from "@rs/ranger-modal";

const controller = createRangerController({
  dataSource,
  onClose: () => setOpen(false),
  onOpenNote: (note) => openNote(note.id),
  open,
});
```

Call `createRangerController` inside a component or a reactive root. It returns
one store, `state`, that holds every reactive value (the tabs and their column
stacks, `marked`, `cut`, the edit `mode`, `sortKey`, `error`), values derived
from it (`tab()`, `selectedNode()`, `itemsAt(depth)`, `markedIds()`, and so on),
and actions (`columnHandlers(depth)`, `ascend`, `activateTab`, and so on). Read
`state` like any store. Change it only through the actions. A view must also
render `controller.Region()`, the live region that announces changes to a screen
reader.

A view made of several components can share one controller through a context
instead of passing it down as a prop. `RangerProvider` makes the controller and
`useRanger()` reads it:

```tsx
import { RangerProvider, useRanger } from "@rs/ranger-modal";

const MarkedCount = () => {
  const ranger = useRanger();
  return <span>{ranger.markedIds().length} marked</span>;
};

const Browser = () => (
  <RangerProvider options={{ dataSource, onClose, open }}>
    <MarkedCount />
  </RangerProvider>
);
```

`useRanger()` throws when no `RangerProvider` is above the caller.

## Data

The controller owns navigation and UI state. The consumer owns the data, through
a `RangerDataSource`:

- `getChildren(parentId)` and `getPathTo(id)` are required. A `null` parent id
  is the root.
- `createNote`, `createFolder`, `rename`, `remove` and `move` are optional. When
  one is missing, its key does nothing and `controller.can` says so.

`@rs/ranger-modal/testing` exports `createMockDataSource`, a data source over a
static tree with latency and failure injection, for tests and demos.

## Keys

One `keydown` listener on the window drives everything while `open()` is true.
`DEFAULT_KEYMAP` names every action and its key. The `keymap` option rebinds an
action or, with `null`, switches it off. `extraBindings` adds keys. `buildHints`
turns the resolved keymap into the list of key hints a view can show.

A view that puts a control of its own in the browser must keep the keys that
control acts on away from the window, or one press does two things. A text field
stops Enter and Escape, for example. While `suppressKeys()` is true the listener
does nothing at all, for a host that shows an overlay above the browser.

## Entry points

- `@rs/ranger-modal` (`src/index.ts`): `createRangerController`,
  `createAnnouncer`, `buildHints`, `tabLabel`, the keymap (`DEFAULT_KEYMAP`),
  the `RangerDataSource` type, and the tree helpers and types.
- `@rs/ranger-modal/testing` (`src/testing.ts`): `createMockDataSource`.

## Where it came from

The package began as a vendored copy of the `@rs/ranger-modal` primitive
(version `0.1.1`, branch `feat/ranger-improvements`, commit `f471840`) from the
components monorepo, by way of the lilium monorepo. That copy held a headless
view as well: unstyled components, a structural stylesheet and inline styles.

It is now owned by this repo and no longer follows upstream. The view was
removed in favour of `@rs/ui-ranger-modal`, and the controller is held to the
same lint rules as the rest of the repo. The git history of this folder has the
vendored tree and the patches made to it.

## Tests

`tests/` holds unit tests for the tree helpers. The browser tests that drive the
controller from the keyboard are in `packages/ui/ranger-modal/tests`, because
they need a view.

```sh
pnpm exec turbo run build lint check-types test --filter=@rs/ranger-modal --filter=@rs/ui-ranger-modal
```
