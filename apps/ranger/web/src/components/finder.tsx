// The finder: an fzf-like search over every file below a folder, opened
// with `z`. It is a dialog of its own above the browser, so it traps focus
// and Escape while it is open; the browser's keys are suppressed meanwhile.
//
// It follows the combobox pattern: the input keeps focus and owns the keys,
// and aria-activedescendant names the selected result.

import type { JSX } from "@solidjs/web";

import { Dialog, DialogContent } from "@ryangreenup/component-ranger";
import { createEffect, createUniqueId, For, Show } from "solid-js";

import type { FoundFile } from "../protocol";
import type { FileList, FinderState } from "./finder-state";

import { highlightsOf } from "../finder/rank";
import { FinderRow } from "./finder-row";
import { createFinderState } from "./finder-state";

const PAGE = 10;

interface FinderProps {
  /** Where the search starts, shown in the prompt. */
  readonly folderName: string;
  /** Lists every file below the folder. */
  readonly load: () => Promise<FileList>;
  readonly onClose: () => void;
  /** A file was chosen: to reveal in the browser, or to open. */
  readonly onPick: (file: FoundFile, open: boolean) => void;
  readonly open: boolean;
}

// How far a key moves the selection, or undefined when it does not.
const stepOf = (event: KeyboardEvent): number | undefined => {
  const { ctrlKey, key } = event;
  if (key === "ArrowDown" || (ctrlKey && (key === "j" || key === "n"))) {
    return 1;
  }
  if (key === "ArrowUp" || (ctrlKey && (key === "k" || key === "p"))) {
    return -1;
  }
  if (key === "PageDown") {
    return PAGE;
  }
  return key === "PageUp" ? -PAGE : undefined;
};

const pickSelected = (
  state: FinderState,
  onPick: FinderProps["onPick"],
  open: boolean,
): void => {
  const ranked = state.rows()[state.current()];
  if (ranked !== undefined) {
    onPick(ranked.candidate.file, open);
  }
};

// Scroll the list just enough to show a row. Unlike scrollIntoView, this
// touches no other scroll container, so it costs one layout read.
const reveal = (
  list: HTMLElement,
  index: number,
  scrolledTop: number,
): void => {
  // Each new query selects the first row. Reading or writing scrollTop
  // forces a layout of the rows just drawn, so typing touches it only when
  // the list is known (from its scroll events) not to be at the top.
  if (index === 0) {
    if (scrolledTop > 0) {
      list.scrollTop = 0;
    }
    return;
  }
  const row = list.querySelector<HTMLElement>(
    `[data-index="${String(index)}"]`,
  );
  if (row === null) {
    return;
  }
  // The list is the rows' offset parent (it is positioned).
  const top = row.offsetTop;
  const bottom = top + row.offsetHeight;
  if (top < list.scrollTop) {
    list.scrollTop = top;
  } else if (bottom > list.scrollTop + list.clientHeight) {
    list.scrollTop = bottom - list.clientHeight;
  }
};

const optionId = (listId: string, index: number): string =>
  `${listId}-${String(index)}`;

/** The results, with the selected one kept in view. */
const FinderList = (props: {
  readonly listId: string;
  readonly onPick: FinderProps["onPick"];
  readonly state: FinderState;
}): JSX.Element => {
  const list: { element?: HTMLElement; scrolledTop: number } = {
    scrolledTop: 0,
  };
  createEffect(
    () => props.state.current(),
    (index) => {
      if (list.element !== undefined) {
        reveal(list.element, index, list.scrolledTop);
      }
    },
  );
  return (
    <div
      aria-label="Matching files"
      class="relative min-h-0 flex-1 overflow-y-auto p-1"
      id={props.listId}
      onScroll={(event) => {
        list.scrolledTop = event.currentTarget.scrollTop;
      }}
      ref={(element) => {
        list.element = element;
      }}
      // A listbox of plain rows, as the browser's own lists are; a native
      // select would take the keys the input owns.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="listbox"
    >
      <Show
        fallback={
          <p class="px-2 py-1 text-muted-foreground">
            {props.state.failure() ??
              (props.state.loaded() === undefined ? "" : "No matches")}
          </p>
        }
        when={props.state.rows().length > 0}
      >
        {/* Keyed by the file, which outlives a search: a row that stays in
            the results keeps its DOM node as the query changes. */}
        <For each={props.state.rows().map((ranked) => ranked.candidate)}>
          {(candidate, index) => (
            <FinderRow
              id={optionId(props.listId, index())}
              index={index()}
              onPick={() => {
                props.state.select(index());
                pickSelected(props.state, props.onPick, false);
              }}
              path={candidate.file.path}
              positions={highlightsOf(props.state.query(), candidate)}
              selected={index() === props.state.current()}
            />
          )}
        </For>
      </Show>
    </div>
  );
};

