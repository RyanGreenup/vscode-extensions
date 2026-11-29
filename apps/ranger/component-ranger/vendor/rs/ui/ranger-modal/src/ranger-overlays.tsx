import type { JSX } from "@solidjs/web";
import type { Accessor } from "solid-js";

import { dynamic } from "@solidjs/web";
import { Show } from "solid-js";

import type { RangerController } from "../../../ranger-modal/src";
import type { RangerIcons } from "./ranger-icons";

import { ActionBarSeparator, ActionBarValue } from "../../action-bar/src";
import { Alert, AlertDescription } from "../../alert/src";
import { Button } from "../../button/src";

interface RangerBulkBarProps {
  /** Hides the delete button when the data source cannot remove. */
  canRemove: boolean;
  /** The first press arms the delete and the second one confirms it. */
  confirming: Accessor<boolean>;
  count: number;
  icons: RangerIcons;
  onClear: () => void;
  onConfirmDelete: () => void;
  onRequestDelete: () => void;
}

/**
 * The actions for the marked rows, floating over the columns.
 *
 * It sits in the dialog, not in a portal, so the focus trap of the dialog
 * lets a person reach its buttons.
 */
const RangerBulkBar = (props: RangerBulkBarProps): JSX.Element => (
  <div
    aria-label="Marked items"
    class="absolute bottom-12 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg/5"
    data-confirming={props.confirming() ? "" : undefined}
    data-part="bulkbar"
    // No native toolbar element exists
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
    role="toolbar"
  >
    <ActionBarValue count={props.count} data-part="bulk-count">
      {props.count} selected
    </ActionBarValue>
    <ActionBarSeparator class="h-4" />
    <Show when={props.canRemove}>
      <Button
        data-part="bulk-delete"
        onClick={() => {
          if (props.confirming()) {
            props.onConfirmDelete();
          } else {
            props.onRequestDelete();
          }
        }}
        size="sm"
        variant="destructive"
      >
        {props.icons.warning()}
        <Show fallback="Delete" when={props.confirming()}>
          Confirm
        </Show>
      </Button>
    </Show>
    <Button
      data-part="bulk-clear"
      onClick={() => {
        props.onClear();
      }}
      size="sm"
      title="Clear the marks (Esc)"
      variant="ghost"
    >
      {props.icons.close()}
      Clear
    </Button>
  </div>
);

interface RangerMutationErrorProps {
  icons: RangerIcons;
  message: string;
}

/**
 * A change that failed, for people who see the screen. The live region of
 * the controller says the same message to a screen reader, so this one is
 * not announced again.
 */
const RangerMutationError = (props: RangerMutationErrorProps): JSX.Element => (
  <Alert
    class="absolute end-3 bottom-12 z-10 w-auto max-w-sm shadow-lg/5"
    data-part="mutation-error"
    role="presentation"
    variant="destructive"
  >
    {props.icons.error()}
    <AlertDescription>{props.message}</AlertDescription>
  </Alert>
);

interface RangerOverlaysProps {
  ctrl: RangerController;
  icons: RangerIcons;
}

/**
 * What floats over the columns: the bulk bar while rows are marked, the
 * message of a change that failed, and the live region of the controller.
 */
const RangerOverlays = (props: RangerOverlaysProps): JSX.Element => {
  const Region = dynamic(() => props.ctrl.Region);
  return (
    <>
      <Show when={props.ctrl.marked().size > 0}>
        <RangerBulkBar
          canRemove={props.ctrl.can.remove}
          confirming={props.ctrl.bulkConfirming}
          count={props.ctrl.marked().size}
          icons={props.icons}
          onClear={props.ctrl.clearMarks}
          onConfirmDelete={props.ctrl.confirmBulkDelete}
          onRequestDelete={props.ctrl.requestBulkDelete}
        />
      </Show>
      <Show when={props.ctrl.mutationError()}>
        {(message) => (
          <RangerMutationError icons={props.icons} message={message()} />
        )}
      </Show>
      <Region />
    </>
  );
};

export { RangerOverlays };
