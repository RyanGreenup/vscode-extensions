import type { HTMLArkProps } from "@ark-ui/solid/factory";
import type { JSX } from "@solidjs/web";

import { ark } from "@ark-ui/solid/factory";
import { Presence } from "@ark-ui/solid/presence";
import { Portal } from "@solidjs/web";
import { cn } from "cn";
import { omit } from "solid-js";
import { tv } from "tailwind-variants";

import { useActionBar } from "./action-bar-context";
import { callHandler, focusToolbarItem } from "./action-bar-events";

const actionBarPositionerVariants = tv({
  base: [
    "fixed inset-x-0 bottom-0 z-50",
    "flex",
    "px-4 pb-[calc(var(--gutter)+env(safe-area-inset-bottom,0))]",
    "pointer-events-none",
    "data-[state=closed]:animate-out data-[state=open]:animate-in",
    "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
    "data-[state=open]:slide-in-from-bottom-2 data-[state=closed]:slide-out-to-bottom-2",
    "motion-reduce:animate-none!",
  ],
  defaultVariants: { placement: "bottom" },
  variants: {
    placement: {
      bottom: "justify-center",
      "bottom-end": "justify-end",
      "bottom-start": "justify-start",
    },
  },
});

type ActionBarContentProps = HTMLArkProps<"div">;

const ActionBarContent = (props: ActionBarContentProps): JSX.Element => {
  const rest = omit(props, "aria-labelledby", "class", "onKeyDown");
  const context = useActionBar();
  const handleKeyDown: JSX.EventHandler<HTMLDivElement, KeyboardEvent> = (
    event,
  ): void => {
    callHandler(props.onKeyDown, event);
    if (!event.defaultPrevented) {
      focusToolbarItem(event);
    }
  };
  return (
    <Portal>
      <Presence
        render={(childProps) => (
          <ark.div
            {...childProps({
              class: actionBarPositionerVariants({
                placement: context.positioning.placement,
              }),
              style: {
                "--gutter": context.positioning.gutter,
              } as JSX.CSSProperties,
            })}
            data-placement={context.positioning.placement}
            data-slot="action-bar-positioner"
          >
            {/* No native toolbar element exists; the composite implements its keyboard behavior. */}
            {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role */}
            <ark.div
              aria-labelledby={props["aria-labelledby"]}
              class={cn(
                "[--space:--spacing(2)]",
                "flex w-fit items-center gap-1",
                "rounded-xl border shadow-lg/5",
                "px-[calc(var(--space)+2px)] py-(--space)",
                "bg-popover",
                "text-popover-foreground",
                "pointer-events-auto",
                props.class,
              )}
              data-slot="action-bar-content"
              onKeyDown={handleKeyDown}
              role="toolbar"
              {...rest}
            />
          </ark.div>
        )}
        lazyMount={context.lazyMount}
        present={context.isOpen}
        unmountOnExit={context.unmountOnExit}
      />
    </Portal>
  );
};

export { ActionBarContent, type ActionBarContentProps };
