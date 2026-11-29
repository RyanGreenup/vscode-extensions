import type { UseDialogContext } from "@ark-ui/solid/dialog";
import type { ComponentProps, JSX } from "@solidjs/web";
import type { VariantProps } from "tailwind-variants";

import { Dialog as ArkDialog, useDialogContext } from "@ark-ui/solid/dialog";
import XIcon from "@lucide/solid/icons/x";
import { Portal } from "@solidjs/web";
import { cn } from "cn";
import { Show, omit } from "solid-js";

import { Button } from "../../button/src";
import {
  dialogContentVariants,
  dialogOverlayVariants,
} from "./dialog-variants";

type DialogProps = ComponentProps<typeof ArkDialog.Root>;

const Dialog = (props: DialogProps): JSX.Element => {
  const rest = omit(
    props,
    "modal",
    "lazyMount",
    "unmountOnExit",
    "preventScroll",
  );
  return (
    <ArkDialog.Root
      lazyMount={props.lazyMount ?? true}
      modal={props.modal ?? true}
      preventScroll={props.preventScroll ?? props.modal ?? true}
      unmountOnExit={props.unmountOnExit ?? true}
      {...rest}
    />
  );
};

/** Provides a `useDialog` machine to the parts. The value must be an Ark dialog accessor. */
const DialogRootProvider = (
  props: ComponentProps<typeof ArkDialog.RootProvider>,
): JSX.Element => {
  const rest = omit(props, "lazyMount", "unmountOnExit");
  return (
    <ArkDialog.RootProvider
      lazyMount={props.lazyMount ?? true}
      unmountOnExit={props.unmountOnExit ?? true}
      {...rest}
    />
  );
};

// Ark's presence props otherwise overwrite the open trigger's content id.
const openContentId = (api: UseDialogContext): string | undefined => {
  const dialog = api();
  const controls: unknown = dialog.getTriggerProps()["aria-controls"];
  return dialog.open && typeof controls === "string" ? controls : undefined;
};

const DialogTrigger = (
  props: ComponentProps<typeof ArkDialog.Trigger>,
): JSX.Element => (
  <ArkDialog.Trigger
    aria-controls={openContentId(useDialogContext())}
    data-slot="dialog-trigger"
    {...props}
  />
);

/** Renders nothing for a nonmodal dialog. */
const DialogOverlay = (
  props: ComponentProps<typeof ArkDialog.Backdrop>,
): JSX.Element => {
  const rest = omit(props, "class");
  // Modality comes from the machine, so `Dialog` and a hook-backed
  // `DialogRootProvider` agree on whether there is a backdrop.
  const dialog = useDialogContext();
  return (
    <Show when={dialog().modal}>
      <ArkDialog.Backdrop
        class={cn(dialogOverlayVariants(), props.class)}
        data-slot="dialog-overlay"
        {...rest}
      />
    </Show>
  );
};

const DialogPositioner = (
  props: ComponentProps<typeof ArkDialog.Positioner>,
): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ArkDialog.Positioner
      class={cn(
        "z-50 grid grid-rows-[1fr_auto_1fr] justify-items-center p-4 fixed inset-0 h-svh w-screen",
        props.class,
      )}
      data-slot="dialog-positioner"
      {...rest}
    />
  );
};

interface DialogContentProps
  extends
    ComponentProps<typeof ArkDialog.Content>,
    VariantProps<typeof dialogContentVariants> {
  /** Stick the dialog to the bottom of small screens. Defaults to true. */
  bottomStickOnMobile?: boolean;
  /** Classes for the viewport-fixed positioner. */
  positionerClassName?: string;
  /** Show the top-corner close button. Defaults to true. */
  showCloseButton?: boolean;
}

const DialogClose = (
  props: ComponentProps<typeof ArkDialog.CloseTrigger>,
): JSX.Element => (
  <ArkDialog.CloseTrigger data-slot="dialog-close" {...props} />
);

const DialogContent = (props: DialogContentProps): JSX.Element => {
  const rest = omit(
    props,
    "showCloseButton",
    "bottomStickOnMobile",
    "positionerClassName",
    "size",
    "class",
    "children",
  );
  return (
    <Portal>
      <DialogOverlay />
      <DialogPositioner
        class={cn(
          (props.bottomStickOnMobile ?? true) &&
            "max-sm:grid-rows-[1fr_auto] max-sm:p-0 max-sm:pt-12",
          props.positionerClassName,
        )}
      >
        <ArkDialog.Content
          class={cn(
            dialogContentVariants({
              bottomStickOnMobile: props.bottomStickOnMobile ?? true,
              size: props.size ?? "md",
            }),
            props.class,
          )}
          data-slot="dialog-content"
          {...rest}
        >
          {props.children}
          <Show when={props.showCloseButton ?? true}>
            <DialogClose
              render={(childProps) => (
                <Button
                  {...childProps({ class: "absolute top-2 end-2 absolute!" })}
                  size="icon-sm"
                  variant="ghost"
                >
                  <XIcon aria-hidden="true" />
                  <span class="sr-only">Close</span>
                </Button>
              )}
            />
          </Show>
        </ArkDialog.Content>
      </DialogPositioner>
    </Portal>
  );
};

const DialogContext: typeof ArkDialog.Context = ArkDialog.Context;

export { useDialog, useDialogContext } from "@ark-ui/solid/dialog";
export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogContext,
  DialogOverlay,
  DialogPositioner,
  DialogRootProvider,
  DialogTrigger,
};
export type { DialogContentProps, DialogProps };
