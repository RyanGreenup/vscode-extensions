// Decides which contributed setting defaults VS Code did not apply.
//
// The pack puts its settings under `contributes.configurationDefaults`. VS Code
// ignores a default there when the setting is application or machine scoped
// (for example `update.mode` or `telemetry.telemetryLevel`). Those settings
// must be written to the user settings file instead.

/** What VS Code reports for one setting, from `inspect()`. */
interface SettingState {
  readonly defaultValue?: unknown;
  readonly globalValue?: unknown;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Tell if `actual` already holds `wanted`. Objects match when every key of
 * `wanted` matches, because VS Code merges object defaults with the built-in
 * default. Arrays and other values must be equal.
 *
 * @param actual - The value VS Code has.
 * @param wanted - The value the pack wants.
 * @returns True when `actual` holds `wanted`.
 */
const covers = (actual: unknown, wanted: unknown): boolean => {
  if (isRecord(wanted)) {
    return (
      isRecord(actual) &&
      Object.entries(wanted).every(([key, value]) => covers(actual[key], value))
    );
  }
  if (Array.isArray(wanted)) {
    return (
      Array.isArray(actual) &&
      actual.length === wanted.length &&
      wanted.every((value, index) => covers(actual[index], value))
    );
  }
  return Object.is(actual, wanted);
};

/**
 * Find the settings to write to the user settings file. A setting is written
 * when VS Code did not apply its default and the user has not set it. A
 * setting that is not registered (its extension is not installed yet) and a
 * language override such as `[python]` are never written.
 *
 * @param wanted - The pack's `configurationDefaults`.
 * @param inspect - Reads what VS Code has for a setting.
 * @returns The settings to write, as key and value pairs.
 */
const settingsToSeed = (
  wanted: Readonly<Record<string, unknown>>,
  inspect: (key: string) => SettingState | undefined,
): (readonly [string, unknown])[] =>
  Object.entries(wanted).filter(([key, value]) => {
    if (key.startsWith("[")) {
      return false;
    }
    const state = inspect(key);
    return (
      state !== undefined &&
      state.defaultValue !== undefined &&
      state.globalValue === undefined &&
      !covers(state.defaultValue, value)
    );
  });

export type { SettingState };
export { covers, settingsToSeed };
