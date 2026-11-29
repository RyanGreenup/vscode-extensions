import type { JSX } from "@solidjs/web";

import { onCleanup } from "solid-js";

import { Input } from "../../input/src";

interface RangerNameInputProps {
  /** What a screen reader calls the field. */
  label: string;
  onCancel: () => void;
  onCommit: (name: string) => void;
  placeholder: string | undefined;
  /** The name the field starts with. A new node starts empty. */
  value: string;
}

/**
 * The text field behind the create row and the rename cell.
 *
 * It is the one owner of its Enter, its Escape and its blur, so one action
 * settles the name at most once:
 *
 * - Enter and Escape stop here. The controller listens on the window, so the
 *   Enter that commits a name would also open the selection, and the Escape
 *   that cancels would also close the modal.
 * - A commit or a cancel removes the field, and a browser can fire blur on a
 *   focused element that is removed. Blur therefore commits only while the
 *   field is live, and never a name that Enter already sent.
 * - Enter and Escape that belong to an IME composition are left to the IME.
 */
const RangerNameInput = (props: RangerNameInputProps): JSX.Element => {
  const state: { closed: boolean; frame?: number; sent?: string } = {
    closed: false,
  };
  // Cleanup runs before the element leaves the document, so a blur that the
  // removal causes finds the field closed
  onCleanup(() => {
    state.closed = true;
    if (state.frame !== undefined) {
      cancelAnimationFrame(state.frame);
    }
  });
  const commit = (name: string): void => {
    state.sent = name;
    props.onCommit(name);
  };
  // The row is laid out a frame after it appears. A ref callback is used
  // because a ref variable can still be unset when the component mounts.
  const focusWhenLaidOut = (element: HTMLInputElement): void => {
    state.frame = requestAnimationFrame(() => {
      element.focus();
      element.select();
    });
  };
  return (
    <Input
      aria-label={props.label}
      class="h-6 flex-1 rounded-sm px-1.5 py-0 md:text-sm"
      data-part="rename-input"
      onBlur={(event) => {
        if (state.closed) {
          return;
        }
        const name = event.currentTarget.value;
        if (name === "") {
          props.onCancel();
        } else if (name !== state.sent) {
          commit(name);
        }
      }}
      // A click in the field must not select the row again
      onClick={(event) => {
        event.stopPropagation();
      }}
      onInput={() => {
        delete state.sent;
      }}
      onKeyDown={(event) => {
        if (event.isComposing) {
          return;
        }
        if (event.key === "Enter") {
          event.stopPropagation();
          commit(event.currentTarget.value);
        } else if (event.key === "Escape") {
          event.stopPropagation();
          state.closed = true;
          props.onCancel();
        }
      }}
      placeholder={props.placeholder}
      ref={focusWhenLaidOut}
      size="sm"
      spellcheck={false}
      value={props.value}
    />
  );
};

export { RangerNameInput };
