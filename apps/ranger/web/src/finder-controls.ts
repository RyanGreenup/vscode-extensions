// What the page does around the finder: `z` opens it on the folder the
// cursor is in, and a pick reveals the file in the browser or opens it.

import type {
  ExtraBinding,
  RangerController,
} from "@ryangreenup/component-ranger";
import type { Accessor } from "solid-js";

import { createSignal } from "solid-js";

import type { FileList } from "./components/finder-state";
import type { HostChannel } from "./host";
import type { FoundFile } from "./protocol";

import { runTask } from "./run-task";

/** Where the finder searches. */
interface FinderTarget {
  readonly folderId: string | null;
  readonly name: string;
}

/** The finder's key, its state, and what its events do. */
interface FinderControls {
  /** `z`. */
  readonly binding: ExtraBinding;
  readonly close: () => void;
  /** Lists the files below the target folder. */
  readonly load: () => Promise<FileList>;
  readonly pick: (file: FoundFile, open: boolean) => void;
  /** The folder being searched; undefined while the finder is closed. */
  readonly target: Accessor<FinderTarget | undefined>;
}

/** What the finder works with. */
interface FinderDeps {
  readonly channel: HostChannel;
  /** The browser's controller, once it is made. */
  readonly controller: () => RangerController | undefined;
  /** Opens a file in an editor. */
  readonly openFile: (id: string) => void;
  /** The name of the top folder. */
  readonly title: string;
}

/**
 * Make the finder's key and handlers.
 *
 * @param deps - The channel, the controller and the title.
 * @returns The controls.
 */
const createFinderControls = (deps: FinderDeps): FinderControls => {
  const [target, setTarget] = createSignal<FinderTarget>();

  const reveal = (id: string): void => {
    runTask(
      async () => {
        await deps.controller()?.reveal(id);
      },
      (message) => {
        deps
          .controller()
          ?.announce(`Could not show the file: ${message}`, "assertive");
      },
    );
  };

  return {
    binding: {
      key: "z",
      run: ({ activeFolderId, controller }) => {
        setTarget({
          folderId: activeFolderId,
          name: controller.path().at(-1)?.name ?? deps.title,
        });
        return true;
      },
    },
    close: () => {
      setTarget();
    },
    load: () => {
      const current = target();
      return current === undefined
        ? Promise.resolve({ files: [], truncated: false })
        : deps.channel.request("listFiles", { folderId: current.folderId });
    },
    pick: (file, open) => {
      setTarget();
      if (open) {
        deps.openFile(file.id);
      } else {
        reveal(file.id);
      }
    },
    target,
  };
};

export { createFinderControls, type FinderControls, type FinderTarget };
