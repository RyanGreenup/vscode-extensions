import type { JSX } from "@solidjs/web";

import {
  ScrollArea as ArkScrollArea,
  useScrollAreaContext,
} from "@ark-ui/solid/scroll-area";
import { cn } from "cn";
import { omit } from "solid-js";
import { tv } from "tailwind-variants";

type ScrollAreaProps = ArkScrollArea.RootProps & {
  /** Fades the vertical edges that can still be scrolled towards. */
  scrollFade?: boolean;
  /**
   * Receives the element that scrolls. The root does not scroll, so code
   * that drives the scroll position from outside needs this one.
   */
  viewportRef?: (element: HTMLDivElement) => void;
};
type ScrollAreaScrollbarProps = ArkScrollArea.ScrollbarProps;

const useScrollArea: typeof useScrollAreaContext = useScrollAreaContext;

const scrollAreaVariants = tv({
  base: [
    "h-full min-h-0 rounded-[inherit] outline-none scrollbar-none",
    // Keep the focus outline inside the clipped root.
    "focus-visible:outline-3 focus-visible:outline-ring/50 focus-visible:outline-solid focus-visible:-outline-offset-3",
  ],
  defaultVariants: { scrollFade: false },
  variants: {
    scrollFade: {
      true: [
        "data-overflow-y:not-data-at-top:mask-t-from-[calc(100%-var(--fade-size))]",
        "data-overflow-y:not-data-at-bottom:mask-b-from-[calc(100%-var(--fade-size))]",
        "transition-shadow motion-reduce:transition-none!",
      ],
    },
  },
});

const ScrollAreaViewport = (
  props: ArkScrollArea.ViewportProps,
): JSX.Element => {
  const scrollArea = useScrollAreaContext();
  // One-axis overflow also needs a keyboard-accessible viewport.
  return (
    <ArkScrollArea.Viewport
      tabindex={
        scrollArea().hasOverflowX || scrollArea().hasOverflowY ? 0 : undefined
      }
      {...props}
    />
  );
};

const ScrollAreaScrollbar = (props: ScrollAreaScrollbarProps): JSX.Element => {
  const rest = omit(props, "class");
  const vertical = (): boolean => props.orientation !== "horizontal";
  return (
    <ArkScrollArea.Scrollbar
      class={cn(
        "data-horizontal:h-2.5 data-horizontal:flex-col data-horizontal:border-t data-horizontal:border-t-transparent data-vertical:h-full data-vertical:w-2.5 data-vertical:border-s data-vertical:border-s-transparent group/scrollbar flex touch-none select-none bg-transparent",
        "opacity-0 transition-opacity delay-300",
        "data-hover:opacity-100 data-hover:delay-0 data-hover:duration-100",
        "data-scrolling:opacity-100 data-scrolling:delay-0 data-scrolling:duration-100",
        vertical()
          ? "w-2 flex-col data-[orientation=vertical]:in-[[data-slot=scroll-area]:not([data-overflow-y])]:hidden"
          : "h-2 data-[orientation=horizontal]:in-[[data-slot=scroll-area]:not([data-overflow-x])]:hidden",
        "motion-reduce:transition-none!",
        props.class,
      )}
      data-slot="scroll-area-scrollbar"
      {...rest}
    >
      <ArkScrollArea.Thumb
        class={cn(
          "relative shrink-0 rounded-full bg-foreground/8",
          "transition-[width,height,background-color] duration-150 ease-out",
          "group-hover/scrollbar:bg-foreground/12 data-hover:bg-foreground/12",
          vertical()
            ? "mx-auto my-0.5 w-1 group-hover/scrollbar:w-1.5 data-hover:w-1.5"
            : "mx-0.5 my-auto h-1 group-hover/scrollbar:h-1.5 data-hover:h-1.5",
          "motion-reduce:transition-none!",
        )}
        data-slot="scroll-area-thumb"
      />
    </ArkScrollArea.Scrollbar>
  );
};
const ScrollArea = (props: ScrollAreaProps): JSX.Element => {
  const rest = omit(props, "scrollFade", "viewportRef", "class", "children");
  return (
    <ArkScrollArea.Root
      class={cn(
        "cn-scroll-area relative flex size-full min-h-0 flex-col overflow-hidden [--fade-size:1.5rem]",
        props.class,
      )}
      data-slot="scroll-area"
      {...rest}
    >
      <ScrollAreaViewport
        class={cn(
          "cn-scroll-area-viewport",
          scrollAreaVariants({ scrollFade: props.scrollFade ?? false }),
        )}
        data-slot="scroll-area-viewport"
        ref={(element: HTMLDivElement) => props.viewportRef?.(element)}
      >
        <ArkScrollArea.Content data-slot="scroll-area-content">
          {props.children}
        </ArkScrollArea.Content>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar orientation="vertical" />
      <ScrollAreaScrollbar orientation="horizontal" />
      <ArkScrollArea.Corner data-slot="scroll-area-corner" />
    </ArkScrollArea.Root>
  );
};

export { ScrollArea, ScrollAreaScrollbar, useScrollArea };
export type { ScrollAreaProps, ScrollAreaScrollbarProps };
