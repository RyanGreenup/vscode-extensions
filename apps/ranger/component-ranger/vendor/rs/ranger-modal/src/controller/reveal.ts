import type { RangerDataSource } from "../data-source";
import type { Announce } from "../lib/announce";
import type { VaultNode } from "../types";
import type { ColumnStore } from "./columns";
import type { RangerCore } from "./store";

import { setSel } from "./store";

/** What a reveal reads and writes. */
interface RevealDeps {
  source: RangerDataSource;
  store: ColumnStore;
  core: RangerCore;
  announce: Announce;
}

/** Options of one reveal. */
interface RevealOptions {
  /* Enter the revealed folder: its children column becomes active
   * (initialFolderId semantics) instead of focusing the node in its
   * parent column. Only meaningful when `id` is a folder. */
  enter?: boolean;
}

/** Navigates the column stack to a node anywhere in the tree. */
type RevealAction = (id: string, opts?: RevealOptions) => Promise<void>;

/**
 * Reuses the cached prefix of the stack; cuts and reloads from the first
 * depth whose column shows a different folder (or a failed fetch).
 * @param store The column stack.
 * @param parentIds The folder every depth must show, root first.
 * @returns The fetches that were started.
 */
const reloadStale = (
  store: ColumnStore,
  parentIds: readonly (string | null)[],
): Promise<void>[] => {
  const firstStale = parentIds.findIndex((parentId, depth) => {
    const existing = store.columns.at(depth);
    return (
      existing === undefined ||
      existing.parentId !== parentId ||
      existing.error !== null
    );
  });
  const jobs: Promise<void>[] = [];
  if (firstStale !== -1) {
    store.truncateFrom(firstStale);
    for (let depth = firstStale; depth < parentIds.length; depth += 1) {
      const parentId = parentIds[depth];
      if (parentId !== undefined) {
        jobs.push(store.loadDepth(depth, parentId));
      }
    }
  }
  return jobs;
};

/**
 * Rebuilds the column stack along a resolved ancestor trail and focuses the
 * target.
 * @param deps The column stack and the store to write.
 * @param trail The ancestors of the target, root first.
 * @param target The id of the target, and whether to enter it.
 * @returns The fetches that were started.
 */
const applyTrail = (
  deps: RevealDeps,
  trail: readonly VaultNode[],
  target: { id: string; enter: boolean },
): Promise<void>[] => {
  const ancestorIds = trail.map((seg) => seg.id);
  const parentIds: (string | null)[] = [null, ...ancestorIds];
  if (target.enter) {
    parentIds.push(target.id);
  }
  const jobs = reloadStale(deps.store, parentIds);

  /* Focus memory: each ancestor column focuses the next trail segment;
   * the target's parent column focuses the target itself. */
  for (const [depth, seg] of trail.entries()) {
    setSel(deps.core, parentIds[depth] ?? null, seg.id);
  }
  setSel(deps.core, ancestorIds.at(-1) ?? null, target.id);
  deps.store.activateDepth(parentIds.length - 1);
  return jobs;
};

/**
 * Deep-link navigation (SPEC item 10): resolve the ancestor trail via
 * getPathTo, rebuild the column stack (reusing any matching prefix from
 * the cache), seed per-folder focus memory along the path, and focus the
 * target. Lives outside columns.ts because it must write selByFolder,
 * which belongs to the tab state.
 * @param deps The data source, column stack, store and announcer to use.
 * @returns The reveal action.
 */
function createRevealAction(deps: RevealDeps): RevealAction {
  /* A second reveal while one is in flight wins wholesale: stale
   * generations bail after every await. loadDepth's per-depth tokens
   * independently discard stale fetch resolutions. */
  let generation = 0;

  return async (id, opts) => {
    generation += 1;
    const gen = generation;
    let trail!: VaultNode[];
    try {
      trail = await deps.source.getPathTo(id);
    } catch {
      if (gen !== generation) {
        return;
      }
      deps.announce(
        "Could not reveal the item, returned to the top level",
        "assertive",
      );
      deps.store.activateDepth(0);
      return;
    }
    if (gen !== generation) {
      return;
    }
    await Promise.all(
      applyTrail(deps, trail, { id, enter: opts?.enter === true }),
    );
  };
}

export { createRevealAction };
export type { RevealAction, RevealOptions };