/** The parts of the finder that live only while it is open. */
const FinderBody = (
  props: Omit<FinderProps, "open"> & {
    readonly inputRef: (element: HTMLInputElement) => void;
  },
): JSX.Element => {
  // oxlint-disable-next-line solid/reactivity -- load is fixed for one opening
  const state = createFinderState(props.load);
  const listId = createUniqueId();
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      // The dialog has already closed the finder: Ark listens for Escape on
      // the document in the capture phase, before this handler. Stopped
      // here, the same key does not reach the browser's listener on the
      // window, which would close the browser too. The next Escape does.
      event.stopPropagation();
      return;
    }
    const step = stepOf(event);
    if (step !== undefined) {
      state.move(step);
    } else if (event.key === "Enter") {
      pickSelected(
        state,
        props.onPick,
        event.ctrlKey || event.metaKey || event.shiftKey,
      );
    } else {
      return;
    }
    event.preventDefault();
    // A VS Code webview passes every key that reaches its window on to the
    // workbench, handled or not, so Ctrl+P would also open Quick Open and
    // Ctrl+K would start a chord. A handled key stops here.
    event.stopPropagation();
  };
  return (
    <div class="flex min-h-0 flex-col" data-part="finder">
      <label class="flex items-center gap-2 border-b px-3 py-2 focus-within:border-ring">
        <span aria-hidden="true" class="font-mono font-semibold text-primary">
          &gt;
        </span>
        <input
          aria-activedescendant={
            state.rows().length > 0
              ? optionId(listId, state.current())
              : undefined
          }
          aria-controls={listId}
          aria-expanded="true"
          aria-label={`Find files in ${props.folderName}`}
          autocomplete="off"
          class="min-w-0 flex-1 bg-transparent font-mono text-base outline-none placeholder:text-muted-foreground"
          data-part="finder-input"
          onInput={(event) => {
            state.setQuery(event.currentTarget.value);
          }}
          onKeyDown={onKeyDown}
          placeholder={`Find in ${props.folderName}`}
          ref={(element) => {
            props.inputRef(element);
          }}
          role="combobox"
          spellcheck={false}
          type="text"
          value={state.query()}
        />
      </label>
      <FinderList listId={listId} onPick={props.onPick} state={state} />
      <div class="flex justify-between gap-3 border-t px-3 py-1.5 text-xs text-muted-foreground">
        <span data-part="finder-count">{state.status()}</span>
        <span>
          enter reveal &middot; ctrl+enter open &middot; up/down, ctrl+n/p,
          ctrl+j/k move &middot; esc close
        </span>
      </div>
    </div>
  );
};

/**
 * The finder dialog.
 *
 * @param props - Where it searches, how it lists files, and what a pick does.
 * @returns The dialog.
 */
const Finder = (props: FinderProps): JSX.Element => {
  const input: { element?: HTMLInputElement } = {};
  return (
    <Dialog
      // Ark UI reads null as "no element yet"
      // oxlint-disable-next-line unicorn/no-null
      initialFocusEl={() => input.element ?? null}
      onOpenChange={(details) => {
        if (!details.open) {
          props.onClose();
        }
      }}
      open={props.open}
    >
      <DialogContent
        class="h-[min(640px,85svh)] animate-none! gap-0 overflow-hidden p-0"
        showCloseButton={false}
        size="3xl"
      >
        <FinderBody
          folderName={props.folderName}
          inputRef={(element) => {
            input.element = element;
          }}
          load={props.load}
          onClose={props.onClose}
          onPick={props.onPick}
        />
      </DialogContent>
    </Dialog>
  );
};

export { Finder };
