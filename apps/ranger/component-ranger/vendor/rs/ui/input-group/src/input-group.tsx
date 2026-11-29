import type { ComponentProps, JSX } from "@solidjs/web";
import type { VariantProps } from "tailwind-variants";

import { ark } from "@ark-ui/solid/factory";
import { cn } from "cn";
import { createContext, omit, useContext } from "solid-js";
import { tv } from "tailwind-variants";

import { Button } from "../../button/src";
import { Input } from "../../input/src";
import { Textarea } from "../../textarea/src";

const inputGroupVariants = tv({
  base: "group/input-group border-input dark:bg-input/30 has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50 has-[[data-slot][aria-invalid=true]]:ring-destructive/20 has-[[data-slot][aria-invalid=true]]:border-destructive dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40 has-disabled:bg-input/50 dark:has-disabled:bg-input/80 h-8 rounded-lg border transition-colors in-data-[slot=combobox-content]:focus-within:border-inherit in-data-[slot=combobox-content]:focus-within:ring-0 has-disabled:opacity-50 has-[[data-slot=input-group-control]:focus-visible]:ring-3 has-[[data-slot][aria-invalid=true]]:ring-3 has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>[data-align=block-end]]:[&>input]:pt-3 has-[>[data-align=block-start]]:[&>input]:pb-3 has-[>[data-align=inline-end]]:[&>input]:pe-1.5 has-[>[data-align=inline-start]]:[&>input]:ps-1.5 relative flex w-full min-w-0 items-center outline-none has-[>textarea]:h-auto",
  defaultVariants: {
    size: "md",
  },
  variants: {
    size: {
      lg: "h-9",
      md: "",
      sm: "h-7",
    },
  },
});

const inputGroupAddonVariants = tv({
  base: "text-muted-foreground h-auto gap-2 py-1.5 text-sm font-medium group-data-[disabled=true]/input-group:opacity-50 [&>kbd]:rounded-[calc(var(--radius)-5px)] [&>svg:not([class*='size-'])]:size-4 flex cursor-text select-none items-center justify-center",
  defaultVariants: {
    align: "inline-start",
  },
  variants: {
    /**
     * Where it sits in the group: `inline-start` or `inline-end` beside the
     * input, `block-start` or `block-end` above or below it.
     */
    align: {
      "block-end":
        "px-2.5 pb-2 group-has-[>input]/input-group:pb-2 [.border-t]:pt-2 order-last w-full justify-start",
      "block-start":
        "px-2.5 pt-2 group-has-[>input]/input-group:pt-2 [.border-b]:pb-2 order-first w-full justify-start",
      "inline-end":
        "pe-2 has-[>button]:me-[-0.3rem] has-[>kbd]:me-[-0.15rem] order-last",
      "inline-start":
        "ps-2 has-[>button]:ms-[-0.3rem] has-[>kbd]:ms-[-0.15rem] order-first",
    },
  },
});

const inputGroupButtonVariants = tv({
  base: "gap-2 text-sm flex items-center shadow-none",
  defaultVariants: {
    size: "xs",
  },
  variants: {
    size: {
      "icon-sm": "size-8 p-0 has-[>svg]:p-0",
      "icon-xs": "size-6 rounded-[calc(var(--radius)-3px)] p-0 has-[>svg]:p-0",
      sm: "",
      xs: "h-6 gap-1 rounded-[calc(var(--radius)-3px)] px-1.5 [&>svg:not([class*='size-'])]:size-3.5",
    },
  },
});

type InputGroupSize = NonNullable<
  VariantProps<typeof inputGroupVariants>["size"]
>;

/** The group's `size`, which its `InputGroupInput` takes unless given one. */
const InputGroupSizeContext = createContext<{
  readonly size: InputGroupSize;
}>();

/**
 * Moves focus to the group's control when its addon is clicked, as a label
 * would. A click on a button inside the addon is left to the button.
 */
