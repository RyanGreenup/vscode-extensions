import type { HTMLArkProps } from "@ark-ui/solid/factory";
import type { ComponentProps, JSX } from "@solidjs/web";

import { ark } from "@ark-ui/solid/factory";
import { cn } from "cn";
import { omit } from "solid-js";

import { Badge } from "../../badge/src";
import { Separator } from "../../separator/src";
import { useActionBar } from "./action-bar-context";
import { callHandler } from "./action-bar-events";

type ActionBarTriggerProps = HTMLArkProps<"button">;
type ActionBarCloseProps = HTMLArkProps<"button">;
type ActionBarSeparatorProps = ComponentProps<typeof Separator>;

const ActionBarTrigger = (props: ActionBarTriggerProps): JSX.Element => {
  const rest = omit(props, "onClick");
  const context = useActionBar();
  const handleClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (
    event,
  ): void => {
    context.onOpen();
    callHandler(props.onClick, event);
  };
  return (
    <ark.button
      aria-expanded={context.isOpen ? "true" : "false"}
      data-slot="action-bar-trigger"
      data-state={context.isOpen ? "open" : "closed"}
      onClick={handleClick}
      type="button"
      {...rest}
    />
  );
};

const ActionBarSeparator = (props: ActionBarSeparatorProps): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <Separator
      class={cn("mx-1 h-1/2", props.class)}
      data-slot="action-bar-separator"
      orientation="vertical"
      {...rest}
    />
  );
};

const ActionBarClose = (props: ActionBarCloseProps): JSX.Element => {
  const rest = omit(props, "class", "onClick");
  const context = useActionBar();
  const handleClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (
    event,
  ): void => {
    context.onClose();
    callHandler(props.onClick, event);
  };
  return (
    <ark.button
      aria-label="Close"
      class={cn(
        "opacity-64 transition-opacity",
        "hover:opacity-100",
        "motion-reduce:transition-none!",
        props.class,
      )}
      data-slot="action-bar-close"
      data-state={context.isOpen ? "open" : "closed"}
      onClick={handleClick}
      type="button"
      {...rest}
    />
  );
};

interface ActionBarValueProps extends ComponentProps<typeof Badge> {
  count: number;
  label?: string;
}

const ActionBarValue = (props: ActionBarValueProps): JSX.Element => {
  const rest = omit(props, "label", "count", "class", "children");
  return (
    <Badge
      render={(childProps) => (
        <output {...childProps()}>
          {props.children ?? props.label ?? props.count ?? 0}
        </output>
      )}
      class={cn("shrink-0 font-medium text-sm tabular-nums", props.class)}
      data-slot="action-bar-value"
      variant="secondary"
      {...rest}
    />
  );
};

const ActionBarBody = (props: HTMLArkProps<"div">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn(
        "flex items-center gap-1",
        "**:data-[slot=action-bar-separator]:h-2",
        props.class,
      )}
      data-slot="action-bar-body"
      {...rest}
    />
  );
};

export {
  ActionBarBody,
  ActionBarClose,
  ActionBarSeparator,
  ActionBarTrigger,
  ActionBarValue,
  type ActionBarCloseProps,
  type ActionBarSeparatorProps,
  type ActionBarTriggerProps,
  type ActionBarValueProps,
};
