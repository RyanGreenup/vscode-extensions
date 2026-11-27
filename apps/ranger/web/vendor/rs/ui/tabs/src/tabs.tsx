import type { JSX } from "@solidjs/web";

import { Tabs as ArkTabs } from "@ark-ui/solid/tabs";
import { cn } from "cn";
import { createMemo, omit } from "solid-js";
import { tv } from "tailwind-variants";

const TabsContext: typeof ArkTabs.Context = ArkTabs.Context;
const tabsRootClassName = cn(
  "gap-2 group/tabs flex data-horizontal:flex-col",
  "data-[orientation=vertical]:flex-row",
);
type TabsProps = ArkTabs.RootProps;

const Tabs = (props: TabsProps): JSX.Element => {
  const rest = omit(props, "class", "lazyMount", "unmountOnExit");
  return (
    <ArkTabs.Root
      class={cn(tabsRootClassName, props.class)}
      data-slot="tabs"
      lazyMount={props.lazyMount ?? true}
      unmountOnExit={props.unmountOnExit ?? true}
      {...rest}
    />
  );
};

const TabsRootProvider = (props: ArkTabs.RootProviderProps): JSX.Element => {
  const rest = omit(props, "class", "lazyMount", "unmountOnExit");
  return (
    <ArkTabs.RootProvider
      class={cn(tabsRootClassName, props.class)}
      data-slot="tabs"
      lazyMount={props.lazyMount ?? true}
      unmountOnExit={props.unmountOnExit ?? true}
      {...rest}
    />
  );
};

const tabsListVariants = tv({
  defaultVariants: { variant: "default" },
  slots: {
    base: "rounded-lg p-[3px] group-data-horizontal/tabs:h-8 data-[variant=line]:rounded-none group/tabs-list relative z-0 inline-flex w-fit items-center justify-center text-muted-foreground group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col",
    indicator: [
      "cn-tabs-indicator pointer-events-none absolute top-(--top) left-(--left)",
      "h-(--height) w-(--width)",
      // Zag drives the transition through these custom properties.
      "[--transition-duration:200ms] [--transition-timing-function:ease-in-out]",
      "motion-reduce:[--transition-duration:0ms]",
    ],
  },
  variants: {
    variant: {
      default: {
        base: "cn-tabs-list-variant-default bg-transparent",
        indicator: "z-0 rounded-[inherit] bg-accent",
      },
      line: {
        base: "cn-tabs-list-variant-line gap-1 bg-transparent",
        indicator: [
          "z-10 bg-foreground",
          "data-[orientation=horizontal]:top-auto data-[orientation=horizontal]:bottom-0",
          "data-[orientation=horizontal]:h-0.5 data-[orientation=vertical]:w-0.5",
        ],
      },
    },
  },
});

interface TabsListProps extends ArkTabs.ListProps {
  /** Visual style. `underline` is also accepted for the line variant. */
  variant?: "default" | "line" | "underline";
}

const TabsList = (props: TabsListProps): JSX.Element => {
  const rest = omit(props, "variant", "class", "children");
  const variant = createMemo(() =>
    props.variant === "underline" ? "line" : (props.variant ?? "default"),
  );
  const styles = createMemo(() => tabsListVariants({ variant: variant() }));
  return (
    <ArkTabs.List
      class={cn(styles().base(), props.class)}
      data-slot="tabs-list"
      data-variant={variant()}
      {...rest}
    >
      {props.children}
      <ArkTabs.Indicator
        class={styles().indicator()}
        data-slot="tab-indicator"
      />
    </ArkTabs.List>
  );
};

const TabsTrigger = (props: ArkTabs.TriggerProps): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ArkTabs.Trigger
      class={cn(
        "gap-1.5 rounded-md border border-transparent px-1.5 py-0.5 text-sm font-medium group-data-[variant=default]/tabs-list:data-active:shadow-sm group-data-[variant=line]/tabs-list:data-active:shadow-none [&_svg:not([class*='size-'])]:size-4 has-data-[icon=inline-end]:pe-1 has-data-[icon=inline-start]:ps-1 relative z-1 inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center whitespace-nowrap text-foreground/70 transition-colors hover:text-foreground focus-visible:border-ring focus-visible:outline-1 focus-visible:outline-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-[selected]:text-foreground group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start dark:text-muted-foreground dark:data-[selected]:text-foreground dark:hover:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0",
        // The selected trigger draws the indicator until Zag measures it.
        "group-data-[variant=default]/tabs-list:data-[indicator-pending]:data-[selected]:bg-accent",
        "group-data-[variant=line]/tabs-list:data-[indicator-pending]:data-[selected]:after:absolute group-data-[variant=line]/tabs-list:data-[indicator-pending]:data-[selected]:after:bg-foreground",
        "group-data-[variant=line]/tabs-list:data-[indicator-pending]:data-[selected]:data-[orientation=horizontal]:after:-inset-x-px group-data-[variant=line]/tabs-list:data-[indicator-pending]:data-[selected]:data-[orientation=horizontal]:after:-bottom-[4.5px] group-data-[variant=line]/tabs-list:data-[indicator-pending]:data-[selected]:data-[orientation=horizontal]:after:h-0.5",
        "group-data-[variant=line]/tabs-list:data-[indicator-pending]:data-[selected]:data-[orientation=vertical]:after:-inset-y-px group-data-[variant=line]/tabs-list:data-[indicator-pending]:data-[selected]:data-[orientation=vertical]:after:-left-px group-data-[variant=line]/tabs-list:data-[indicator-pending]:data-[selected]:data-[orientation=vertical]:after:w-0.5",
        props.class,
      )}
      data-slot="tabs-trigger"
      {...rest}
    />
  );
};

const TabsContent = (props: ArkTabs.ContentProps): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ArkTabs.Content
      class={cn(
        "text-sm flex-1 outline-none",
        // Draw the panel's focus outline inside its content box.
        "focus-visible:outline-3 focus-visible:outline-ring/50 focus-visible:outline-solid focus-visible:-outline-offset-3",
        props.class,
      )}
      data-slot="tabs-content"
      {...rest}
    />
  );
};

export {
  Tabs,
  TabsContent,
  TabsContext,
  TabsList,
  TabsRootProvider,
  TabsTrigger,
};
export type { TabsListProps, TabsProps };
export { useTabs, useTabsContext } from "@ark-ui/solid/tabs";
