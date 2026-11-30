import type { JSX } from "@solidjs/web";
import type { Accessor } from "solid-js";

import { Dialog as ArkDialog } from "@ark-ui/solid/dialog";
import { Portal } from "@solidjs/web";
import { cn } from "cn";

import type {
  CreateRangerControllerOptions,
  RangerController,
} from "../../../ranger-modal/src";
import type { RangerViewSettings } from "./ranger-view";

import {
  DEFAULT_MAX_VISIBLE_COLUMNS,
  RangerProvider,
  useRanger,
} from "../../../ranger-modal/src";
import {
  Dialog,
  dialogContentVariants,
  dialogOverlayVariants,
  DialogPositioner,
} from "../../dialog/src";
import { RangerShell } from "./ranger-shell";
import { RangerViewProvider } from "./ranger-view";

interface RangerModalProps
  extends
    Omit<CreateRangerControllerOptions, "onClose" | "open">,
    RangerViewSettings {
  /**
   * Plays the enter and leave motion.
   *
   * @default true
   */
  animate?: boolean;
  /** Classes for the dialog content. */
  class?: string;
  onClose: () => void;
  /** Receives the controller, for a host that drives the modal itself. */
  onController?: (controller: RangerController) => void;
  open: Accessor<boolean>;
}

const SHELL_CLASS = [
  "flex h-[min(760px,92svh)] flex-col gap-0 overflow-hidden p-0",
  "sm:max-w-[min(1180px,96vw)]",
  "pointer-events-auto shadow-2xl",
  "[&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
].join(" ");

/**
 * The options of the controller, from the props. The data source, the
 * first folder, the first sort key, the tabs switch and the key bindings
 * are read once: they are fixed for the life of the controller.
 */
const controllerOptions = (
  props: RangerModalProps,
): CreateRangerControllerOptions => ({
  // oxlint-disable-next-line solid/reactivity -- read once, see above
  dataSource: props.dataSource,
  // oxlint-disable-next-line solid/reactivity -- read once, see above
  extraBindings: props.extraBindings,
  // oxlint-disable-next-line solid/reactivity -- read once, see above
  initialFolderId: props.initialFolderId,
  // oxlint-disable-next-line solid/reactivity -- read once, see above
  initialSortKey: props.initialSortKey,
  // oxlint-disable-next-line solid/reactivity -- read once, see above
  keymap: props.keymap,
  // A number and an accessor both stay reactive when the host changes them
  maxVisibleColumns: () => {
    const configured = props.maxVisibleColumns;
    return typeof configured === "function"
      ? configured()
      : (configured ?? DEFAULT_MAX_VISIBLE_COLUMNS);
  },
  onClose: () => {
    props.onClose();
  },
  onOpenNote: (note) => props.onOpenNote?.(note),
  onRevealHandled: () => props.onRevealHandled?.(),
  onSortKeyChange: (key) => props.onSortKeyChange?.(key),
  open: () => props.open(),
  // The controller reads null as "nothing to reveal"
  // oxlint-disable-next-line unicorn/no-null
  revealId: () => props.revealId?.() ?? null,
  suppressKeys: () => props.suppressKeys?.() ?? false,
  // oxlint-disable-next-line solid/reactivity -- read once, see above
  tabs: props.tabs,
});

/**
 * A file browser in a modal, with ranger-style columns and vim-like keys.
 *
 * The controller from `@rs/ranger-modal` holds the state and listens for the
 * keys on the window. This component draws it with the design system parts.
 *
 * The dialog is not modal for the page: it does not hide or disable what is
 * outside it. It does trap focus, and it gives focus back to the element
 * that opened it. Focus starts on the content itself, not on a button, so
 * Enter and Space press no control while the keys drive the list. Escape and
 * a press on the backdrop go through the controller.
 */
const RangerModal = (props: RangerModalProps): JSX.Element => (
  <RangerProvider
    // oxlint-disable-next-line solid/reactivity -- the provider reads it once
    onController={props.onController}
    options={controllerOptions(props)}
  >
    <RangerViewProvider settings={props}>
      <RangerDialog {...props} />
    </RangerViewProvider>
  </RangerProvider>
);

/** The dialog, drawn from the controller of the provider above it. */
const RangerDialog = (
  props: Pick<RangerModalProps, "animate" | "class" | "open">,
): JSX.Element => {
  const ranger = useRanger();
  const content: { element?: HTMLElement } = {};
  return (
    <Dialog
      closeOnEscape={false}
      closeOnInteractOutside={false}
      // Ark UI reads null as "no element yet"
      // oxlint-disable-next-line unicorn/no-null
      initialFocusEl={() => content.element ?? null}
      modal={false}
      onOpenChange={(details) => {
        if (!details.open) {
          ranger.close();
        }
      }}
      open={props.open()}
      preventScroll
      restoreFocus
      trapFocus
    >
      <Portal>
        <ArkDialog.Backdrop
          class={cn(
            dialogOverlayVariants(),
            props.animate === false && "animate-none!",
          )}
          data-rs-ranger-backdrop=""
          data-slot="ranger-modal-backdrop"
          onMouseDown={ranger.onBackdropMouseDown}
        />
        <DialogPositioner
          class="pointer-events-none"
          data-rs-ranger-positioner=""
        >
          <RangerShell
            animate={props.animate ?? true}
            class={cn(
              dialogContentVariants({ size: "6xl" }),
              SHELL_CLASS,
              props.animate === false && "animate-none!",
              props.class,
            )}
            contentRef={(element) => {
              content.element = element;
            }}
          />
        </DialogPositioner>
      </Portal>
    </Dialog>
  );
};

export { RangerModal };
export type { RangerModalProps };
