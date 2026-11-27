import type { ComponentProps, JSX } from "@solidjs/web";

import { cn } from "cn";
import { omit } from "solid-js";

type EmptyProps = ComponentProps<"div">;
interface EmptyMediaProps extends EmptyProps {
  variant?: "default" | "icon";
}

const Empty = (props: EmptyProps): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <div
      class={cn(
        "gap-4 rounded-xl border-dashed p-6 flex w-full min-w-0 max-w-full flex-1 flex-col items-center justify-center text-balance text-center",
        props.class,
      )}
      data-slot="empty"
      {...rest}
    />
  );
};

const EmptyHeader = (props: EmptyProps): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <div
      class={cn("gap-2 flex max-w-sm flex-col items-center", props.class)}
      data-slot="empty-header"
      {...rest}
    />
  );
};

const EmptyMedia = (props: EmptyMediaProps): JSX.Element => {
  const rest = omit(props, "class", "variant");
  return (
    <div
      class={cn(
        "mb-2 flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
        (props.variant ?? "default") === "icon"
          ? "bg-muted text-foreground size-8 rounded-lg [&_svg:not([class*='size-'])]:size-4"
          : "bg-transparent",
        props.class,
      )}
      data-slot="empty-icon"
      data-variant={props.variant ?? "default"}
      {...rest}
    />
  );
};

const EmptyTitle = (props: EmptyProps): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <div
      class={cn("text-sm font-medium tracking-tight font-heading", props.class)}
      data-slot="empty-title"
      {...rest}
    />
  );
};

const EmptyDescription = (props: EmptyProps): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <div
      class={cn(
        "text-sm/relaxed text-muted-foreground [&>a:hover]:text-primary [&>a]:underline [&>a]:underline-offset-4",
        props.class,
      )}
      data-slot="empty-description"
      {...rest}
    />
  );
};

const EmptyContent = (props: EmptyProps): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <div
      class={cn(
        "gap-2.5 text-sm flex w-full min-w-0 max-w-sm flex-col items-center text-balance",
        props.class,
      )}
      data-slot="empty-content"
      {...rest}
    />
  );
};

export {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
};
export type { EmptyMediaProps, EmptyProps };
