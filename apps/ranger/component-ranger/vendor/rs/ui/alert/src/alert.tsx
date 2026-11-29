import type { ComponentProps, JSX } from "@solidjs/web";
import type { VariantProps } from "tailwind-variants";

import { ark } from "@ark-ui/solid/factory";
import { cn } from "cn";
import { omit } from "solid-js";
import { tv } from "tailwind-variants";

const alertVariants = tv({
  base: "grid gap-0.5 rounded-lg border px-2.5 py-2 text-start text-sm has-data-[slot=alert-action]:relative has-data-[slot=alert-action]:pe-18 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:row-span-2 *:[svg]:translate-y-0.5 *:[svg]:text-current *:[svg:not([class*='size-'])]:size-4 group/alert relative w-full",
  defaultVariants: {
    variant: "default",
  },
  variants: {
    variant: {
      default: "bg-card text-card-foreground",
      destructive:
        "text-destructive bg-card *:data-[slot=alert-description]:text-destructive/90 *:[svg]:text-current",
      info: [
        "bg-info/4",
        "border-info/32",
        "[&_svg]:text-info",
        "[&_[data-slot=alert-action]_[data-variant=ghost]]:hover:bg-info/10",
      ],
      success: [
        "bg-success/4",
        "border-success/32",
        "[&_svg]:text-success",
        "[&_[data-slot=alert-action]_[data-variant=ghost]]:hover:bg-success/10",
      ],
      warning: [
        "bg-warning/4",
        "border-warning/32",
        "[&_svg]:text-warning",
        "[&_[data-slot=alert-action]_[data-variant=ghost]]:hover:bg-warning/10",
      ],
    },
  },
});
/** Props for a semantic status alert. */
interface AlertProps
  extends ComponentProps<typeof ark.div>, VariantProps<typeof alertVariants> {}
/** Styled component preserving the underlying Ark API. */
const Alert = (props: AlertProps): JSX.Element => {
  const rest = omit(props, "variant", "class", "role");
  return (
    <ark.div
      class={cn(
        alertVariants({
          variant: props.variant,
        }),
        props.class,
      )}
      data-slot="alert"
      data-variant={props.variant ?? "default"}
      role={props.role ?? "alert"}
      {...rest}
    />
  );
};
/** Styled component preserving the underlying Ark API. */
const AlertTitle = (props: ComponentProps<typeof ark.div>): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn(
        "font-medium group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground",
        props.class,
      )}
      data-slot="alert-title"
      {...rest}
    />
  );
};
/** Styled component preserving the underlying Ark API. */
const AlertDescription = (
  props: ComponentProps<typeof ark.div>,
): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn(
        "text-muted-foreground text-sm text-balance md:text-pretty [&_p:not(:last-child)]:mb-4 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground",
        props.class,
      )}
      data-slot="alert-description"
      {...rest}
    />
  );
};
/** Styled component preserving the underlying Ark API. */
const AlertAction = (props: ComponentProps<typeof ark.div>): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn("absolute top-2 end-2", props.class)}
      data-slot="alert-action"
      {...rest}
    />
  );
};

export type { AlertProps };

export { alertVariants, Alert, AlertTitle, AlertDescription, AlertAction };
