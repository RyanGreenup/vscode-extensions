import type { HTMLArkProps } from "@ark-ui/solid/factory";
import type { JSX } from "@solidjs/web";

import { ark } from "@ark-ui/solid/factory";
import ChevronRightIcon from "@lucide/solid/icons/chevron-right";
import MoreHorizontalIcon from "@lucide/solid/icons/ellipsis";
import { cn } from "cn";
import { Show, children, omit } from "solid-js";

interface BreadcrumbProps extends HTMLArkProps<"nav"> {
  /**
   * Accessible label for the breadcrumb navigation landmark.
   *
   * @default "breadcrumb"
   */
  "aria-label"?: string;
}
const Breadcrumb = (props: BreadcrumbProps): JSX.Element => {
  const rest = omit(props, "aria-label", "class");
  return (
    <ark.nav
      aria-label={props["aria-label"] ?? "breadcrumb"}
      class={cn("cn-breadcrumb", props.class)}
      data-slot="breadcrumb"
      {...rest}
    />
  );
};
const BreadcrumbList = (props: HTMLArkProps<"ol">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.ol
      class={cn(
        "text-muted-foreground gap-1.5 text-sm wrap-break-word flex flex-wrap items-center",
        props.class,
      )}
      data-slot="breadcrumb-list"
      {...rest}
    />
  );
};
const BreadcrumbItem = (props: HTMLArkProps<"li">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.li
      class={cn("gap-1 inline-flex items-center", props.class)}
      data-slot="breadcrumb-item"
      {...rest}
    />
  );
};
const BreadcrumbLink = (props: HTMLArkProps<"a">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.a
      class={cn("hover:text-foreground transition-colors", props.class)}
      data-slot="breadcrumb-link"
      {...rest}
    />
  );
};
const BreadcrumbPage = (props: HTMLArkProps<"span">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.span
      aria-current="page"
      aria-disabled="true"
      class={cn("text-foreground font-normal", props.class)}
      data-slot="breadcrumb-page"
      // A current-page link has no destination and must remain non-interactive.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="link"
      {...rest}
    />
  );
};
const BreadcrumbSeparator = (props: HTMLArkProps<"li">): JSX.Element => {
  const rest = omit(props, "children", "class");
  const content = children(() => props.children);
  return (
    <ark.li
      aria-hidden="true"
      class={cn("[&>svg]:size-3.5", props.class)}
      data-slot="breadcrumb-separator"
      role="presentation"
      {...rest}
    >
      <Show
        when={content()}
        fallback={<ChevronRightIcon class="cn-rtl-flip rtl:rotate-180" />}
      >
        {content()}
      </Show>
    </ark.li>
  );
};
const BreadcrumbEllipsis = (props: HTMLArkProps<"span">): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <ark.span
      aria-hidden="true"
      class={cn(
        "size-5 [&>svg]:size-4 flex items-center justify-center",
        props.class,
      )}
      data-slot="breadcrumb-ellipsis"
      role="presentation"
      {...rest}
    >
      <MoreHorizontalIcon />
      <span class="sr-only">More</span>
    </ark.span>
  );
};

export {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
  type BreadcrumbProps,
};
