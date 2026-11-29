import type { ComponentProps, JSX } from "@solidjs/web";

import { Dialog as ArkDialog } from "@ark-ui/solid/dialog";
import { ark } from "@ark-ui/solid/factory";
import { cn } from "cn";
import { Show, children, omit } from "solid-js";

import { Button } from "../../button/src";
import { ScrollArea } from "../../scroll-area/src";
import { DialogClose } from "./dialog";

interface DialogBodyProps extends ComponentProps<typeof ark.div> {
  /** Fade the edges of the scroll area. Defaults to false. */
  scrollFade?: boolean;
}

const DialogBody = (props: DialogBodyProps): JSX.Element => {
  const rest = omit(props, "scrollFade", "class");
  return (
    <ScrollArea class="min-h-0 flex-1" scrollFade={props.scrollFade ?? false}>
      <ark.div
        class={cn(
          "p-(--space)",
          "in-[[data-slot=dialog-content]:has([data-slot=dialog-header])]:pt-0",
          "in-[[data-slot=dialog-content]:has([data-slot=dialog-footer]:not(.border-t))]:pb-1",
          props.class,
        )}
        data-slot="dialog-body"
        {...rest}
      />
    </ScrollArea>
  );
};

const DialogTitle = (
  props: ComponentProps<typeof ArkDialog.Title>,
): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ArkDialog.Title
      class={cn("text-base leading-none font-medium font-heading", props.class)}
      data-slot="dialog-title"
      {...rest}
    />
  );
};

const DialogDescription = (
  props: ComponentProps<typeof ArkDialog.Description>,
): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ArkDialog.Description
      class={cn(
        "text-muted-foreground *:[a]:hover:text-foreground text-sm *:[a]:underline *:[a]:underline-offset-3",
        props.class,
      )}
      data-slot="dialog-description"
      {...rest}
    />
  );
};

interface DialogHeaderProps extends ComponentProps<typeof ark.div> {
  description?: string;
  title?: string;
}

const DialogHeader = (props: DialogHeaderProps): JSX.Element => {
  const rest = omit(props, "class", "title", "description", "children");
  const resolved = children(() => props.children);
  return (
    <ark.div
      class={cn("gap-2 flex flex-col", props.class)}
      data-slot="dialog-header"
      {...rest}
    >
      <Show when={props.title}>
        <DialogTitle>{props.title}</DialogTitle>
      </Show>
      <Show when={props.description}>
        <DialogDescription>{props.description}</DialogDescription>
      </Show>
      <Show
        when={
          (props.title === undefined || props.title === "") &&
          typeof resolved() === "string"
        }
        fallback={resolved()}
      >
        <DialogTitle>{resolved()}</DialogTitle>
      </Show>
    </ark.div>
  );
};

interface DialogFooterProps extends ComponentProps<typeof ark.div> {
  /** Show a footer close button. Defaults to false. */
  showCloseButton?: boolean;
}

const DialogFooter = (props: DialogFooterProps): JSX.Element => {
  const rest = omit(props, "class", "showCloseButton", "children");
  return (
    <ark.div
      class={cn(
        "bg-muted/50 -mx-4 -mb-4 rounded-b-xl border-t p-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        props.class,
      )}
      data-slot="dialog-footer"
      {...rest}
    >
      {props.children}
      <Show when={props.showCloseButton ?? false}>
        <DialogClose
          render={(childProps) => (
            <Button {...childProps()} variant="outline">
              Close
            </Button>
          )}
        />
      </Show>
    </ark.div>
  );
};

export {
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
};
export type { DialogBodyProps, DialogFooterProps, DialogHeaderProps };
