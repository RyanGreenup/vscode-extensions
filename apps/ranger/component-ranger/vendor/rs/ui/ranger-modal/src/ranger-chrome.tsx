import type { JSX } from "@solidjs/web";

import { Show } from "solid-js";

import type { VaultFolder } from "../../../ranger-modal/src";
import type { RangerIcons } from "./ranger-icons";

import { useRanger } from "../../../ranger-modal/src";
import { RangerFilterBar } from "./ranger-filter-bar";
import { RangerHeader } from "./ranger-header";
import { RangerTabBar } from "./ranger-tab-bar";

interface RangerChromeProps {
  alwaysShowTabs: boolean;
  icons: RangerIcons;
  onClose: () => void;
  /** The root crumb, then the folders down to the active column. */
  path: VaultFolder[];
  title: string;
}

/** What sits above the columns: the header, the tabs and the filter. */
const RangerChrome = (props: RangerChromeProps): JSX.Element => {
  const ranger = useRanger();
  return (
    <>
      <RangerHeader
        canBack={ranger.tab().activeDepth > 0}
        icons={props.icons}
        onBack={ranger.ascend}
        onClose={props.onClose}
        onNavigate={ranger.activateDepth}
        path={props.path}
        title={props.title}
      />
      <Show when={ranger.tabsEnabled}>
        <RangerTabBar
          activeTabIndex={() => ranger.state.activeTabIndex}
          alwaysShow={props.alwaysShowTabs}
          icons={props.icons}
          onActivate={ranger.activateTab}
          onClose={(index) => {
            ranger.closeTab(index);
          }}
          onNewTab={ranger.newTab}
          rootLabel={props.title}
          tabs={() => ranger.state.tabs}
        />
      </Show>
      <RangerFilterBar
        cycleSortKey={ranger.cycleSortKey}
        filter={() => ranger.tab().filter}
        filterKey={ranger.keymap.filter ?? undefined}
        filterRef={(element) => {
          ranger.elements.filter = element;
        }}
        icons={props.icons}
        markedCount={() => ranger.markedIds().length}
        setFilter={ranger.setFilter}
        setFilterFocused={(focused) => {
          ranger.setFilterFocused(focused);
        }}
        sortKey={() => ranger.state.sortKey}
        visibleCount={() => ranger.visibleCurrent().length}
      />
    </>
  );
};

export { RangerChrome };
