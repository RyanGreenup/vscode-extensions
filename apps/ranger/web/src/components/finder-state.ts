// The state of an open finder: the files once they arrive, the query, the
// results and which one is selected.

import type { Accessor } from "solid-js";

import { createMemo, createSignal, onSettled } from "solid-js";

import type { Candidate, Ranked } from "../finder/rank";
import type { Search } from "../finder/search";
import type { FoundFile } from "../protocol";

import { prepareFiles } from "../finder/rank";
import { searchFiles } from "../finder/search";
import { runTask } from "../run-task";

/** The rows drawn at once; the count shows how many more matched. */
const MAX_ROWS = 50;

/** The files to search, as the extension sent them. */
interface FileList {
  readonly files: readonly FoundFile[];
  readonly truncated: boolean;
}

/** The files, once they arrive. */
interface Loaded {
  readonly candidates: readonly Candidate[];
  readonly truncated: boolean;
}

/** What the finder's parts read and change. */
interface FinderState {
  /** The index of the selected row. */
  readonly current: Accessor<number>;
  readonly failure: Accessor<string | undefined>;
  readonly loaded: Accessor<Loaded | undefined>;
  /** Move the selection by a number of rows, within the list. */
  readonly move: (step: number) => void;
  readonly query: Accessor<string>;
  readonly results: Accessor<readonly Ranked[]>;
  /** The results that are drawn. */
  readonly rows: Accessor<readonly Ranked[]>;
  readonly select: (index: number) => void;
  /** Set the query, and select the best match. */
  readonly setQuery: (query: string) => void;
  /** "12 / 3456 files", or what the finder is waiting for. */
  readonly status: Accessor<string>;
}

const clamp = (value: number, high: number): number =>
  Math.max(0, Math.min(value, high));

const statusOf = (
  loaded: Loaded | undefined,
  results: readonly Ranked[],
): string => {
  if (loaded === undefined) {
    return "Listing files...";
  }
  const more = loaded.truncated ? "+" : "";
  return `${String(results.length)} / ${String(loaded.candidates.length)}${more} files`;
};

/**
 * Make the state of one opening of the finder, and start listing files.
 *
 * @param load - Lists the files to search.
 * @returns The state.
 */
const createFinderState = (load: () => Promise<FileList>): FinderState => {
  const [loaded, setLoaded] = createSignal<Loaded>();
  const [failure, setFailure] = createSignal<string>();
  const [query, setQueryValue] = createSignal("");
  const [selected, setSelected] = createSignal(0);
  const last: { search?: Search } = {};

  const results = createMemo((): readonly Ranked[] => {
    const files = loaded();
    if (files === undefined) {
      return [];
    }
    const search = searchFiles(last.search, query(), files.candidates);
    last.search = search;
    return search.results;
  });
  const rows = createMemo(() => results().slice(0, MAX_ROWS));
  const current = (): number => clamp(selected(), rows().length - 1);

  onSettled(() => {
    runTask(
      async () => {
        const found = await load();
        setLoaded({
          candidates: prepareFiles(found.files),
          truncated: found.truncated,
        });
      },
      (message) => {
        setFailure(message);
      },
    );
  });

  return {
    current,
    failure,
    loaded,
    move: (step) => {
      setSelected(clamp(current() + step, rows().length - 1));
    },
    query,
    results,
    rows,
    select: (index) => {
      setSelected(index);
    },
    setQuery: (next) => {
      setQueryValue(next);
      setSelected(0);
    },
    status: () => statusOf(loaded(), results()),
  };
};

export { createFinderState, type FileList, type FinderState, MAX_ROWS };
