// Writes the `extensionPack` list of this package: every VS Code extension in
// the monorepo, plus the Open VSX extensions listed in extensions.json.
//
// A workspace package is a VS Code extension when its package.json has both a
// `publisher` and an `engines.vscode` field. Its extension ID is
// `<publisher>.<name>`.
//
// Usage:
//   node scripts/sync-extension-pack.mjs           write the list
//   node scripts/sync-extension-pack.mjs --check   fail if the list is stale
//   node scripts/sync-extension-pack.mjs --paths   print each workspace extension's directory
//   node scripts/sync-extension-pack.mjs --names   print each workspace extension's package name
//   node scripts/sync-extension-pack.mjs --gallery print each extensions.json ID
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(packDir, "package.json");
const mode = process.argv[2];

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const workspace = JSON.parse(
  execFileSync("pnpm", ["-r", "list", "--depth", "-1", "--json"], {
    cwd: packDir,
    encoding: "utf8",
  }),
);

const members = workspace
  .filter(({ path }) => resolve(path) !== packDir)
  .map(({ path }) => ({ path, manifest: readJson(join(path, "package.json")) }))
  .filter(({ manifest }) => manifest.publisher && manifest.engines?.vscode)
  .map(({ path, manifest }) => ({
    path,
    name: manifest.name,
    id: `${manifest.publisher}.${manifest.name}`,
  }))
  .toSorted((a, b) => a.id.localeCompare(b.id));

// extensions.json groups IDs by topic; keys that start with "$" are notes.
// "$rejected" maps each extension that must never be in the pack to why.
const extensionsJson = readJson(join(packDir, "extensions.json"));
const rejected = extensionsJson.$rejected ?? {};
const gallery = Object.entries(extensionsJson)
  .filter(([key]) => !key.startsWith("$"))
  .flatMap(([, ids]) => ids);

const banned = gallery.filter((id) => Object.hasOwn(rejected, id));
if (banned.length > 0) {
  console.error(
    banned
      .map((id) => `extensions.json: ${id} is in $rejected: ${rejected[id]}`)
      .join("\n"),
  );
  process.exit(1);
}

if (mode === "--gallery") {
  for (const id of gallery) console.log(id);
  process.exit(0);
}

if (mode === "--paths" || mode === "--names") {
  for (const { path, name } of members)
    console.log(mode === "--paths" ? path : name);
  process.exit(0);
}

const pack = readJson(manifestPath);
const want = [
  ...new Set([...members.map(({ id }) => id), ...gallery]),
].toSorted((a, b) => a.localeCompare(b));
const have = pack.extensionPack ?? [];

if (JSON.stringify(have) === JSON.stringify(want)) {
  console.log(`extension pack: ${want.length} extensions, up to date`);
  process.exit(0);
}

if (mode === "--check") {
  console.error(
    [
      "extension pack is stale. Run `pnpm --filter ryans-extensions fix`.",
      `  have: ${JSON.stringify(have)}`,
      `  want: ${JSON.stringify(want)}`,
    ].join("\n"),
  );
  process.exit(1);
}

pack.extensionPack = want;
writeFileSync(manifestPath, `${JSON.stringify(pack, null, 2)}\n`);
console.log(`extension pack: wrote ${want.length} extensions`);
