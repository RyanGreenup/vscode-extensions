# @rs/ui-ranger-modal

A file browser for SolidJS, in a modal. It shows a folder tree as ranger-style
columns: each column is one folder, the selection in a column opens the next,
and a preview pane follows the selection. It is driven from the keyboard with
vim-like keys.

The state and the keys live in the headless controller, `@rs/ranger-modal`. This
package is the view. It draws the controller with the design system packages, so
it follows the active theme and needs no stylesheet of its own.

```tsx
import { RangerModal } from "@rs/ui-ranger-modal";

<RangerModal
  dataSource={dataSource}
  onClose={() => setOpen(false)}
  onOpenNote={(note) => openNote(note.id)}
  open={open}
  title="Files"
/>;
```

`dataSource` is a `RangerDataSource` from `@rs/ranger-modal`. The README of that
package describes the contract, the keymap and the controller options, all of
which `RangerModal` accepts. `@rs/ranger-modal/testing` has a data source over a
static tree for tests and demos.

## Props of the view

- `title`: the name of the root folder and of the dialog. Default `"Files"`.
- `icons`: replaces icons. A slot that is left out keeps its Lucide default.
- `preview`: draws the preview pane in place of the built-in one.
- `previewTransition`: wraps the preview pane so a selection change can be
  animated.
- `footerHints`: takes the place of the key hints in the footer.
- `alwaysShowTabs`: shows the tab bar with one tab too.
- `animate`: `false` switches the enter and leave motion off.
- `class`: classes for the dialog content.
- `onController`: receives the controller, for a host that drives the modal.

## What it is built from

| Part                             | Package                                    |
| -------------------------------- | ------------------------------------------ |
| Dialog root, backdrop, content   | `@rs/ui-dialog`                            |
| Back, close, sort, tab buttons   | `@rs/ui-button`                            |
| Breadcrumb                       | `@rs/ui-breadcrumb`, `@rs/ui-button`       |
| Tab strip                        | `@rs/ui-tabs`                              |
| Filter field                     | `@rs/ui-input-group`, `@rs/ui-kbd`         |
| Rows                             | `@rs/ui-item`                              |
| Create and rename field          | `@rs/ui-input`                             |
| Lists and preview scrolling      | `@rs/ui-scroll-area`                       |
| Loading, empty and failed states | `@rs/ui-skeleton`, `-empty`, `-alert`      |
| Counts and tags                  | `@rs/ui-badge`                             |
| Note facts in the preview        | `@rs/ui-data-list`                         |
| Bulk bar                         | `@rs/ui-action-bar` parts, `@rs/ui-button` |
| Key hints                        | `@rs/ui-kbd`, `@rs/ui-separator`           |

## Who owns which key

The controller listens for keys on the window, so a part that acts on a key
itself has to keep that key from the controller, or one press does two things.

- The filter field keeps Enter. The create and rename field keeps Enter and
  Escape.
- A button that has focus keeps Enter and Space.
- A tab that has focus keeps the arrow keys, Home and End.
- Everything else belongs to the controller. For that reason the rows are not a
  `@rs/ui-listbox`, the name field is not a `@rs/ui-editable` and the delete
  confirmation is not a `@rs/ui-alert-dialog`: each of those has a state machine
  that acts on the same keys as the controller.

## Focus

The dialog does not hide or disable the page around it, but it traps focus and
gives focus back to the element that opened it. Focus starts on the dialog
content, not on a button.

An overlay that a host shows above the open modal, such as a command palette,
must trap focus itself to take focus. Set `suppressKeys` while it is open.

## Selectors

Parts carry `data-part` (`column`, `item`, `row-name`, `rename-input`,
`filter-input`, `close`, and so on) and the state attributes `data-active`,
`data-current`, `data-marked`, `data-cut` and `data-kind`. The content has
`data-rs-ranger` and the backdrop `data-rs-ranger-backdrop`. The tests use them.
Style with `class` and the theme, not with these.
