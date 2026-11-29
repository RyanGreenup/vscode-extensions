import type { JSX } from "@solidjs/web";

import { Show } from "solid-js";

import type { RangerController, VaultFolder } from "../../../ranger-modal/src";
import type { RangerIcons } from "./ranger-icons";

import { RangerFilterBar } from "./ranger-filter-bar";
import { RangerHeader } from "./ranger-header";
import { RangerTabBar } from "./ranger-tab-bar";

interface RangerChromeProps {
  alwaysShowTabs: boolean;
  ctrl: RangerController;
  icons: RangerIcons;
  onClose: () => void;
  /** The root crumb, then the folders down to the active column. */
  path: VaultFolder[];
  title: string;
}

/** What sits above the columns: the header, the tabs and the filter. */
const RangerChrome = (props: RangerChromeProps): JSX.Element => (
  <>
    <RangerHeader
      canBack={props.ctrl.activeDepth() > 0}
      icons={props.icons}
      onBack={props.ctrl.ascend}
      onClose={props.onClose}
      onNavigate={props.ctrl.activateDepth}
      path={props.path}
      title={props.title}
    />
    <Show when={props.ctrl.tabsEnabled}>
      <RangerTabBar
        activeTabIndex={props.ctrl.activeTabIndex}
        alwaysShow={props.alwaysShowTabs}
        icons={props.icons}
        onActivate={props.ctrl.activateTab}
        onClose={(index) => {
          props.ctrl.closeTab(index);
        }}
        onNewTab={props.ctrl.newTab}
        rootLabel={props.title}
        tabs={props.ctrl.tabs}
      />
    </Show>
    <RangerFilterBar
      cycleSortKey={props.ctrl.cycleSortKey}
      filter={props.ctrl.filter}
      filterKey={props.ctrl.keymap.filter ?? undefined}
      filterRef={(element) => {
        props.ctrl.filterRef.current = element;
      }}
      icons={props.icons}
      markedCount={() => props.ctrl.marked().size}
      setFilter={props.ctrl.setFilter}
      setFilterFocused={(focused) => {
        props.ctrl.setFilterFocused(focused);
      }}
      sortKey={props.ctrl.sortKey}
      visibleCount={() => props.ctrl.visibleCurrent().length}
    />
  </>
);

export { RangerChrome };
