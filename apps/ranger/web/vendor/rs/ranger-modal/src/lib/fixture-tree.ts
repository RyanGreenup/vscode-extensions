import type { TreeFixtureFolder, TreeFixtureNode, VaultNode } from "../types";

/* Tree walks over a static fixture, for the mock data source. */

/**
 * Copies a fixture node into the shape the data source returns. Always a
 * fresh object: the fixture is mutated in place by the CRUD methods, and
 * handing the same references back on a refetch would let those in-place
 * edits bypass the consumer's reactivity.
 * @param node The fixture node.
 * @returns A new node without children; a folder gets `hasChildren`.
 */
function toVaultNode(node: TreeFixtureNode): VaultNode {
  if (node.kind === "folder") {
    const { children, ...rest } = node;
    return { ...rest, hasChildren: children.length > 0 };
  }
  return { ...node };
}

/**
 * Finds a node anywhere below a folder.
 * @param node The folder to search.
 * @param id The id to find.
 * @returns The node, or undefined when no node has that id.
 */
function findFixtureNode(
  node: TreeFixtureFolder,
  id: string,
): TreeFixtureNode | undefined {
  for (const child of node.children) {
    if (child.id === id) {
      return child;
    }
    if (child.kind === "folder") {
      const hit = findFixtureNode(child, id);
      if (hit !== undefined) {
        return hit;
      }
    }
  }
  return undefined;
}

/**
 * Finds the folder whose children contain `id` (the fixture root included).
 * @param node The folder to search.
 * @param id The id of the child.
 * @returns The parent folder, or undefined when no node has that id.
 */
function findFixtureParent(
  node: TreeFixtureFolder,
  id: string,
): TreeFixtureFolder | undefined {
  if (node.children.some((child) => child.id === id)) {
    return node;
  }
  for (const child of node.children) {
    if (child.kind === "folder") {
      const hit = findFixtureParent(child, id);
      if (hit !== undefined) {
        return hit;
      }
    }
  }
  return undefined;
}

/**
 * Removes a node from its parent, in place.
 * @param root The fixture root.
 * @param id The id of the node to remove.
 * @returns The removed node, or undefined when no node has that id.
 */
function detachFixtureNode(
  root: TreeFixtureFolder,
  id: string,
): TreeFixtureNode | undefined {
  const parent = findFixtureParent(root, id);
  if (parent === undefined) {
    return undefined;
  }
  const index = parent.children.findIndex((child) => child.id === id);
  const [node] = parent.children.splice(index, 1);
  return node;
}

/**
 * Finds a folder by id, the given folder included.
 * @param node The folder to search.
 * @param id The id to find.
 * @returns The folder, or undefined when no folder has that id.
 */
function findFixtureFolder(
  node: TreeFixtureFolder,
  id: string,
): TreeFixtureFolder | undefined {
  if (node.id === id) {
    return node;
  }
  for (const child of node.children) {
    if (child.kind === "folder") {
      const hit = findFixtureFolder(child, id);
      if (hit !== undefined) {
        return hit;
      }
    }
  }
  return undefined;
}

/**
 * Finds the folders between the fixture root and a node.
 * @param node The folder to search.
 * @param id The id of the target node.
 * @param trail The folders already walked below the root.
 * @returns The ancestors of the node, root-first and without the root and
 *   the node itself, or undefined when no node has that id.
 */
function findTrail(
  node: TreeFixtureFolder,
  id: string,
  trail: TreeFixtureFolder[],
): TreeFixtureFolder[] | undefined {
  for (const child of node.children) {
    if (child.id === id) {
      return trail;
    }
    if (child.kind === "folder") {
      const hit = findTrail(child, id, [...trail, child]);
      if (hit !== undefined) {
        return hit;
      }
    }
  }
  return undefined;
}

/**
 * Resolves a parent id to its folder.
 * @param fixture The fixture root.
 * @param parentId The folder id; null means the root.
 * @returns The folder.
 * @throws {Error} When no folder has that id.
 */
const requireFolder = (
  fixture: TreeFixtureFolder,
  parentId: string | null,
): TreeFixtureFolder => {
  const folder =
    parentId === null ? fixture : findFixtureFolder(fixture, parentId);
  if (folder === undefined) {
    throw new Error(`unknown folder: ${parentId}`);
  }
  return folder;
};

export {
  detachFixtureNode,
  findFixtureNode,
  findTrail,
  requireFolder,
  toVaultNode,
};