const focusControl = (event: {
  readonly currentTarget: HTMLElement;
  readonly target: EventTarget | null;
}): void => {
  if (
    event.target instanceof Element &&
    event.target.closest("button") !== null
  ) {
    return;
  }
  // The group's control, a textarea included; a plain input when the
  // control carries no slot.
  const group = event.currentTarget.parentElement;
  const control =
    group?.querySelector<HTMLElement>("[data-slot=input-group-control]") ??
    group?.querySelector("input");
  control?.focus();
};

export interface InputGroupProps
  extends
    ComponentProps<typeof ark.div>,
    VariantProps<typeof inputGroupVariants> {}

export interface InputGroupAddonProps
  extends
    ComponentProps<typeof ark.div>,
    VariantProps<typeof inputGroupAddonVariants> {}

export interface InputGroupButtonProps
  extends
    Omit<ComponentProps<typeof Button>, "size">,
    VariantProps<typeof inputGroupButtonVariants> {}

export type InputGroupTextProps = ComponentProps<typeof ark.span>;

export type InputGroupInputProps = ComponentProps<typeof Input>;

export type InputGroupTextareaProps = ComponentProps<typeof Textarea>;

export const InputGroup = (props: InputGroupProps): JSX.Element => {
  const rest = omit(props, "size", "class");
  return (
    <InputGroupSizeContext
      value={{
        get size() {
          return props.size ?? "md";
        },
      }}
    >
      <ark.div
        class={cn(
          inputGroupVariants({ size: props.size ?? "md" }),
          props.class,
        )}
        data-size={props.size ?? "md"}
        data-slot="input-group"
        // A `fieldset` cannot be a flex row in every browser, and it would
        // disable the controls of a group that only looks disabled
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        {...rest}
      />
    </InputGroupSizeContext>
  );
};

export const InputGroupAddon = (props: InputGroupAddonProps): JSX.Element => {
  const rest = omit(props, "class", "align");
  return (
    <ark.div
      class={cn(
        inputGroupAddonVariants({ align: props.align ?? "inline-start" }),
        props.class,
      )}
      data-align={props.align ?? "inline-start"}
      data-slot="input-group-addon"
      onClick={focusControl}
      // An addon holds text, icons and buttons, which a `fieldset` would
      // wrap in a block box
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      {...rest}
    />
  );
};

export const InputGroupButton = (props: InputGroupButtonProps): JSX.Element => {
  const rest = omit(props, "class", "type", "variant", "size");
  return (
    <Button
      class={cn(
        inputGroupButtonVariants({ size: props.size ?? "xs" }),
        props.class,
      )}
      data-size={props.size ?? "xs"}
      data-slot="input-group-button"
      type={props.type ?? "button"}
      variant={props.variant ?? "ghost"}
      {...rest}
    />
  );
};

export const InputGroupText = (props: InputGroupTextProps): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.span
      class={cn(
        "text-muted-foreground gap-2 text-sm [&_svg:not([class*='size-'])]:size-4 flex items-center [&_svg]:pointer-events-none",
        props.class,
      )}
      data-slot="input-group-text"
      {...rest}
    />
  );
};

export const InputGroupInput = (props: InputGroupInputProps): JSX.Element => {
  const rest = omit(props, "class", "size");
  const group = useContext(InputGroupSizeContext);
  return (
    <Input
      class={cn(
        "rounded-none border-0 bg-transparent shadow-none ring-0 focus-visible:ring-0 disabled:bg-transparent aria-invalid:ring-0 dark:bg-transparent dark:disabled:bg-transparent flex-1",
        props.class,
      )}
      data-slot="input-group-control"
      size={props.size ?? group?.size ?? "md"}
      {...rest}
    />
  );
};

export const InputGroupTextarea = (
  props: InputGroupTextareaProps,
): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <Textarea
      class={cn(
        "rounded-none border-0 bg-transparent py-2 shadow-none ring-0 focus-visible:ring-0 disabled:bg-transparent aria-invalid:ring-0 dark:bg-transparent dark:disabled:bg-transparent flex-1 resize-none",
        props.class,
      )}
      data-slot="input-group-control"
      {...rest}
    />
  );
};
