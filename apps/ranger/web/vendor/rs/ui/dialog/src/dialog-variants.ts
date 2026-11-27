import { tv } from "tailwind-variants";

const dialogOverlayVariants = tv({
  base: "data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 bg-black/10 duration-100 supports-backdrop-filter:backdrop-blur-xs fixed inset-0 isolate z-50",
});

const dialogContentVariants = tv({
  base: "bg-popover text-popover-foreground data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 data-closed:zoom-out-95 data-open:zoom-in-95 ring-foreground/10 grid gap-4 rounded-xl p-4 text-sm ring-1 duration-100 sm:max-w-sm relative z-50 row-start-2 min-h-min w-full max-w-full outline-none",
  defaultVariants: { size: "md" },
  variants: {
    bottomStickOnMobile: {
      true: [
        "max-sm:max-h-[calc(100svh-3rem)] max-sm:max-w-none",
        "max-sm:rounded-none max-sm:rounded-t-2xl max-sm:border-x-0 max-sm:border-t max-sm:border-b-0",
        // Fade a parent underneath a nested dialog.
        "max-sm:opacity-[calc(1-min(var(--nested-layer-count),1))]",
        "max-sm:data-[state=closed]:slide-out-to-bottom-5 max-sm:data-[state=open]:slide-in-from-bottom-5",
        "max-sm:data-[state=closed]:zoom-out-100 max-sm:data-[state=open]:zoom-in-100",
      ],
    },
    size: {
      "2xl": "sm:max-w-3xl",
      "3xl": "sm:max-w-4xl",
      "4xl": "sm:max-w-5xl",
      "5xl": "sm:max-w-6xl",
      "6xl": "sm:max-w-7xl",
      fullscreen: "size-full max-w-none sm:max-w-none",
      lg: "sm:max-w-xl",
      md: "sm:max-w-lg",
      sm: "sm:max-w-md",
      xl: "sm:max-w-2xl",
    },
  },
});

export { dialogContentVariants, dialogOverlayVariants };
