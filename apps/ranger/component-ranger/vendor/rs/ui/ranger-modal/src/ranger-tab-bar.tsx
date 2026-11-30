import type { JSX } from "@solidjs/web";
import type { Accessor } from "solid-js";

import { For, Show } from "solid-js";

import type { TabData } from "../../../ranger-modal/src";

import { tabLabel } from "../../../ranger-modal/src";
import { Button } from "../../button/src";
import { Tabs, TabsList, TabsTrigger } from "../../tabs/src";
import { ownTabKeys } from "./keys";
import { useRangerIcons } from "./ranger-icons";

interface RangerTabBarProps {
  activeTabIndex: Accessor<number>;
  /** Shows the bar with one tab too. It normally appears with the second. */
  alwaysShow: boolean;
  onActivate: (index: number) => void;
  onClose: (index: number) => void;
  onNewTab: () => void;
  /** The name of a tab that sits at the root. */
  rootLabel: string;
  tabs: Accessor<TabData[]>;
}

/**
 * The tab strip. Each tab keeps its own place in the tree.
 *
 * The controller holds the tabs, so the strip is controlled: it shows the
 * active tab and reports the tab a person picks. A tab is known by its index.
 */
const RangerTabBar = (props: RangerTabBarProps): JSX.Element => {
  const icons = useRangerIcons();
  return (
    <Show when={props.tabs().length > 1 || props.alwaysShow}>
      <Tabs
        class="shrink-0 gap-0 border-b px-2 py-1"
        data-part="tabbar"
        onKeyDown={ownTabKeys}
        onValueChange={(details) => {
          props.onActivate(Number(details.value));
        }}
        value={String(props.activeTabIndex())}
      >
        <TabsList aria-label="Tabs" class="justify-start gap-1">
          <For each={props.tabs()}>
            {(tab, index) => (
              <span
                class="flex h-full items-center"
                data-active={
                  index() === props.activeTabIndex() ? "" : undefined
                }
                data-part="tab"
                role="presentation"
              >
                <TabsTrigger
                  class="max-w-40 flex-none"
                  data-part="tab-button"
                  value={String(index())}
                >
                  <span class="truncate" data-part="tab-name">
                    {tabLabel(tab) ?? props.rootLabel}
                  </span>
                </TabsTrigger>
                <Show when={props.tabs().length > 1}>
                  <Button
                    aria-label={`Close tab ${index() + 1}`}
                    class="relative z-1 text-muted-foreground"
                    data-part="tab-close"
                    onClick={() => {
                      props.onClose(index());
                    }}
                    size="icon-xs"
                    variant="ghost"
                  >
                    {icons.tabClose()}
                  </Button>
                </Show>
              </span>
            )}
          </For>
          <Button
            aria-label="New tab"
            class="relative z-1 text-muted-foreground"
            data-part="tab-new"
            onClick={() => {
              props.onNewTab();
            }}
            size="icon-xs"
            title="New tab"
            variant="ghost"
          >
            {icons.tab()}
          </Button>
        </TabsList>
      </Tabs>
    </Show>
  );
};

export { RangerTabBar };
