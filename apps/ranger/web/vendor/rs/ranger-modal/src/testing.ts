import type { RangerDataSource } from "./data-source";
import type { TreeFixtureFolder, VaultFolder, VaultNote } from "./types";

import {
  detachFixtureNode,
  findFixtureNode,
  findTrail,
  requireFolder,
  toVaultNode,
} from "./lib/fixture-tree";

/* Mock async data source (SPEC A.0.1, A.3): serves a static fixture tree
 * with configurable latency, per-call failure injection, call recording,
 * and manual deferred resolution for race tests. This is the single
 * reference implementation shared by the unit tests, the playground, and
 * the e2e harness; it is exported from the package as `@rs/ranger-modal/testing`. */

/** One recorded call to the mock data source. */
interface MockCall {
  method: string;
  args: unknown[];
}

interface Deferred {
  resolve: () => void;
  reject: (err: Error) => void;
}

/** The optional mutation methods of a data source. */
type MockMutationMethod =
  | "createNote"
  | "createFolder"
  | "rename"
  | "remove"
  | "move";

/** Options of the mock data source. */
interface MockDataSourceOptions {
  /* Delay (ms) before each request settles; a function is sampled per call. */
  latency?: number | (() => number);
  /* Return true to reject the matching call with a mock failure. */
  failOn?: (method: string, args: unknown[]) => boolean;
  /* When true, requests stay pending until resolveNext / rejectNext. */
  manual?: boolean;
  /* Leave these mutation methods off the source entirely, for feature
   * detection tests (SPEC A.0.1: absent method = inert key). */
  omit?: MockMutationMethod[];
}

/** A data source over a static fixture, with call recording. */
interface MockDataSource extends RangerDataSource {
  calls: MockCall[];
  callsFor: (method: string) => MockCall[];
  pendingCount: (method: string) => number;
  /* Settle the pending call at `index` (default oldest first). */
  resolveNext: (method: string, index?: number) => void;
  rejectNext: (method: string, message?: string, index?: number) => void;
}

type Gate = (method: string, args: unknown[]) => Promise<void>;

type Mutations = Required<Pick<RangerDataSource, MockMutationMethod>>;

/* A promise that settles after `ms` milliseconds of the (fake-able) timer. */
const delay = (ms: number): Promise<void> => {
  const deferred: PromiseWithResolvers<void> = Promise.withResolvers();
  setTimeout(deferred.resolve, ms);
  return deferred.promise;
};

/**
 * Creates the gate every mock method waits on: it records the call, then
 * fails, stays pending, or waits for the configured latency.
 * @param options The options of the mock data source.
 * @param calls The call log to append to.
 * @param pendingByMethod The manual-mode queues, by method name.
 * @returns The gate.
 */
const createGate = (
  options: MockDataSourceOptions,
  calls: MockCall[],
  pendingByMethod: Map<string, Deferred[]>,
): Gate => {
  /* How one recorded call settles. */
  const outcome = (method: string, args: unknown[]): Promise<void> => {
    if (options.failOn?.(method, args) === true) {
      return Promise.reject(new Error(`mock ${method} failure`));
    }
    if (options.manual === true) {
      const deferred: PromiseWithResolvers<void> = Promise.withResolvers();
      const queue = pendingByMethod.get(method) ?? [];
      queue.push({ resolve: deferred.resolve, reject: deferred.reject });
      pendingByMethod.set(method, queue);
      return deferred.promise;
    }
    const latency =
      typeof options.latency === "function"
        ? options.latency()
        : (options.latency ?? 0);
    if (latency <= 0) {
      return Promise.resolve();
    }
    return delay(latency);
  };

  /*
   * The gate is `async` and hands back the outcome promise without an
   * `await`. That fixes how many microtasks pass between an outcome and the
   * mock method that waits on it. Tests that step a mock one call at a time
   * observe that count, so an `await` here would reorder what they see.
   */
  // oxlint-disable-next-line eslint/require-await -- see the comment above
  return async (method, args) => {
    calls.push({ method, args });
    return outcome(method, args);
  };
};

/**
 * Creates the two create methods; they share one id counter.
 * @param fixture The fixture tree, edited in place.
 * @param gate The gate every method waits on.
 * @returns The `createNote` and `createFolder` methods.
 */
