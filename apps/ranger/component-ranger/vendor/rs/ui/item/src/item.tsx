import type { HTMLArkProps } from "@ark-ui/solid/factory";
import type { ComponentProps, JSX } from "@solidjs/web";
import type { VariantProps } from "tailwind-variants";

import { ark } from "@ark-ui/solid/factory";
import { cn } from "cn";
import { createContext, omit, useContext } from "solid-js";
import { tv } from "tailwind-variants";

import { Separator } from "../../separator/src";

// Whether a part sits in an `ItemGroup`, whose list needs list items.
const ItemGroupContext = createContext(false);
const ItemGroup = (props: HTMLArkProps<"div">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ItemGroupContext value={true}>
      <ark.div
        class={cn(
          "gap-4 has-data-[size=sm]:gap-2.5 has-data-[size=xs]:gap-2 group/item-group flex w-full flex-col",
          props.class,
        )}
        data-slot="item-group"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Ark's polymorphic div keeps the public asChild contract.
        role="list"
        {...rest}
      />
    </ItemGroupContext>
  );
};
const ItemSeparator = (
  props: ComponentProps<typeof Separator>,
): JSX.Element => {
  const rest = omit(props, "class");
  const inGroup = useContext(ItemGroupContext);
  return (
    <Separator
      // In a group the rows are already separate list items, so the line
      // is only drawn: a separator can't be a child of a list.
      aria-hidden={inGroup ? "true" : undefined}
      class={cn("my-2", props.class)}
      data-slot="item-separator"
      orientation="horizontal"
      {...rest}
    />
  );
};
const itemVariants = tv({
  base: "[a]:hover:bg-muted rounded-lg border text-sm group/item flex w-full flex-wrap items-center outline-none transition-colors duration-100 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 [a]:transition-colors",
  defaultVariants: {
    size: "default",
    variant: "default",
  },
  variants: {
    // `default` and `sm` share their padding on purpose: these are the values
    // of the upstream shadcn "nova" style, whose default row is already
    // compact. `sm` still differs through `data-size`, which tightens the
    // group gap and shrinks image media.
    size: {
      default: "gap-2.5 px-3 py-2.5",
      sm: "gap-2.5 px-3 py-2.5",
      xs: "gap-2 px-2.5 py-2 in-data-[slot=dropdown-menu-content]:p-0",
    },
    variant: {
      default: "border-transparent",
      muted: "bg-muted/50 border-transparent",
      outline: "border-border",
    },
  },
});
interface ItemProps
  extends HTMLArkProps<"div">, VariantProps<typeof itemVariants> {}
const Item = (props: ItemProps): JSX.Element => {
  // `asChild` and `render` stay in `rest` so they reach `ark.div` untouched
  const rest = omit(props, "variant", "size", "class");
  const inGroup = useContext(ItemGroupContext);
  const isListItem = (): boolean =>
    inGroup &&
    // oxlint-disable-next-line typescript/no-deprecated -- Ark still supports `asChild`, so a row rendered through it counts too.
    props.asChild === undefined &&
    props.render === undefined;
  return (
    // What a row holds isn't in the group's list, such as the items of a
    // menu opened from it.
    <ItemGroupContext value={false}>
      <ark.div
        class={cn(
          itemVariants({
            size: props.size ?? "default",
            variant: props.variant ?? "default",
          }),
          props.class,
        )}
        data-size={props.size ?? "default"}
        data-slot="item"
        data-variant={props.variant ?? "default"}
        // A row in a group is one of its list items. A row rendered through
        // `asChild` or `render`, such as a link, keeps its own role, so its
        // list item is an element around it.
        role={isListItem() ? "listitem" : undefined}
        {...rest}
      />
    </ItemGroupContext>
  );
};
const itemMediaVariants = tv({
  base: "gap-2 group-has-data-[slot=item-description]/item:translate-y-0.5 group-has-data-[slot=item-description]/item:self-start flex shrink-0 items-center justify-center [&_svg]:pointer-events-none",
  defaultVariants: {
    variant: "default",
  },
  variants: {
    variant: {
      default: "bg-transparent",
      icon: "[&_svg:not([class*='size-'])]:size-4",
      image:
        "size-10 overflow-hidden rounded-sm group-data-[size=sm]/item:size-8 group-data-[size=xs]/item:size-6 [&_img]:size-full [&_img]:object-cover",
    },
  },
});
interface ItemMediaProps
  extends HTMLArkProps<"div">, VariantProps<typeof itemMediaVariants> {}
const ItemMedia = (props: ItemMediaProps): JSX.Element => {
  const rest = omit(props, "variant", "class");
  return (
    <ark.div
      class={cn(
        itemMediaVariants({
          variant: props.variant ?? "default",
        }),
        props.class,
      )}
      data-slot="item-media"
      data-variant={props.variant ?? "default"}
      {...rest}
    />
  );
};
const ItemContent = (props: HTMLArkProps<"div">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn(
        "gap-1 group-data-[size=xs]/item:gap-0 flex flex-1 flex-col [&+[data-slot=item-content]]:flex-none",
        props.class,
      )}
      data-slot="item-content"
      {...rest}
    />
  );
};
const ItemTitle = (props: HTMLArkProps<"div">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn(
        "gap-2 text-sm leading-snug font-medium underline-offset-4 line-clamp-1 flex w-fit items-center",
        props.class,
      )}
      data-slot="item-title"
      {...rest}
    />
  );
};
const ItemDescription = (props: HTMLArkProps<"p">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.p
      class={cn(
        "text-muted-foreground text-start text-sm leading-normal group-data-[size=xs]/item:text-xs line-clamp-2 font-normal [&>a:hover]:text-primary [&>a]:underline [&>a]:underline-offset-4",
        props.class,
      )}
      data-slot="item-description"
      {...rest}
    />
  );
};
const ItemActions = (props: HTMLArkProps<"div">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn("gap-2 flex items-center", props.class)}
      data-slot="item-actions"
      {...rest}
    />
  );
};
const ItemHeader = (props: HTMLArkProps<"div">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn(
        "gap-2 flex basis-full items-center justify-between",
        props.class,
      )}
      data-slot="item-header"
      {...rest}
    />
  );
};
const ItemFooter = (props: HTMLArkProps<"div">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn(
        "gap-2 flex basis-full items-center justify-between",
        props.class,
      )}
      data-slot="item-footer"
      {...rest}
    />
  );
};

export {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemHeader,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
  itemMediaVariants,
  itemVariants,
};
export type { ItemProps, ItemMediaProps };
