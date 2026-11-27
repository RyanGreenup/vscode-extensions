// Names and labels for the file browser: checking a name the user typed,
// finding a free name for a copy, and the size and date the page shows.

const UNIT = 1024;
const UNITS = ["B", "KB", "MB", "GB", "TB"] as const;
const ONE_DECIMAL_BELOW = 10;

/**
 * Check a file or folder name the user typed.
 *
 * @param name - The name, as typed.
 * @returns The name without surrounding space.
 * @throws {Error} When the name is empty, is "." or "..", or holds a slash.
 */
const checkName = (name: string): string => {
  const trimmed = name.trim();
  if (trimmed === "" || trimmed === "." || trimmed === "..") {
    throw new Error(`"${name}" is not a valid name`);
  }
  if (/[/\\]/u.test(trimmed)) {
    throw new Error("A name cannot hold a slash");
  }
  return trimmed;
};

// "notes.md" to ["notes", ".md"]; a dot file or a name with no dot has no
// extension.
const splitExtension = (name: string): readonly [string, string] => {
  const dot = name.lastIndexOf(".");
  return dot <= 0 ? [name, ""] : [name.slice(0, dot), name.slice(dot)];
};

/**
 * A name for a copy that no item in the target folder has yet: the name
 * itself when it is free, then "name copy.ext", "name copy 2.ext", and so on.
 *
 * @param name - The name of the item being copied.
 * @param taken - The names already in the target folder.
 * @returns A free name.
 */
const copyName = (name: string, taken: ReadonlySet<string>): string => {
  if (!taken.has(name)) {
    return name;
  }
  const [stem, extension] = splitExtension(name);
  let candidate = `${stem} copy${extension}`;
  let count = 1;
  while (taken.has(candidate)) {
    count += 1;
    candidate = `${stem} copy ${String(count)}${extension}`;
  }
  return candidate;
};

/**
 * Write a size in bytes for people: "512 B", "1.5 KB", "12 MB".
 *
 * @param bytes - The size.
 * @returns The label.
 */
const formatSize = (bytes: number): string => {
  let value = bytes;
  let unit = 0;
  while (value >= UNIT && unit < UNITS.length - 1) {
    value /= UNIT;
    unit += 1;
  }
  const digits = unit > 0 && value < ONE_DECIMAL_BELOW ? 1 : 0;
  return `${value.toFixed(digits)} ${UNITS[unit] ?? "B"}`;
};

const pad = (value: number): string => String(value).padStart(2, "0");

/**
 * Write a modification time in local time: "2026-11-27 18:05".
 *
 * @param time - Milliseconds since the epoch.
 * @returns The label.
 */
const formatUpdated = (time: number): string => {
  const date = new Date(time);
  const day = `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export { checkName, copyName, formatSize, formatUpdated };
