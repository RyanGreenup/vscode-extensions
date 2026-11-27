// Downloads Microsoft's own releases of the Microsoft extensions in the pack
// from the Visual Studio Marketplace, because the copies on Open VSX can be a
// year or more behind.
//
// An extension is fetched when it is in extensions.json and its publisher is
// in "$marketplace". Its dependencies and pack members from those publishers
// are fetched too, so the editor does not pull older copies from Open VSX.
//
// For each extension it picks the newest stable release that is built for
// this platform (or for all platforms) and whose engines.vscode accepts the
// editor version.
//
// Usage:
//   node scripts/fetch-marketplace.mjs <editor version> <out dir>
//
// Prints the downloaded .vsix paths, dependencies first, one per line.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const QUERY_URL =
  "https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery";
// IncludeVersions | IncludeFiles | IncludeVersionProperties
const QUERY_FLAGS = 0x1 | 0x2 | 0x10;
const VSIX_ASSET = "Microsoft.VisualStudio.Services.VSIXPackage";

const [editorVersion, outDir] = process.argv.slice(2);
if (!editorVersion || !outDir) {
  console.error("usage: fetch-marketplace.mjs <editor version> <out dir>");
  process.exit(2);
}

const packDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const extensionsJson = JSON.parse(
  readFileSync(join(packDir, "extensions.json"), "utf8"),
);
const publishers = new Set(
  (extensionsJson.$marketplace ?? []).map((p) => p.toLowerCase()),
);
// Never fetch a rejected extension, even as another one's dependency.
const rejected = new Set(
  Object.keys(extensionsJson.$rejected ?? {}).map((id) => id.toLowerCase()),
);
const fromMicrosoft = (id) => publishers.has(id.split(".")[0].toLowerCase());
const roots = Object.entries(extensionsJson)
  .filter(([key]) => !key.startsWith("$"))
  .flatMap(([, ids]) => ids)
  .filter(fromMicrosoft);

const platform = `${process.platform === "win32" ? "win32" : process.platform}-${process.arch}`;

const parseVersion = (text) =>
  text
    .replace(/^[^\d]*/u, "")
    .split("-")[0]
    .split(".")
    .map(Number);

const compare = (a, b) => {
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0);
  }
  return 0;
};

// engines.vscode is "^x.y.z", ">=x.y.z" or "*"; each means "at least x.y.z".
const engineAccepts = (range) =>
  !range ||
  range.trim() === "*" ||
  compare(parseVersion(range), parseVersion(editorVersion)) <= 0;

const property = (version, key) =>
  (version.properties ?? []).find((p) => p.key === key)?.value;

const listProperty = (version, key) =>
  (property(version, key) ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

const query = async (id) => {
  const response = await fetch(QUERY_URL, {
    body: JSON.stringify({
      filters: [{ criteria: [{ filterType: 7, value: id }] }],
      flags: QUERY_FLAGS,
    }),
    headers: {
      Accept: "application/json;api-version=7.2-preview.1",
      "Content-Type": "application/json",
    },
    method: "POST",
  });
  if (!response.ok)
    throw new Error(`${id}: marketplace query ${response.status}`);
  const extension = (await response.json()).results?.[0]?.extensions?.[0];
  if (!extension) throw new Error(`${id}: not on the marketplace`);
  return extension;
};

const pickVersion = (id, extension) => {
  const version = extension.versions.find(
    (v) =>
      (v.targetPlatform === undefined || v.targetPlatform === platform) &&
      property(v, "Microsoft.VisualStudio.Code.PreRelease") !== "true" &&
      engineAccepts(property(v, "Microsoft.VisualStudio.Code.Engine")),
  );
  if (!version) {
    throw new Error(
      `${id}: no stable ${platform} release for ${editorVersion}`,
    );
  }
  return version;
};

const download = async (id, version) => {
  const url = version.files.find((f) => f.assetType === VSIX_ASSET)?.source;
  if (!url) throw new Error(`${id}@${version.version}: no .vsix asset`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${id}: download ${response.status}`);
  const path = join(outDir, `${id}-${version.version}.vsix`);
  writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  return path;
};

mkdirSync(outDir, { recursive: true });
const done = new Map();

// Depth first, so each dependency's path is printed before its dependents.
const fetchWithDependencies = async (id) => {
  const key = id.toLowerCase();
  if (done.has(key) || rejected.has(key)) return;
  done.set(key, undefined);
  const version = pickVersion(id, await query(id));
  const needs = [
    ...listProperty(
      version,
      "Microsoft.VisualStudio.Code.ExtensionDependencies",
    ),
    ...listProperty(version, "Microsoft.VisualStudio.Code.ExtensionPack"),
  ].filter(fromMicrosoft);
  for (const dependency of needs) await fetchWithDependencies(dependency);
  const path = await download(id, version);
  console.error(`marketplace: ${id} ${version.version}`);
  console.log(path);
};

for (const id of roots) await fetchWithDependencies(id);
