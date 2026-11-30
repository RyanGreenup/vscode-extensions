/*
 * The optional fields below keep `| undefined` on purpose. This package
 * compiles with `exactOptionalPropertyTypes`, so `tag?: string` would stop a
 * consumer from passing an explicit `undefined`, which the public contract
 * allows. Dropping either half changes the exported type.
 */
/* oxlint-disable sonarjs/no-redundant-optional -- public contract accepts both a missing key and an explicit undefined */
/** A note: a leaf of the vault tree. */
export interface VaultNote {
  id: string;
  kind: "note";
  name: string;
  tag?: string | undefined;
  size?: string | undefined;
  updated: string;
  words?: number | undefined;
  backlinks?: number | undefined;
  syntax?: string | undefined;
  abstract?: string | undefined;
  tags?: string[] | undefined;
  related?: string[] | undefined;
}
/* oxlint-enable sonarjs/no-redundant-optional */

/** A folder of the vault tree. Its children come from the data source. */
export interface VaultFolder {
  id: string;
  kind: "folder";
  name: string;
  updated?: string;
  /* Optional hint so the UI can draw chevrons without a fetch. Children
   * are never carried on the node in v2; they are always fetched through
   * the data source (SPEC A.0.1). */
  hasChildren?: boolean;
}

/** Any node of the vault tree. */
type VaultNode = VaultNote | VaultFolder;

/**
 * Tells whether a node is a folder.
 * @param node The node to test.
 * @returns True when the node is a folder.
 */
const isFolder = (node: VaultNode): node is VaultFolder =>
  node.kind === "folder";

/**
 * Tells whether a node is a note.
 * @param node The node to test.
 * @returns True when the node is a note.
 */
const isNote = (node: VaultNode): node is VaultNote => node.kind === "note";

/** The key the columns sort by. */
type SortKey = "name" | "updated" | "size";

/** The kind of node an open create row will make. */
interface CreatingState {
  kind: "folder" | "note";
}

/* Tree fixture types (pure, backend-agnostic). The controller no longer
 * consumes child-bearing trees (SPEC A.0.5); these types and the helpers
 * below remain exported for consumers and for mock data sources built on
 * static fixtures. */

/** A folder that carries its children, for static fixtures. */
interface TreeFixtureFolder extends VaultFolder {
  children: TreeFixtureNode[];
}

/** Any node of a static fixture tree. */
type TreeFixtureNode = VaultNote | TreeFixtureFolder;

/**
 * Finds the folder trail from a root down to a folder.
 * @param root The folder to search from.
 * @param id The id of the folder to find.
 * @param trail The folders already walked above `root`.
 * @returns The trail, root first and the found folder last, or undefined
 *   when no folder has that id.
 */
function findPath(
  root: TreeFixtureFolder,
  id: string,
  trail: TreeFixtureFolder[] = [],
): TreeFixtureFolder[] | undefined {
  if (root.id === id) {
    return [...trail, root];
  }
  for (const child of root.children) {
    if (child.kind === "folder") {
      const result = findPath(child, id, [...trail, root]);
      if (result) {
        return result;
      }
    }
  }
  return undefined;
}

/**
 * Maps every node of a fixture tree, parents before their children.
 * @param node The folder to map.
 * @param fn The mapper. It must return a folder when it is given a folder.
 * @returns A new tree made of the mapped nodes.
 */
function mapTree(
  node: TreeFixtureFolder,
  fn: (nd: TreeFixtureNode) => TreeFixtureNode,
): TreeFixtureFolder {
  /*
   * SAFETY: the mapper contract is folder in, folder out. A runtime check
   * here would change what a mapper that breaks the contract observes.
   */
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see SAFETY above
  const mapped = fn(node) as TreeFixtureFolder;
  return {
    ...mapped,
    children: mapped.children.map((ch) => {
      if (ch.kind === "folder") {
        return mapTree(ch, fn);
      }
      return fn(ch);
    }),
  };
}

/**
 * Removes a node from a fixture tree without changing the input.
 * @param node The folder to search.
 * @param id The id of the node to remove.
 * @returns A new tree without the node.
 */
function removeFromTree(
  node: TreeFixtureFolder,
  id: string,
): TreeFixtureFolder {
  return {
    ...node,
    children: node.children
      .filter((ch) => ch.id !== id)
      .map((ch) => {
        if (ch.kind === "folder") {
          return removeFromTree(ch, id);
        }
        return ch;
      }),
  };
}

const FOLDER_FIRST = -1;
const FOLDER_LAST = 1;

function compareNodeKind(left: VaultNode, right: VaultNode): number {
  if (left.kind === right.kind) {
    return 0;
  }
  if (left.kind === "folder") {
    return FOLDER_FIRST;
  }
  return FOLDER_LAST;
}

function getNodeSize(node: VaultNode): string {
  if (isNote(node)) {
    return node.size ?? "";
  }
  return "";
}

function compareNodeSize(left: VaultNode, right: VaultNode): number {
  const leftSize = getNodeSize(left);
  const rightSize = getNodeSize(right);
  return rightSize.localeCompare(leftSize);
}

/**
 * Sorts nodes with folders first, then by the given key.
 * @param items The nodes to sort. The input is not changed.
 * @param key The sort key. `updated` keeps the input order within a kind.
 * @returns A new sorted array.
 */
function sortNodes(items: VaultNode[], key: SortKey): VaultNode[] {
  const sorted = [...items];
  sorted.sort((left, right) => {
    const kindOrder = compareNodeKind(left, right);
    if (kindOrder !== 0) {
      return kindOrder;
    }
    if (key === "name") {
      return left.name.localeCompare(right.name);
    }
    if (key === "size") {
      return compareNodeSize(left, right);
    }
    return 0;
  });
  return sorted;
}

export { findPath, isFolder, isNote, mapTree, removeFromTree, sortNodes };
export type {
  CreatingState,
  SortKey,
  TreeFixtureFolder,
  TreeFixtureNode,
  VaultFolder,
  VaultNode,
  VaultNote,
};
