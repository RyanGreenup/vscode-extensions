import type { ComponentProps, JSX } from "@solidjs/web";

import { ark } from "@ark-ui/solid/factory";
import { cn } from "cn";
import { omit } from "solid-js";

export interface SeparatorProps extends ComponentProps<typeof ark.div> {
  /**
   * The orientation of the separator.
   *
   * @default "horizontal"
   */
  orientation?: "horizontal" | "vertical";
}

export const Separator = (props: SeparatorProps): JSX.Element => {
  const rest = omit(props, "orientation", "class");
  const orientation = (): "horizontal" | "vertical" =>
    props.orientation ?? "horizontal";
  return (
    <ark.div
      aria-orientation={orientation()}
      class={cn(
        "shrink-0 bg-border data-horizontal:h-px data-horizontal:w-full data-vertical:w-px data-vertical:self-stretch",
        orientation() === "horizontal" && "h-px w-full",
        orientation() === "vertical" && "h-full w-px",
        props.class,
      )}
      data-orientation={orientation()}
      data-slot="separator"
      // An `hr` cannot hold the vertical orientation's layout or `asChild`
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="separator"
      {...rest}
    />
  );
};
