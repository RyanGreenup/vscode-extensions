import type { JSX } from "@solidjs/web";

import { For, Show } from "solid-js";

import type { VaultFolder } from "../../../ranger-modal/src";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "../../breadcrumb/src";
import { Button } from "../../button/src";
import { useRangerIcons } from "./ranger-icons";

interface RangerHeaderProps {
  canBack: boolean;
  onBack: () => void;
  onClose: () => void;
  /**
   * Goes to a column. The index of a crumb is the depth of its column, and
   * the last crumb is the active column.
   */
  onNavigate: (index: number) => void;
  path: VaultFolder[];
  title: string;
}

const CRUMB_CLASS =
  "h-5 px-1 font-mono font-normal text-muted-foreground aria-[current]:font-medium aria-[current]:text-foreground";

const RangerBreadcrumb = (
  props: Pick<RangerHeaderProps, "onNavigate" | "path">,
): JSX.Element => (
  <Breadcrumb
    aria-label="Breadcrumb"
    class="min-w-0 flex-1 overflow-hidden"
    data-part="breadcrumb"
  >
    <BreadcrumbList class="flex-nowrap gap-0.5 text-xs sm:gap-0.5">
      {/* Keyed by id: a reload hands back new objects for the same folders */}
      <For each={props.path} keyed={(segment) => segment.id}>
        {(segment, index) => (
          <>
            <Show when={index() > 0}>
              <BreadcrumbSeparator class="opacity-50">/</BreadcrumbSeparator>
            </Show>
            <BreadcrumbItem>
              <Button
                aria-current={
                  index() === props.path.length - 1 ? "location" : undefined
                }
                class={CRUMB_CLASS}
                data-active={index() === props.path.length - 1 ? "" : undefined}
                data-part="breadcrumb-item"
                onClick={() => {
                  props.onNavigate(index());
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

/** The title, the button that goes up, the breadcrumb and the close button. */
const RangerHeader = (props: RangerHeaderProps): JSX.Element => {
  const icons = useRangerIcons();
  return (
    <div
      class="flex h-11 shrink-0 items-center gap-2 border-b px-3"
      data-part="header"
    >
      <div class="flex items-center gap-1.5 font-medium" data-part="title">
        {icons.folder()}
        <span>{props.title}</span>
      </div>
      <Button
        aria-label="Up one level"
        data-part="back"
        disabled={!props.canBack}
        onClick={() => {
          props.onBack();
        }}
        size="icon-sm"
        title="Up one level"
        variant="ghost"
      >
        {icons.back()}
      </Button>
      <RangerBreadcrumb onNavigate={props.onNavigate} path={props.path} />
      <Button
        aria-label="Close"
        data-part="close"
        onClick={() => {
          props.onClose();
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
