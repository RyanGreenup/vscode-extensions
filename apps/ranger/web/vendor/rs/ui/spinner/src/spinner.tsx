import type { ComponentProps, JSX } from "@solidjs/web";

import Loader2Icon from "@lucide/solid/icons/loader-circle";
import { cn } from "cn";
import { omit } from "solid-js";

export const Spinner = (
  props: ComponentProps<typeof Loader2Icon>,
): JSX.Element => {
  const rest = omit(props, "aria-label", "class");
  return (
    <Loader2Icon
      aria-label={props["aria-label"] ?? "Loading"}
      class={cn("size-4 animate-spin motion-reduce:animate-none", props.class)}
      data-slot="spinner"
      // An SVG icon cannot be replaced by the `output` element the rule suggests
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="status"
      {...rest}
    />
  );
};
