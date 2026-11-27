import type { ComponentProps, JSX } from "@solidjs/web";

import { ark } from "@ark-ui/solid/factory";
import { cn } from "cn";
import { omit } from "solid-js";

interface DataListProps extends ComponentProps<typeof ark.dl> {
  /**
   * Layout of each item. The list itself is always stacked.
   * `horizontal` places label and value in a row.
   * `vertical` stacks label above value.
   *
   * @default "horizontal"
   */
  orientation?: "horizontal" | "vertical";
}
const DataList = (props: DataListProps): JSX.Element => {
  const rest = omit(props, "orientation", "class", "children");
  return (
    <ark.dl
      class={cn(
        "group/data-list",
        "flex flex-col gap-1",
        "text-sm",
        props.class,
      )}
      data-orientation={props.orientation ?? "horizontal"}
      data-slot="data-list"
      {...rest}
    >
      {props.children}
    </ark.dl>
  );
};
const DataListItem = (props: ComponentProps<typeof ark.div>): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.div
      class={cn(
        "flex gap-4 py-2",
        "group-data-[orientation=horizontal]/data-list:flex-row group-data-[orientation=horizontal]/data-list:items-center",
        "group-data-[orientation=vertical]/data-list:flex-col group-data-[orientation=vertical]/data-list:gap-1",
        props.class,
      )}
      data-slot="data-list-item"
      {...rest}
    />
  );
};
const DataListItemLabel = (
  props: ComponentProps<typeof ark.dt>,
): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.dt
      class={cn(
        "min-w-24 shrink-0",
        "font-medium text-muted-foreground",
        "group-data-[orientation=vertical]/data-list:min-w-0",
        props.class,
      )}
      data-slot="data-list-item-label"
      {...rest}
    />
  );
};
const DataListItemValue = (
  props: ComponentProps<typeof ark.dd>,
): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.dd
      class={cn("flex-1", "text-foreground", props.class)}
      data-slot="data-list-item-value"
      {...rest}
    />
  );
};

export {
  DataList,
  DataListItem,
  DataListItemLabel,
  DataListItemValue,
  type DataListProps,
};
