// Where the tab that edits a region claims to live. Ported from
// region-editor.lua: beside the source document, named after it, the region's
// kind and its anchor line, and ending in the extension of the region's
// language, which is what decides the tab's language mode.

/** The parts of a region that its name is built from. */
interface RegionIdentity {
  /** The line of the fence, bullet or heading that owns the region, 0-based. */
  anchorLine: number;
  kind: string;
  /** A fenced block's info string, "latex" for math, undefined otherwise. */
  lang: string | undefined;
}

// Info strings that spell a language out, mapped to the extension an editor
// reads it from. `latex` is what a math region reports.
const LANG_EXTENSIONS: Readonly<Record<string, string>> = {
  bash: "sh",
  csharp: "cs",
  golang: "go",
  javascript: "js",
  julia: "jl",
  latex: "tex",
  node: "js",
  perl: "pl",
  posix: "sh",
  "posix-shell": "sh",
  powershell: "ps1",
  pwsh: "ps1",
  python: "py",
  python3: "py",
  ruby: "rb",
  rust: "rs",
  shell: "sh",
  shellscript: "sh",
  typescript: "ts",
};

const DEFAULT_EXTENSION = "md";

const splitPath = (path: string): { directory: string; name: string } => {
  const slash = path.lastIndexOf("/");
  return slash === -1
    ? { directory: "", name: path }
    : { directory: path.slice(0, slash), name: path.slice(slash + 1) };
};

const splitName = (name: string): { extension: string; stem: string } => {
  const dot = name.lastIndexOf(".");
  return dot <= 0
    ? { extension: "", stem: name }
    : { extension: name.slice(dot + 1), stem: name.slice(0, dot) };
};

/**
 * The file extension for a region, without the dot.
 *
 * @param identity - The region.
 * @param sourceExtension - The source document's extension, used for prose.
 * @returns The extension.
 */
const regionExtension = (
  identity: Readonly<RegionIdentity>,
  sourceExtension: string,
): string => {
  const tag = identity.lang?.trim().toLowerCase() ?? "";
  if (tag !== "") {
    return LANG_EXTENSIONS[tag] ?? tag;
  }
  return sourceExtension === "" ? DEFAULT_EXTENSION : sourceExtension;
};

/**
 * The path of the tab that edits a region: beside the source, so tools that
 * walk up for a project root find the same one.
 *
 * @param sourcePath - The source document's path, with `/` separators.
 * @param identity - The region.
 * @returns The absolute path, for example `/notes/README.code-41.py`.
 */
const regionPath = (
  sourcePath: string,
  identity: Readonly<RegionIdentity>,
): string => {
  const { directory, name } = splitPath(sourcePath);
  const { extension, stem } = splitName(name);
  const base = `${stem === "" ? "markdown" : stem}.${identity.kind}-${String(identity.anchorLine)}`;
  const file = `${base}.${regionExtension(identity, extension)}`;
  // Absolute even for an untitled source, whose path is a bare name: a file
  // system URI cannot hold a relative one.
  const path = directory === "" ? file : `${directory}/${file}`;
  return path.startsWith("/") ? path : `/${path}`;
};

export { regionExtension, regionPath };
export type { RegionIdentity };
