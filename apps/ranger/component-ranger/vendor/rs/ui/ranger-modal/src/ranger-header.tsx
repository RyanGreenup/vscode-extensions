import type { JSX } from "@solidjs/web";

import { For, Show } from "solid-js";

import { useRanger } from "../../../ranger-modal/src";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "../../breadcrumb/src";
import { Button } from "../../button/src";
import { useRangerView } from "./ranger-view";

const CRUMB_CLASS =
  "h-5 px-1 font-mono font-normal text-muted-foreground aria-[current]:font-medium aria-[current]:text-foreground";

/**
 * The trail to the active column. The index of a crumb is the depth of its
 * column, and the last crumb is the active column.
 */
const RangerBreadcrumb = (): JSX.Element => {
  const ranger = useRanger();
  const view = useRangerView();
  return (
    <Breadcrumb
      aria-label="Breadcrumb"
      class="min-w-0 flex-1 overflow-hidden"
      data-part="breadcrumb"
    >
      <BreadcrumbList class="flex-nowrap gap-0.5 text-xs sm:gap-0.5">
        {/* Keyed by id: a reload hands back new objects for the same folders */}
        <For each={view.crumbPath} keyed={(segment) => segment.id}>
          {(segment, index) => (
            <>
              <Show when={index() > 0}>
                <BreadcrumbSeparator class="opacity-50">/</BreadcrumbSeparator>
              </Show>
              <BreadcrumbItem>
                <Button
                  aria-current={
                    index() === view.crumbPath.length - 1
                      ? "location"
                      : undefined
                  }
                  class={CRUMB_CLASS}
                  data-active={
                    index() === view.crumbPath.length - 1 ? "" : undefined
                  }
                  data-part="breadcrumb-item"
                  onClick={() => {
                    ranger.activateDepth(index());
                  }}
                  size="xs"
                  variant="ghost"
                >
                  {segment().name}
                </Button>
              </BreadcrumbItem>
            </>
          )}
        </For>
      </BreadcrumbList>
    </Breadcrumb>
  );
};

/** The title, the button that goes up, the breadcrumb and the close button. */
const RangerHeader = (): JSX.Element => {
  const ranger = useRanger();
  const view = useRangerView();
  const { icons } = view;
  return (
    <div
      class="flex h-11 shrink-0 items-center gap-2 border-b px-3"
      data-part="header"
    >
      <div class="flex items-center gap-1.5 font-medium" data-part="title">
        {icons.folder()}
        <span>{view.title}</span>
      </div>
      <Button
        aria-label="Up one level"
        data-part="back"
        disabled={ranger.tab().activeDepth === 0}
        onClick={() => {
          ranger.ascend();
        }}
        size="icon-sm"
        title="Up one level"
        variant="ghost"
      >
        {icons.back()}
      </Button>
      <RangerBreadcrumb />
      <Button
        aria-label="Close"
        data-part="close"
        onClick={() => {
          ranger.close();
        }}
        size="icon-sm"
        title="Close (Esc)"
        variant="ghost"
      >
        {icons.close()}
      </Button>
    </div>
  );
};

export { RangerHeader };
