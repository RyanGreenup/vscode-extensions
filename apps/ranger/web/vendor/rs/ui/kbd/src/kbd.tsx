import type { ComponentProps, JSX } from "@solidjs/web";

import { ark } from "@ark-ui/solid/factory";
import { cn } from "cn";
import { omit } from "solid-js";
import { tv } from "tailwind-variants";

const kbdVariants = tv({
  base: "in-data-[slot=tooltip-content]:bg-background/20 in-data-[slot=tooltip-content]:text-background dark:in-data-[slot=tooltip-content]:bg-background/10 h-5 w-fit min-w-5 gap-1 rounded-sm px-1 font-sans text-xs font-medium [&_svg:not([class*='size-'])]:size-3 pointer-events-none inline-flex select-none items-center justify-center bg-muted text-foreground",
  defaultVariants: { variant: "default" },
  variants: { variant: { default: "", outline: "border border-border" } },
});

interface KbdProps extends ComponentProps<typeof ark.kbd> {
  variant?: "default" | "outline" | null;
}

const Kbd = (props: KbdProps): JSX.Element => {
  const rest = omit(props, "variant", "class");
  return (
    <ark.kbd
      class={cn(
        kbdVariants({ variant: props.variant ?? "default" }),
        props.class,
      )}
      data-slot="kbd"
      {...rest}
    />
  );
};

const KbdGroup = (props: ComponentProps<typeof ark.kbd>): JSX.Element => {
  const rest = omit(props, "class");
  // Keep key chords in press order on RTL pages; callers may override dir.
  return (
    <ark.kbd
      class={cn("gap-1 inline-flex items-center", props.class)}
      data-slot="kbd-group"
      dir="ltr"
      {...rest}
    />
  );
};

export { Kbd, KbdGroup };
export type { KbdProps };
