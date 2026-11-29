// The scoring constants and character classes of fzf's matcher
// (junegunn/fzf, src/algo/algo.go), with its path scheme: a "/" is the
// strongest word boundary, so a match that starts a file or folder name
// scores highest.

/** Points for each matched character. */
const SCORE_MATCH = 16;
/** Penalty for the first skipped character of a gap. */
const SCORE_GAP_START = -3;
/** Penalty for each further skipped character. */
const SCORE_GAP_EXTENSION = -1;
/** A match right after a separator such as "-", "_" or ".". */
const BONUS_BOUNDARY = SCORE_MATCH / 2;
/** A match on a separator itself. */
const BONUS_NON_WORD = SCORE_MATCH / 2;
/** A match on camelCase or letter123 boundaries. */
const BONUS_CAMEL = BONUS_BOUNDARY + SCORE_GAP_EXTENSION;
/** The least bonus a character in a run of matches gets. */
const BONUS_CONSECUTIVE = -(SCORE_GAP_START + SCORE_GAP_EXTENSION);
/** The first character's bonus counts this many times. */
const FIRST_CHAR_MULTIPLIER = 2;
/** Path scheme: a match right after "/" (the start of a name). */
const BONUS_BOUNDARY_DELIMITER = BONUS_BOUNDARY + 2;
/** Path scheme: a match right after a space. */
const BONUS_BOUNDARY_WHITE = BONUS_BOUNDARY;

/** The classes fzf sorts characters into, in its order. */
const CharClass = {
  Delimiter: 2,
  Letter: 5,
  Lower: 3,
  NonWord: 1,
  Number: 6,
  Upper: 4,
  White: 0,
} as const;

type CharClassValue = (typeof CharClass)[keyof typeof CharClass];

const ASCII_LIMIT = 128;

const asciiClass = (char: string): CharClassValue => {
  if (char >= "a" && char <= "z") {
    return CharClass.Lower;
  }
  if (char >= "A" && char <= "Z") {
    return CharClass.Upper;
  }
  if (char >= "0" && char <= "9") {
    return CharClass.Number;
  }
  if (char === " " || char === "\t") {
    return CharClass.White;
  }
  return char === "/" || char === "\\"
    ? CharClass.Delimiter
    : CharClass.NonWord;
};

const unicodeClass = (char: string): CharClassValue => {
  if (/\p{Lu}/u.test(char)) {
    return CharClass.Upper;
  }
  if (/\p{Ll}/u.test(char)) {
    return CharClass.Lower;
  }
  if (/\p{L}/u.test(char)) {
    return CharClass.Letter;
  }
  if (/\p{N}/u.test(char)) {
    return CharClass.Number;
  }
  return /\s/u.test(char) ? CharClass.White : CharClass.NonWord;
};

/**
 * The class of one character.
 *
 * @param char - One character.
 * @returns Its class.
 */
const classOf = (char: string): CharClassValue =>
  (char.codePointAt(0) ?? 0) < ASCII_LIMIT
    ? asciiClass(char)
    : unicodeClass(char);

// A character that starts a word, after one that does not.
const boundaryBonus = (previous: CharClassValue): number => {
  if (previous === CharClass.White) {
    return BONUS_BOUNDARY_WHITE;
  }
  if (previous === CharClass.Delimiter) {
    return BONUS_BOUNDARY_DELIMITER;
  }
  return previous === CharClass.NonWord ? BONUS_BOUNDARY : 0;
};

/**
 * The bonus for matching a character, by its class and the class before it.
 * This is fzf's bonusFor.
 *
 * @param previous - The class of the character before; Delimiter at the
 * start of the text, so the first name of a path starts a word.
 * @param current - The class of the character.
 * @returns The bonus.
 */
const bonusFor = (
  previous: CharClassValue,
  current: CharClassValue,
): number => {
  if (current > CharClass.NonWord) {
    const bonus = boundaryBonus(previous);
    if (bonus > 0) {
      return bonus;
    }
  }
  if (
    (previous === CharClass.Lower && current === CharClass.Upper) ||
    (previous !== CharClass.Number && current === CharClass.Number)
  ) {
    return BONUS_CAMEL;
  }
  if (current === CharClass.NonWord || current === CharClass.Delimiter) {
    return BONUS_NON_WORD;
  }
  return current === CharClass.White ? BONUS_BOUNDARY_WHITE : 0;
};

/**
 * The bonus of every position of a text.
 *
 * @param text - The text, with its original case.
 * @returns One bonus per character (UTF-16 code unit).
 */
const bonusesOf = (text: string): Int8Array => {
  const bonuses = new Int8Array(text.length);
  let previous: CharClassValue = CharClass.Delimiter;
  for (let index = 0; index < text.length; index += 1) {
    const current = classOf(text.charAt(index));
    bonuses[index] = bonusFor(previous, current);
    previous = current;
  }
  return bonuses;
};

export {
  BONUS_BOUNDARY,
  BONUS_CONSECUTIVE,
  bonusesOf,
  bonusFor,
  CharClass,
  classOf,
  FIRST_CHAR_MULTIPLIER,
  SCORE_GAP_EXTENSION,
  SCORE_GAP_START,
  SCORE_MATCH,
};
