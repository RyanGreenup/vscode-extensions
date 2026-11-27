// Checks on the keybindings in package.json. This package has no runtime code:
// VS Code reads contributes.keybindings itself. These functions only back the
// unit tests.

/** One entry of contributes.keybindings, as far as these checks need. */
interface Keybinding {
  readonly key: string;
  readonly command: string;
  readonly when?: string;
}

/**
 * Split a key into its chords. A chord is one key press with its modifiers,
 * and chords are separated by spaces: "ctrl+k ctrl+g ctrl+s" has three.
 *
 * @param key - The `key` of a keybinding.
 * @returns The chords, in the order they are pressed.
 */
const chords = (key: string): readonly string[] => key.trim().split(/\s+/u);

const isPrefix = (short: readonly string[], long: readonly string[]): boolean =>
  short.every((chord, index) => chord === long[index]);

/**
 * Find the keybindings that can never run because a later one takes their
 * keys. For the chords pressed so far, VS Code picks the last binding in the
 * list whose `when` clause holds. So a later binding without a `when` clause
 * that shares a prefix with an earlier binding always wins over it: the
 * earlier binding either never completes or never starts.
 *
 * @param keybindings - The keybindings, in package.json order.
 * @returns Each unreachable binding with the later binding that hides it.
 */
const unreachable = (
  keybindings: readonly Keybinding[],
): readonly (readonly [Keybinding, Keybinding])[] =>
  keybindings.flatMap((earlier, index) => {
    const mine = chords(earlier.key);
    const hider = keybindings.slice(index + 1).find((later) => {
      const theirs = chords(later.key);
      return (
        later.when === undefined &&
        (isPrefix(mine, theirs) || isPrefix(theirs, mine))
      );
    });
    return hider === undefined ? [] : [[earlier, hider] as const];
  });

export { chords, unreachable };
export type { Keybinding };
