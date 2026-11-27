# @rs/ui-dialog

Accessible SolidJS dialogs with modal focus management, scrollable bodies,
responsive sizes, and design-system styling. Built on Ark UI.

## Usage

```tsx
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogClose,
} from "@rs/ui-dialog";

<Dialog>
  <DialogTrigger>Edit profile</DialogTrigger>
  <DialogContent size="lg">
    <DialogHeader
      title="Edit profile"
      description="Update your public details."
    />
    <DialogBody scrollFade>Profile settings</DialogBody>
    <DialogFooter>
      <DialogClose aria-label="Save changes">Save changes</DialogClose>
    </DialogFooter>
  </DialogContent>
</Dialog>;
```

`Dialog` accepts Ark root props, including controlled `open` and `onOpenChange`.
Modal behavior, scroll prevention, lazy mounting, and unmounting on exit are on
by default. Set `modal={false}` for a nonmodal dialog. `DialogContent` includes
its portal, backdrop, positioner, and close button; do not wrap it in another
positioner. It sticks to the bottom on small screens by default.

Set `showCloseButton={false}` or `bottomStickOnMobile={false}` on the content to
disable those defaults. Sizes are `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`,
`5xl`, `6xl`, and `fullscreen`. Use `positionerClassName` for the fixed wrapper.
`DialogHeader` accepts `title` and `description`, or turns a plain string child
into a title. `DialogFooter showCloseButton` adds a footer action. `DialogBody`
composes `@rs/ui-scroll-area`.

For hook-managed state, call `useDialog()` inside a Solid owner and pass its
accessor to `<DialogRootProvider value={dialog}>`. Descendants can read the
accessor through `useDialogContext()` or `DialogContext`.

`modal={false}` on `Dialog`, or `useDialog({ modal: false })` with
`DialogRootProvider`, drops the backdrop: `DialogOverlay` reads modality from
the machine, so both roots behave the same.

## Exports

- Roots and state: `Dialog`, `DialogRootProvider`, `DialogContext`, `useDialog`,
  `useDialogContext`.
- Parts: `DialogTrigger`, `DialogContent`, `DialogOverlay`, `DialogPositioner`,
  `DialogClose`, `DialogHeader`, `DialogTitle`, `DialogDescription`,
  `DialogBody`, `DialogFooter`.
- Styling: `dialogContentVariants`, `dialogOverlayVariants`.
- Types: `DialogProps`, `DialogContentProps`, `DialogHeaderProps`,
  `DialogBodyProps`, `DialogFooterProps`.

## Styles

No package stylesheet is required. Import Tailwind CSS and the
[design system](../../design-system/README.md) in the application stylesheet,
and include this package's source in Tailwind's scan. Semantic tokens and the
upstream `dialog-*` data-slot hooks let themes restyle every part. The black 10%
backdrop is an intentional scrim, not a theme surface.

The browser tests cover opening, action and Escape dismissal, focus restoration,
nonmodal content, optional close controls, and hook-provider composition. Run
`pnpm test` in this package after building its workspace dependencies.
