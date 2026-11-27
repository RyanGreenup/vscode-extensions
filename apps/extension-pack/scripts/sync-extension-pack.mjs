// Writes the `extensionPack` list of this package from the workspace, so that
// every VS Code extension in the monorepo is part of the pack.
//
// A workspace package is a VS Code extension when its package.json has both a
// `publisher` and an `engines.vscode` field. Its extension ID is
// `<publisher>.<name>`.
//
// Usage:
//   node scripts/sync-extension-pack.mjs           write the list
//   node scripts/sync-extension-pack.mjs --check   fail if the list is stale
//   node scripts/sync-extension-pack.mjs --paths   print each extension's directory
//   node scripts/sync-extension-pack.mjs --names   print each extension's package name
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

if (mode === "--paths" || mode === "--names") {
  for (const { path, name } of members)
    console.log(mode === "--paths" ? path : name);
  process.exit(0);
}

const pack = readJson(manifestPath);
const want = members.map(({ id }) => id);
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
