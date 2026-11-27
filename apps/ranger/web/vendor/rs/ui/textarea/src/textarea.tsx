import type { ComponentProps, JSX } from "@solidjs/web";

import { FieldTextarea } from "@ark-ui/solid/field";
import { cn } from "cn";
import { omit } from "solid-js";

export type TextareaProps = ComponentProps<typeof FieldTextarea>;

export const Textarea = (props: TextareaProps): JSX.Element => {
  const rest = omit(props, "class");
  return (
    <FieldTextarea
      class={cn(
        "border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 disabled:bg-input/50 dark:disabled:bg-input/80 rounded-lg border bg-transparent px-2.5 py-2 text-base transition-colors focus-visible:ring-3 aria-invalid:ring-3 md:text-sm field-sizing-content flex min-h-16 w-full outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
        props.class,
      )}
      data-slot="textarea"
      {...rest}
    />
  );
};
