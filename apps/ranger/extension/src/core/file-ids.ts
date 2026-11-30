// The ids the page uses for files and folders. An id is a workspace folder
// index and the path below that folder: "<index>:<a/b/c>". The workspace
// folder itself has an empty path, "<index>:". The page treats ids as opaque.

/** A place in the workspace: a folder index and the names below it. */
interface FileLocation {
  /** The index of the workspace folder. */
  readonly root: number;
  /** The names from the workspace folder down; empty for the folder. */
  readonly path: readonly string[];
}

const SEPARATOR = ":";

/**
 * Write the id of a location.
 *
 * @param location - The location.
 * @returns Its id.
 */
const formatId = (location: FileLocation): string =>
  `${String(location.root)}${SEPARATOR}${location.path.join("/")}`;

/**
 * Read an id back into a location.
 *
 * @param id - An id that formatId wrote.
 * @returns The location.
 * @throws {Error} When the id is not one formatId writes.
 */
const parseId = (id: string): FileLocation => {
  const at = id.indexOf(SEPARATOR);
  const root = Number(id.slice(0, at));
  if (at < 1 || !Number.isInteger(root) || root < 0) {
    throw new Error(`Not a file id: ${id}`);
  }
  const rest = id.slice(at + 1);
  return { path: rest === "" ? [] : rest.split("/"), root };
};

/**
 * The location of a child.
 *
 * @param parent - The folder.
 * @param name - The child's name.
 * @returns Where the child is.
 */
const childOf = (parent: FileLocation, name: string): FileLocation => ({
  path: [...parent.path, name],
  root: parent.root,
});

/**
 * The name of a location: its last path name, or undefined for a workspace
 * folder.
 *
 * @param location - The location.
 * @returns The name.
 */
const nameOf = (location: FileLocation): string | undefined =>
  location.path.at(-1);

/**
 * The folders that hold a location, from the workspace folder down, without
 * the location itself.
 *
 * @param location - The location.
 * @returns The folders that hold it.
 */
const ancestorsOf = (location: FileLocation): FileLocation[] =>
  location.path.map((_name, depth) => ({
    path: location.path.slice(0, depth),
    root: location.root,
  }));

/**
 * Whether a location is a folder or anything below it.
 *
 * @param location - The location to test.
 * @param folder - The folder.
 * @returns True when location is folder or is inside it.
 */
const isWithin = (location: FileLocation, folder: FileLocation): boolean =>
  location.root === folder.root &&
  folder.path.length <= location.path.length &&
  folder.path.every((name, depth) => location.path[depth] === name);

/**
 * The location of a path below a workspace folder. Both paths are URI
 * paths, "/"-separated.
 *
 * @param root - The index of the workspace folder.
 * @param folderPath - The workspace folder's path.
 * @param path - The path of a file or folder.
 * @returns Its location, or undefined when the path is not below the folder.
 */
const locationBelow = (
  root: number,
  folderPath: string,
  path: string,
): FileLocation | undefined => {
  const base = folderPath.endsWith("/") ? folderPath : `${folderPath}/`;
  if (path !== folderPath && !path.startsWith(base)) {
    return undefined;
  }
  const names = path.slice(base.length).split("/");
  return { path: names.filter((name) => name !== ""), root };
};

export {
  ancestorsOf,
  childOf,
  type FileLocation,
  formatId,
  isWithin,
  locationBelow,
  nameOf,
  parseId,
};
