import type { JSX } from "@solidjs/web";

import { Dialog as ArkDialog } from "@ark-ui/solid/dialog";

import { ownButtonKeys } from "./keys";
import { RangerColumns } from "./ranger-columns";
import { RangerFilterBar } from "./ranger-filter-bar";
import { RangerFooter } from "./ranger-footer";
import { RangerHeader } from "./ranger-header";
import { RangerOverlays } from "./ranger-overlays";
import { RangerTabBar } from "./ranger-tab-bar";
import { useRangerView } from "./ranger-view";

interface RangerShellProps {
  animate: boolean;
  /** Every class of the content. */
  class: string;
  /** Receives the content element, which the dialog focuses when it opens. */
  contentRef: (element: HTMLElement) => void;
}

/**
 * The dialog content: header, tabs, filter, columns and footer. Each part
 * reads the controller and the view settings from the context.
 *
 * It is made again each time the modal opens. The dialog traps focus in it
 * and gives focus back to the opener when it closes.
 */
const RangerShell = (props: RangerShellProps): JSX.Element => {
  const view = useRangerView();
  return (
    <ArkDialog.Content
      aria-label={view.title}
      aria-modal="true"
      class={props.class}
      data-animate={props.animate ? undefined : "false"}
      data-rs-ranger=""
      data-slot="ranger-modal"
      onKeyDown={ownButtonKeys}
      ref={props.contentRef}
    >
      <RangerHeader />
      <RangerTabBar />
      <RangerFilterBar />
      <RangerColumns />
      <RangerFooter />
      <RangerOverlays />
    </ArkDialog.Content>
  );
};

export { RangerShell };