const createCreators = (
  fixture: TreeFixtureFolder,
  gate: Gate,
): Pick<Mutations, "createNote" | "createFolder"> => {
  let idCounter = 0;
  const nextId = (): number => {
    idCounter += 1;
    return idCounter;
  };
  return {
    createNote: async (parentId, name) => {
      await gate("createNote", [parentId, name]);
      const note: VaultNote = {
        id: `mock-note-${nextId()}`,
        kind: "note",
        name,
        updated: "now",
      };
      requireFolder(fixture, parentId).children.push(note);
      return note;
    },
    createFolder: async (parentId, name) => {
      await gate("createFolder", [parentId, name]);
      const folder: TreeFixtureFolder = {
        id: `mock-folder-${nextId()}`,
        kind: "folder",
        name,
        children: [],
      };
      requireFolder(fixture, parentId).children.push(folder);
      const created: VaultFolder = {
        id: folder.id,
        kind: "folder",
        name: folder.name,
        hasChildren: false,
      };
      return created;
    },
  };
};

/**
 * Creates the methods that change existing nodes.
 * @param fixture The fixture tree, edited in place.
 * @param gate The gate every method waits on.
 * @returns The `rename`, `remove` and `move` methods.
 */
const createEditors = (
  fixture: TreeFixtureFolder,
  gate: Gate,
): Pick<Mutations, "rename" | "remove" | "move"> => ({
  rename: async (id, name) => {
    await gate("rename", [id, name]);
    const node = findFixtureNode(fixture, id);
    if (node === undefined) {
      throw new Error(`unknown id: ${id}`);
    }
    node.name = name;
  },
  remove: async (ids) => {
    await gate("remove", [ids]);
    for (const id of ids) {
      if (detachFixtureNode(fixture, id) === undefined) {
        throw new Error(`unknown id: ${id}`);
      }
    }
  },
  move: async (ids, targetFolderId) => {
    await gate("move", [ids, targetFolderId]);
    const target = requireFolder(fixture, targetFolderId);
    for (const id of ids) {
      const node = detachFixtureNode(fixture, id);
      if (node === undefined) {
        throw new Error(`unknown id: ${id}`);
      }
      target.children.push(node);
    }
  },
});

/**
 * Creates the read methods.
 * @param fixture The fixture tree.
 * @param gate The gate every method waits on.
 * @returns The `getChildren` and `getPathTo` methods.
 */
const createReaders = (
  fixture: TreeFixtureFolder,
  gate: Gate,
): Pick<RangerDataSource, "getChildren" | "getPathTo"> => ({
  getChildren: async (parentId) => {
    await gate("getChildren", [parentId]);
    return requireFolder(fixture, parentId).children.map((node) =>
      toVaultNode(node),
    );
  },
  getPathTo: async (id) => {
    await gate("getPathTo", [id]);
    const trail = findTrail(fixture, id, []);
    if (trail === undefined) {
      throw new Error(`unknown id: ${id}`);
    }
    return trail.map((node) => toVaultNode(node));
  },
});

/**
 * Creates a mock async data source over a static fixture tree.
 * @param fixture The tree to serve. The mutation methods edit it in place.
 * @param options Latency, failure injection, manual resolution, and the
 *   mutation methods to leave off.
 * @returns The data source, plus the call log and the manual controls.
 */
function createMockDataSource(
  fixture: TreeFixtureFolder,
  options: MockDataSourceOptions = {},
): MockDataSource {
  const calls: MockCall[] = [];
  const pendingByMethod = new Map<string, Deferred[]>();
  const omitted = new Set(options.omit);
  const gate = createGate(options, calls, pendingByMethod);
  const { createNote, createFolder } = createCreators(fixture, gate);
  const { rename, remove, move } = createEditors(fixture, gate);

  const takePending = (method: string, index: number): Deferred => {
    const queue = pendingByMethod.get(method) ?? [];
    const [deferred] = queue.splice(index, 1);
    if (deferred === undefined) {
      throw new Error(`no pending ${method} call at index ${index}`);
    }
    return deferred;
  };

  return {
    calls,
    callsFor: (method) => calls.filter((call) => call.method === method),
    pendingCount: (method) => pendingByMethod.get(method)?.length ?? 0,
    resolveNext: (method, index = 0) => {
      takePending(method, index).resolve();
    },
    rejectNext: (method, message = `mock ${method} failure`, index = 0) => {
      takePending(method, index).reject(new Error(message));
    },
    ...createReaders(fixture, gate),
    ...(omitted.has("createNote") ? {} : { createNote }),
    ...(omitted.has("createFolder") ? {} : { createFolder }),
    ...(omitted.has("rename") ? {} : { rename }),
    ...(omitted.has("remove") ? {} : { remove }),
    ...(omitted.has("move") ? {} : { move }),
  };
}

export { createMockDataSource };
export type {
  MockCall,
  MockDataSource,
  MockDataSourceOptions,
  MockMutationMethod,
};
