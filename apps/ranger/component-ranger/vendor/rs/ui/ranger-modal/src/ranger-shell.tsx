import type { JSX } from "@solidjs/web";

import { Dialog as ArkDialog } from "@ark-ui/solid/dialog";
import { createMemo } from "solid-js";

import type { VaultFolder, VaultNode } from "../../../ranger-modal/src";
import type { RangerPreviewTransition } from "./ranger-columns";
import type { RangerIcons } from "./ranger-icons";

import { ROOT_KEY, useRanger } from "../../../ranger-modal/src";
import { ownButtonKeys } from "./keys";
import { RangerChrome } from "./ranger-chrome";
import { RangerColumns } from "./ranger-columns";
import { RangerFooter } from "./ranger-footer";
import { RangerOverlays } from "./ranger-overlays";

interface RangerShellProps {
  alwaysShowTabs: boolean;
  animate: boolean;
  /** Every class of the content. */
  class: string;
  /** Receives the content element, which the dialog focuses when it opens. */
  contentRef: (element: HTMLElement) => void;
  footerHints: (() => JSX.Element) | undefined;
  icons: RangerIcons;
  onClose: () => void;
  preview: ((node: VaultNode | undefined) => JSX.Element) | undefined;
  previewTransition: RangerPreviewTransition | undefined;
  title: string;
}

/**
 * The dialog content: header, tabs, filter, columns and footer.
 *
 * It is made again each time the modal opens. The dialog traps focus in it
 * and gives focus back to the opener when it closes.
 */
const RangerShell = (props: RangerShellProps): JSX.Element => {
  const ranger = useRanger();
  // The root crumb, then the folders down to the active column, so the
  // index of a crumb is the depth of its column
  const crumbPath = createMemo((): VaultFolder[] => [
    { id: ROOT_KEY, kind: "folder", name: props.title },
    ...ranger.path(),
  ]);
  return (
    <ArkDialog.Content
      aria-label={props.title}
      aria-modal="true"
      class={props.class}
      data-animate={props.animate ? undefined : "false"}
      data-rs-ranger=""
      data-slot="ranger-modal"
      onKeyDown={ownButtonKeys}
      ref={props.contentRef}
    >
      <RangerChrome
        alwaysShowTabs={props.alwaysShowTabs}
        icons={props.icons}
        onClose={props.onClose}
        path={crumbPath()}
        title={props.title}
      />
      <RangerColumns
        icons={props.icons}
        preview={props.preview}
        previewTransition={props.previewTransition}
        title={props.title}
      />
      <RangerFooter
        hints={props.footerHints}
        keymap={ranger.keymap}
        path={crumbPath()}
        selectedNode={ranger.selectedNode()}
      />
      <RangerOverlays icons={props.icons} />
    </ArkDialog.Content>
  );
};

export { RangerShell };
