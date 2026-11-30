// Turborepo generators. Run `pnpm gen:extension` (or `pnpm turbo gen
// vscode-extension`) from the repository root.
//
// The vscode-extension generator scaffolds apps/<name>/ with the same layout as
// apps/vscode-extension-template: a pure library (lib), an optional citty CLI
// (cli), and the VS Code extension (extension). Afterwards it adds the
// extension to the root test:e2e filter, installs, syncs the extension pack
// (apps/extension-pack) so it lists the new extension, and formats the files.

import type { PlopTypes } from "@turbo/gen";

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const KEBAB_CASE = /^[a-z][\da-z]*(?:-[\da-z]+)*$/u;

interface ExtensionAnswers {
  description: string;
  displayName: string;
  name: string;
  withCli: boolean;
}

const isExtensionAnswers = (answers: unknown): answers is ExtensionAnswers =>
  typeof answers === "object" &&
  answers !== null &&
  "name" in answers &&
  typeof answers.name === "string";

// Free text lands inside JSON and TypeScript string literals unescaped.
const validateFreeText = (input: string): string | true =>
  input.trim() === ""
    ? "Must not be empty"
    : /["\\`]/u.test(input)
      ? "Must not contain double quotes, backslashes or backticks"
      : true;

const titleFromKebab = (name: string): string =>
  name
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

/**
 * Add the generated extension, and its CLI if any, to the root test:e2e filter.
 *
 * @param content - The root package.json.
 * @param answers - The prompt answers.
 * @returns The package.json with the new --filter flags added.
 */
const addE2eFilter = (content: string, answers: unknown): string => {
  if (!isExtensionAnswers(answers)) {
    return content;
  }
  const manifest = JSON.parse(content) as {
    scripts: Record<string, string>;
  };
  const packages = answers.withCli
    ? [`@ryangreenup/${answers.name}-cli`, answers.name]
    : [answers.name];
  const current = (manifest.scripts["test:e2e"] ?? "turbo run test:e2e").split(
    " ",
  );
  const added = packages
    .map((name) => `--filter=${name}`)
    .filter((filter) => !current.includes(filter));
  manifest.scripts["test:e2e"] = [...current, ...added].join(" ");

  return `${JSON.stringify(manifest, null, 2)}\n`;
};

export default function generator(plop: PlopTypes.NodePlopAPI): void {
  plop.setGenerator("vscode-extension", {
    description:
      "A VS Code extension in apps/<name>/: library, optional CLI, extension",
    prompts: [
      {
        message: "Extension name (kebab-case, also the command prefix):",
        name: "name",
        type: "input",
        validate: (input: string) => {
          if (!KEBAB_CASE.test(input)) {
            return "Use kebab-case, e.g. my-extension";
          }
          if (existsSync(join(plop.getDestBasePath(), "apps", input))) {
            return `apps/${input} already exists`;
          }

          return true;
        },
      },
      {
        default: (answers: { name: string }) => titleFromKebab(answers.name),
        message: "Display name (shown in the marketplace and command palette):",
        name: "displayName",
        type: "input",
        validate: validateFreeText,
      },
      {
        default: "A VS Code extension",
        message: "One-line description:",
        name: "description",
        type: "input",
        validate: validateFreeText,
      },
      {
        default: true,
        message: "Include a CLI package (citty)?",
        name: "withCli",
        type: "confirm",
      },
    ],
    actions: (answers) => {
      const actions: PlopTypes.ActionType[] = [
        {
          base: "templates/vscode-extension/lib",
          destination: "{{ turbo.paths.root }}/apps/{{ name }}/lib",
          globOptions: { dot: true },
          templateFiles: "templates/vscode-extension/lib/**/*",
          stripExtensions: ["hbs"],
          type: "addMany",
        },
        {
          base: "templates/vscode-extension/extension",
          destination: "{{ turbo.paths.root }}/apps/{{ name }}/extension",
          // addMany only strips .hbs when another extension is left, so the
          // justfile has its own add action below.
          globOptions: { dot: true, ignore: ["**/justfile.hbs"] },
          templateFiles: "templates/vscode-extension/extension/**/*",
          stripExtensions: ["hbs"],
          type: "addMany",
        },
        {
          path: "{{ turbo.paths.root }}/apps/{{ name }}/extension/justfile",
          templateFile: "templates/vscode-extension/extension/justfile.hbs",
          type: "add",
        },
      ];
      if (isExtensionAnswers(answers) && answers.withCli) {
        actions.push({
          base: "templates/vscode-extension/cli",
          destination: "{{ turbo.paths.root }}/apps/{{ name }}/cli",
          globOptions: { dot: true },
          templateFiles: "templates/vscode-extension/cli/**/*",
          stripExtensions: ["hbs"],
          type: "addMany",
        });
      }
      actions.push(
        {
          path: "{{ turbo.paths.root }}/package.json",
          transform: addE2eFilter,
          type: "modify",
        },
        (data) => {
          const root = plop.getDestBasePath();
          const name = isExtensionAnswers(data) ? data.name : "";
          execFileSync("pnpm", ["install"], { cwd: root, stdio: "inherit" });
          // The extension pack lists every workspace extension, and its lint
          // fails while the new one is missing. Its sync reads `pnpm list`,
          // so it has to run after the install.
          execFileSync(
            "node",
            ["apps/extension-pack/scripts/sync-extension-pack.mjs"],
            { cwd: root, stdio: "inherit" },
          );
          execFileSync(
            "pnpm",
            [
              "exec",
              "oxfmt",
              "-c",
              "packages/oxlint-config/oxfmt.json",
              "--write",
              `apps/${name}`,
              "apps/extension-pack/package.json",
              "package.json",
            ],
            { cwd: root, stdio: "inherit" },
          );

          return `Installed, added to the extension pack, and formatted apps/${name}. Next: pnpm turbo run build lint check-types test --filter='./apps/${name}/*'`;
        },
      );

      return actions;
    },
  });
}
