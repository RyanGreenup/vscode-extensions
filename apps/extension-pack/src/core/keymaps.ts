// Finds Neovim mappings that make Neovim wait. When one mapping's keys are the
// start of another's in the same mode, Neovim cannot run the shorter one until
// `timeoutlen` passes or another key arrives.

/** One mapping: its mode, such as "n" or "x", and its keys. */
interface Keymap {
  readonly mode: string;
  readonly lhs: string;
}

/** A mapping whose keys start a longer mapping in the same mode. */
interface PrefixClash {
  readonly shorter: Keymap;
  readonly longer: Keymap;
}

/**
 * Find each mapping whose keys are a strict prefix of another mapping's keys
 * in the same mode.
 *
 * @param keymaps - The mappings, with `<leader>` already expanded.
 * @returns One entry for each clashing pair.
 */
const prefixClashes = (keymaps: readonly Keymap[]): readonly PrefixClash[] =>
  keymaps.flatMap((shorter) =>
    keymaps
      .filter(
        (longer) =>
          longer.mode === shorter.mode &&
          longer.lhs.length > shorter.lhs.length &&
          longer.lhs.startsWith(shorter.lhs),
      )
      .map((longer) => ({ longer, shorter })),
  );

export { prefixClashes };
export type { Keymap, PrefixClash };
