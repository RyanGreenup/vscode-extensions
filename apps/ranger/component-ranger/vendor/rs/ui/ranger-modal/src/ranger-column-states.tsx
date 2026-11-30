import type { JSX } from "@solidjs/web";

import { For, Show } from "solid-js";

import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "../../alert/src";
import { Button } from "../../button/src";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../../empty/src";
import { Kbd } from "../../kbd/src";
import { Skeleton } from "../../skeleton/src";
import { useRangerIcons } from "./ranger-icons";

/** The widths of the ghost rows, so the skeleton does not look like a table. */
const SKELETON_WIDTHS = [
  "70%",
  "45%",
  "60%",
  "80%",
  "50%",
  "65%",
  "40%",
  "55%",
];

interface RangerColumnSkeletonProps {
  /** How many ghost rows to draw. */
  rows: number;
}

/** Ghost rows for a column whose folder is still loading. */
const RangerColumnSkeleton = (
  props: RangerColumnSkeletonProps,
): JSX.Element => (
  <For each={SKELETON_WIDTHS.slice(0, props.rows)}>
    {(width) => (
      <div
        aria-hidden="true"
        class="flex h-7 items-center gap-2 px-2"
        data-part="column-skeleton"
      >
        <Skeleton class="size-4 shrink-0" />
        <Skeleton class="h-3.5" style={{ width }} />
      </div>
    )}
  </For>
);

interface RangerColumnErrorProps {
  message: string;
  onRetry: () => void;
}

/** A folder that failed to load, with a button that reads it again. */
const RangerColumnError = (props: RangerColumnErrorProps): JSX.Element => {
  const icons = useRangerIcons();
  return (
    <Alert class="m-1 w-auto" data-part="column-error" variant="destructive">
      {icons.error()}
      <AlertTitle>This folder did not load</AlertTitle>
      <AlertDescription data-part="column-error-message">
        {props.message}
      </AlertDescription>
      <AlertAction>
        <Button
          data-part="column-error-retry"
          onClick={() => {
            props.onRetry();
          }}
          size="xs"
          variant="outline"
        >
          Retry
        </Button>
      </AlertAction>
    </Alert>
  );
};

interface RangerColumnEmptyProps {
  /** The key that creates a note, when the data source can create one. */
  createKey: string | undefined;
}

/** A folder with nothing in it. */
const RangerColumnEmpty = (props: RangerColumnEmptyProps): JSX.Element => {
  const icons = useRangerIcons();
  return (
    <Empty class="gap-2 p-4" data-part="empty">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icons.folder()}</EmptyMedia>
        <EmptyTitle>Empty folder</EmptyTitle>
        <Show when={props.createKey}>
          {(key) => (
            <EmptyDescription>
              Press <Kbd>{key()}</Kbd> to create a note
            </EmptyDescription>
          )}
        </Show>
      </EmptyHeader>
    </Empty>
  );
};

export { RangerColumnEmpty, RangerColumnError, RangerColumnSkeleton };
