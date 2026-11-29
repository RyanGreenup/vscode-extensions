// Which folders the finder skips. VS Code's exclude settings are globs; the
// finder honours the common form "**/name" (a name anywhere in the tree),
// which covers .git, node_modules, target, dist and the like. Other globs are
// ignored rather than half-matched.

const ANYWHERE = "**/";
const ALWAYS = [".git"];

/**
 * The names to skip, from exclude settings such as files.exclude.
 *
 * @param settings - Each a map of glob to whether it is excluded.
 * @returns The names whose files and folders the finder skips.
 */
const excludedNames = (
  settings: readonly Readonly<Record<string, unknown>>[],
): Set<string> => {
  const names = new Set(ALWAYS);
  for (const setting of settings) {
    for (const [glob, on] of Object.entries(setting)) {
      const name = glob.startsWith(ANYWHERE) ? glob.slice(ANYWHERE.length) : "";
      if (on === true && name !== "" && !/[*?[\]{}/]/u.test(name)) {
        names.add(name);
      }
    }
  }
  return names;
};

export { excludedNames };
