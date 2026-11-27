import type { BuiltinAction, RangerKeymap } from "./keymap";

/** One entry of the key hint strip: the keys of a group and what they do. */
interface RangerHint {
  keys: string[];
  label: string;
}

/*
 * Which builtin actions each hint groups, in display order. Hints render the
 * resolved keymap, so overrides and disabled actions show through: an action
 * mapped to null contributes no key, and a hint with no keys left is dropped.
 */
const HINT_SPECS: readonly {
  readonly actions: readonly BuiltinAction[];
  readonly label: string;
}[] = [
  { actions: ["moveNext", "movePrev"], label: "move" },
  { actions: ["ascend", "descend"], label: "level" },
  { actions: ["open"], label: "open" },
  { actions: ["jumpFirst", "jumpLast"], label: "jump" },
  { actions: ["filter"], label: "filter" },
  { actions: ["sort"], label: "sort" },
  { actions: ["mark"], label: "mark" },
  { actions: ["createNote", "createFolder"], label: "new" },
  { actions: ["rename"], label: "rename" },
  { actions: ["delete"], label: "delete" },
  { actions: ["cut", "paste"], label: "cut/paste" },
  { actions: ["newTab"], label: "tab" },
];

/*
 * A label a person can read: the gg chord prefix doubles, and space and
 * Enter are spelled out.
 */
const keyLabel = (action: BuiltinAction, keyValue: string): string => {
  if (action === "jumpFirst") {
    return keyValue + keyValue;
  }
  if (keyValue === " ") {
    return "space";
  }
  if (keyValue === "Enter") {
    return "enter";
  }
  return keyValue;
};

/**
 * Builds the key hints for a resolved keymap.
 * @param keymap The keymap the controller resolved, overrides included.
 * @returns The hints in display order, without the groups that have no key.
 */
const buildHints = (keymap: Readonly<RangerKeymap>): RangerHint[] => {
  const hints: RangerHint[] = [];
  for (const spec of HINT_SPECS) {
    const keys: string[] = [];
    for (const action of spec.actions) {
      const keyValue = keymap[action];
      if (typeof keyValue === "string") {
        keys.push(keyLabel(action, keyValue));
      }
    }
    if (keys.length > 0) {
      hints.push({ keys, label: spec.label });
    }
  }
  return hints;
};

export { buildHints };
export type { RangerHint };
