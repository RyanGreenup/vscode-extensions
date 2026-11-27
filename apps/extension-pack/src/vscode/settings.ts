// Writes the settings that a contributed default cannot hold to the user
// settings file.

import type { ExtensionContext } from "vscode";

import { ConfigurationTarget, commands, extensions, workspace } from "vscode";

import { settingsToSeed } from "../core/settings.js";

const NEOVIM_EXTENSION = "asvetliakov.vscode-neovim";
const NEOVIM_INIT_SETTING = "vscode-neovim.neovimInitVimPaths.linux";

/** The part of the extension context that the settings code uses. */
type SettingsContext = Pick<ExtensionContext, "asAbsolutePath"> & {
  readonly extension: { readonly packageJSON: unknown };
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const contributedDefaults = (
  packageJson: unknown,
): Readonly<Record<string, unknown>> => {
  const contributes = isRecord(packageJson) ? packageJson["contributes"] : {};
  const defaults = isRecord(contributes)
    ? contributes["configurationDefaults"]
    : {};
  return isRecord(defaults) ? defaults : {};
};

/**
 * Save the user settings file if it has unsaved changes. VS Code refuses to
 * write a setting while the file is dirty, and on a fresh profile another
 * extension's startup write can leave it so.
 */
const saveDirtyUserSettings = async (): Promise<void> => {
  const dirty = workspace.textDocuments.filter(
    (document) =>
      document.isDirty &&
      document.uri.scheme === "vscode-userdata" &&
      document.uri.path.endsWith("/settings.json"),
  );
  await Promise.all(
    dirty.map(async (document) => {
      await document.save();
    }),
  );
};

/**
 * Write each contributed default that VS Code did not apply to the user
 * settings, unless the user already set it. So the user can still change any
 * of these settings; deleting one writes it again at the next start.
 *
 * @param context - The extension context, for the package manifest.
 * @returns The keys that were written.
 */
const seedUnappliedDefaults = async (
  context: SettingsContext,
): Promise<readonly string[]> => {
  await saveDirtyUserSettings();
  const config = workspace.getConfiguration();
  const toSeed = settingsToSeed(
    contributedDefaults(context.extension.packageJSON),
    (key) => config.inspect(key),
  );
  for (const [key, value] of toSeed) {
    // One write at a time: concurrent writes to settings.json conflict.
    // oxlint-disable-next-line no-await-in-loop
    await config.update(key, value, ConfigurationTarget.Global);
  }
  return toSeed.map(([key]) => key);
};

/**
 * Point vscode-neovim at the init file shipped in this pack, so it never reads
 * ~/.config/nvim. The path holds the pack version, so it is written whenever it
 * changes, and vscode-neovim restarts to load it.
 *
 * @param context - The extension context, to find the init file.
 */
const pointNeovimAtInit = async (context: SettingsContext): Promise<void> => {
  const initPath = context.asAbsolutePath("nvim/init.lua");
  const config = workspace.getConfiguration();
  if (config.inspect(NEOVIM_INIT_SETTING)?.globalValue === initPath) {
    return;
  }
  await config.update(
    NEOVIM_INIT_SETTING,
    initPath,
    ConfigurationTarget.Global,
  );
  if (extensions.getExtension(NEOVIM_EXTENSION)?.isActive === true) {
    await commands.executeCommand("vscode-neovim.restart");
  }
};

export type { SettingsContext };
export { pointNeovimAtInit, seedUnappliedDefaults };
