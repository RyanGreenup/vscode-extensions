import type { HTMLArkProps } from "@ark-ui/solid/factory";
import type { JSX } from "@solidjs/web";

import { ark } from "@ark-ui/solid/factory";
import { cn } from "cn";
import { For, omit } from "solid-js";

interface SkeletonTextProps extends HTMLArkProps<"div"> {
  /** Number of placeholder lines. */
  lines?: number;
}

const Skeleton = (props: HTMLArkProps<"div">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn(
        "bg-muted rounded-md animate-pulse motion-reduce:animate-none",
        props.class,
      )}
      data-slot="skeleton"
      {...rest}
    />
  );
};

const SkeletonCircle = (props: HTMLArkProps<"div">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn(
        "bg-muted size-10 shrink-0 animate-pulse rounded-full motion-reduce:animate-none",
        props.class,
      )}
      data-slot="skeleton-circle"
      {...rest}
    />
  );
};

const SkeletonText = (props: SkeletonTextProps): JSX.Element => {
  const rest = omit(props, "class", "lines");
  return (
    <ark.div
      class={cn("flex w-full flex-col gap-2", props.class)}
      data-slot="skeleton-text"
      {...rest}
    >
      <For each={Array.from({ length: props.lines ?? 2 }, (_, index) => index)}>
        {() => (
          <div class="bg-muted rounded-md h-4 w-full animate-pulse last:w-3/4 motion-reduce:animate-none" />
        )}
      </For>
    </ark.div>
  );
};

export { Skeleton, SkeletonCircle, SkeletonText };
export type { SkeletonTextProps };
