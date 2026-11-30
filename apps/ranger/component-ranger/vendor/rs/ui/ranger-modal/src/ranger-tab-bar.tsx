import type { JSX } from "@solidjs/web";

import { For, Show } from "solid-js";

import type { TabData } from "../../../ranger-modal/src";

import { tabLabel, useRanger } from "../../../ranger-modal/src";
import { Button } from "../../button/src";
import { Tabs, TabsList, TabsTrigger } from "../../tabs/src";
import { ownTabKeys } from "./keys";
import { useRangerView } from "./ranger-view";

/**
 * The tab strip. Each tab keeps its own place in the tree. It appears with
 * the second tab, or with one tab too under `alwaysShowTabs`, and never
 * while tabs are off.
 *
 * The controller holds the tabs, so the strip is controlled: it shows the
 * active tab and reports the tab a person picks. A tab is known by its index.
 */
const RangerTabBar = (): JSX.Element => {
  const ranger = useRanger();
  const view = useRangerView();
  const { icons } = view;
  const tabs = (): TabData[] => ranger.state.tabs;
  return (
    <Show
      when={ranger.tabsEnabled && (tabs().length > 1 || view.alwaysShowTabs)}
    >
      <Tabs
        class="shrink-0 gap-0 border-b px-2 py-1"
        data-part="tabbar"
        onKeyDown={ownTabKeys}
        onValueChange={(details) => {
          ranger.activateTab(Number(details.value));
        }}
        value={String(ranger.state.activeTabIndex)}
      >
        <TabsList aria-label="Tabs" class="justify-start gap-1">
          <For each={tabs()}>
            {(tab, index) => (
              <span
                class="flex h-full items-center"
                data-active={
                  index() === ranger.state.activeTabIndex ? "" : undefined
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
                    {tabLabel(tab) ?? view.title}
                  </span>
                </TabsTrigger>
                <Show when={tabs().length > 1}>
                  <Button
                    aria-label={`Close tab ${index() + 1}`}
                    class="relative z-1 text-muted-foreground"
                    data-part="tab-close"
                    onClick={() => {
                      ranger.closeTab(index());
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
              ranger.newTab();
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
