/* Canonical keymap (SPEC item 24): every builtin behavior is named, bound
 * to exactly one default key, and overridable per controller through
 * `options.keymap` (null disables an action). The runtime key -> action
 * lookup is built once at controller creation. */

/** The name of a builtin keyboard action. */
type BuiltinAction =
  | "moveNext"
  | "movePrev"
  | "ascend"
  | "descend"
  | "open"
  | "jumpFirst"
  | "jumpLast"
  | "filter"
  | "sort"
  | "mark"
  | "rename"
  | "delete"
  | "createNote"
  | "createFolder"
  | "cut"
  | "paste"
  | "newTab"
  | "prevTab"
  | "nextTab"
  | "closeTab";

/** Consumer override map: a string rebinds the action, null disables it. */
type RangerKeymap = Partial<Record<BuiltinAction, string | null>>;

/**
 * The default key of every builtin action. `f` focuses the filter (SPEC
 * item 13); `/` is unbound in the primitive, reserved for consumer extension
 * bindings (item 24). `jumpFirst` is the gg chord prefix; the chord
 * machinery stays in the dispatcher.
 */
const DEFAULT_KEYMAP: Record<BuiltinAction, string> = {
  moveNext: "j",
  movePrev: "k",
  ascend: "h",
  descend: "l",
  open: "Enter",
  jumpFirst: "g",
  jumpLast: "G",
  filter: "f",
  sort: "s",
  mark: " ",
  rename: "r",
  delete: "d",
  createNote: "n",
  createFolder: "N",
  cut: "x",
  paste: "p",
  newTab: "t",
  prevTab: "[",
  nextTab: "]",
  closeTab: "X",
};

/**
 * Fixed aliases, not remappable. They map keys to ACTIONS, not to other
 * keys, so remapping `moveNext` away from `j` never orphans ArrowDown.
 */
const ALIAS_ACTIONS: Record<string, BuiltinAction | undefined> = {
  ArrowDown: "moveNext",
  ArrowUp: "movePrev",
  ArrowLeft: "ascend",
  ArrowRight: "descend",
};

const TAB_ACTIONS: readonly BuiltinAction[] = [
  "newTab",
  "prevTab",
  "nextTab",
  "closeTab",
];

/** The keymap after overrides, plus the runtime lookup built from it. */
interface ResolvedKeymap {
  /* Action -> key after overrides; null means disabled. Footer hints
   * render from this so overrides show through (SPEC item 25). */
  resolved: Record<BuiltinAction, string | null>;
  /* Key -> action runtime lookup. Keys are shift-resolved before lookup
   * (see getActionForKey), so shifted defaults like N, G, X match. */
  keyToAction: ReadonlyMap<string, BuiltinAction>;
}

/*
 * SAFETY (both casts below): `Object.keys` types its result as `string[]`,
 * but the object is keyed by `BuiltinAction` only. The key order of the
 * object decides which binding wins a key conflict, so the keys must be read
 * from the object itself and not from a separate list.
 */

/**
 * Writes the consumer overrides into the resolved keymap.
 * @param resolved The keymap to update in place.
 * @param user The consumer overrides, in the order they were declared.
 * @returns The actions the consumer set, in that same order.
 */
const applyOverrides = (
  resolved: Record<BuiltinAction, string | null>,
  user: RangerKeymap | undefined,
): Set<BuiltinAction> => {
  const userSet = new Set<BuiltinAction>();
  if (user === undefined) {
    return userSet;
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see SAFETY above
  for (const action of Object.keys(user) as BuiltinAction[]) {
    const key = user[action];
    if (key !== undefined) {
      resolved[action] = key;
      userSet.add(action);
    }
  }
  return userSet;
};

/**
 * Builds the key to action lookup. Default-bound actions go in first, then
 * user overrides: on a key conflict the consumer's explicit binding wins
 * over a default.
 * @param resolved The keymap after overrides.
 * @param userSet The actions the consumer set.
 * @returns The lookup from key to action.
 */
const buildKeyLookup = (
  resolved: Record<BuiltinAction, string | null>,
  userSet: ReadonlySet<BuiltinAction>,
): Map<string, BuiltinAction> => {
  const keyToAction = new Map<string, BuiltinAction>();
  const insert = (action: BuiltinAction): void => {
    const key = resolved[action];
    if (key !== null) {
      keyToAction.set(key, action);
    }
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see SAFETY above
  for (const action of Object.keys(resolved) as BuiltinAction[]) {
    if (!userSet.has(action)) {
      insert(action);
    }
  }
  for (const action of userSet) {
    insert(action);
  }
  return keyToAction;
};

/**
 * Resolves the keymap of one controller.
 * @param user The consumer overrides: a string rebinds an action, null
 *   disables it.
 * @param tabsEnabled Whether tabs are on. The tab keys are dead while tabs
 *   are off, even under a user override.
 * @returns The resolved keymap and the key to action lookup.
 */
function resolveKeymap(
  user?: RangerKeymap,
  tabsEnabled = true,
): ResolvedKeymap {
  const resolved: Record<BuiltinAction, string | null> = { ...DEFAULT_KEYMAP };
  const userSet = applyOverrides(resolved, user);
  if (!tabsEnabled) {
    for (const action of TAB_ACTIONS) {
      resolved[action] = null;
    }
  }
  return { resolved, keyToAction: buildKeyLookup(resolved, userSet) };
}

export { ALIAS_ACTIONS, DEFAULT_KEYMAP, resolveKeymap };
export type { BuiltinAction, RangerKeymap, ResolvedKeymap };
