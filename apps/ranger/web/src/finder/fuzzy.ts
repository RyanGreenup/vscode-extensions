// fzf's FuzzyMatchV2: the best-scoring way to match a pattern as a
// subsequence of a text, found with a Smith-Waterman style table. Ranking a
// list only needs the score; the positions to highlight walk the table back,
// so they are found only for the rows on screen.

import {
  BONUS_BOUNDARY,
  BONUS_CONSECUTIVE,
  FIRST_CHAR_MULTIPLIER,
  SCORE_GAP_EXTENSION,
  SCORE_GAP_START,
  SCORE_MATCH,
} from "./scoring";

/** A text prepared for matching. */
interface Subject {
  /** The text in lower case, for case-insensitive patterns. */
  readonly lower: string;
  /** The text as it is, for patterns with an upper-case letter. */
  readonly text: string;
  /** The bonus of each position; see bonusesOf. */
  readonly bonuses: Int8Array;
}

/**
 * One match in progress: the pattern, the text in the case to compare, and
 * the table over the span where the pattern can match. Row r, column c
 * holds the best score of pattern[0..r] ending at or before
 * text[first + c], and the length of the run of matches that ends there.
 */
interface Match {
  readonly bonuses: Int8Array;
  readonly first: number;
  readonly pattern: string;
  readonly runs: Int32Array;
  readonly scores: Int32Array;
  readonly text: string;
  readonly width: number;
}

/** One cell of the table, before it is stored. */
interface Cell {
  readonly run: number;
  readonly score: number;
}

const NO_MATCH: Cell = { run: 0, score: 0 };

/**
 * Find the span from the first possible start to the last possible end of
 * the pattern, or undefined when it is not a subsequence of the text.
 *
 * @param pattern - The pattern, already in the case to compare.
 * @param text - The text, in the same case.
 * @returns The first and last index the match can use.
 */
const spanOf = (
  pattern: string,
  text: string,
): { readonly first: number; readonly last: number } | undefined => {
  let at = -1;
  let first = -1;
  for (const char of pattern) {
    at = text.indexOf(char, at + 1);
    if (at < 0) {
      return undefined;
    }
    first = first < 0 ? at : first;
  }
  return { first, last: text.lastIndexOf(pattern.at(-1) ?? "") };
};

const bonusAt = (match: Match, column: number): number =>
  match.bonuses[match.first + column] ?? 0;

// The score of matching pattern[row] at a column, coming from the cell up
// and to the left. fzf's rule: a run of matches keeps the bonus of its first
// character, unless this character starts a stronger word.
const diagonal = (match: Match, row: number, column: number): Cell => {
  const bonus = bonusAt(match, column);
  if (row === 0) {
    return { run: 1, score: SCORE_MATCH + bonus * FIRST_CHAR_MULTIPLIER };
  }
  const above = (row - 1) * match.width + column - 1;
  const before = column > 0 ? (match.scores[above] ?? 0) : 0;
  if (before <= 0) {
    return NO_MATCH;
  }
  const run = (match.runs[above] ?? 0) + 1;
  const runBonus = bonusAt(match, column - run + 1);
  if (bonus >= BONUS_BOUNDARY && bonus > runBonus) {
    return { run: 1, score: before + SCORE_MATCH + bonus };
  }
  const kept = Math.max(bonus, BONUS_CONSECUTIVE, runBonus);
  return { run, score: before + SCORE_MATCH + kept };
};

// One cell of a row: take the match when it scores at least as much as
// skipping the character. A skip costs more to start a gap than to extend
// one.
const nextCell = (
  match: Match,
  at: { readonly column: number; readonly row: number },
  inGap: boolean,
): Cell => {
  const { column, row } = at;
  const isHit =
    match.text.charAt(match.first + column) === match.pattern.charAt(row);
  const taken = isHit ? diagonal(match, row, column) : NO_MATCH;
  const penalty: number = inGap ? SCORE_GAP_EXTENSION : SCORE_GAP_START;
  const previous: number =
    column > 0 ? (match.scores[row * match.width + column - 1] ?? 0) : 0;
  const skipped: number = column > 0 ? previous + penalty : 0;
  if (taken.score > 0 && taken.score >= skipped) {
    return taken;
  }
  return { run: 0, score: Math.max(skipped, 0) };
};

// Fill one row of the table. A cell with no run is in a gap.
const fillRow = (match: Match, row: number): void => {
  let inGap = false;
  for (let column = 0; column < match.width; column += 1) {
    const cell = nextCell(match, { column, row }, inGap);
    match.scores[row * match.width + column] = cell.score;
    match.runs[row * match.width + column] = cell.run;
    inGap = cell.run === 0;
  }
};

// One table, reused by every score: ranking tens of thousands of paths per
// key press would otherwise allocate a table for each. Matching is
// synchronous, so no two matches use it at once.
const scratch = { runs: new Int32Array(0), scores: new Int32Array(0) };

const tablesOf = (
  size: number,
  fresh: boolean,
): { readonly runs: Int32Array; readonly scores: Int32Array } => {
  if (fresh) {
    return { runs: new Int32Array(size), scores: new Int32Array(size) };
  }
  if (scratch.scores.length < size) {
    scratch.runs = new Int32Array(size * 2);
    scratch.scores = new Int32Array(size * 2);
  }
  return scratch;
};

/** How to compare. */
interface Compare {
  /** Compare with the text's own case. */
  readonly caseSensitive: boolean;
  /** Use a table of its own rather than the shared one. */
  readonly fresh: boolean;
}

/**
 * Match a pattern against a text and fill the table.
 *
 * @param pattern - The pattern, in the case to compare.
 * @param subject - The text.
 * @param compare - The case to compare in, and whether to share the table.
 * @returns The filled match, or undefined when there is none.
 */
const fill = (
  pattern: string,
  subject: Subject,
  compare: Compare,
): Match | undefined => {
  const text = compare.caseSensitive ? subject.text : subject.lower;
  const span = spanOf(pattern, text);
  if (span === undefined) {
    return undefined;
  }
  const width = span.last - span.first + 1;
  const match: Match = {
    bonuses: subject.bonuses,
    first: span.first,
    pattern,
    text,
    width,
    ...tablesOf(width * pattern.length, compare.fresh),
  };
  for (let row = 0; row < pattern.length; row += 1) {
    fillRow(match, row);
  }
  return match;
};

const scoreAt = (match: Match, row: number, column: number): number =>
  match.scores[row * match.width + column] ?? 0;

// The column of the best score in the last row; the first one on a tie.
const bestColumn = (match: Match): number => {
  const row = match.pattern.length - 1;
  let best = 0;
  for (let column = 1; column < match.width; column += 1) {
    if (scoreAt(match, row, column) > scoreAt(match, row, best)) {
      best = column;
    }
  }
  return best;
};

/**
 * The fuzzy score of a pattern in a text.
 *
 * @param pattern - The pattern, in the case to compare.
 * @param subject - The text.
 * @param caseSensitive - Compare with the text's own case.
 * @returns The score, or undefined when the pattern does not match.
 */
const fuzzyScore = (
  pattern: string,
  subject: Subject,
  caseSensitive: boolean,
): number | undefined => {
  const match = fill(pattern, subject, { caseSensitive, fresh: false });
  if (match === undefined) {
    return undefined;
  }
  const score = scoreAt(match, pattern.length - 1, bestColumn(match));
  return score > 0 ? score : undefined;
};

// Whether the walk back takes the character at this cell: it must beat the
// cell up and to the left, and beat skipping it (or tie with a skip while
// inside a run of matches).
const takes = (
  match: Match,
  at: { readonly column: number; readonly row: number },
  preferMatch: boolean,
): boolean => {
  const { column, row } = at;
  const score = scoreAt(match, row, column);
  const up = row > 0 && column > 0 ? scoreAt(match, row - 1, column - 1) : 0;
  const left = column > 0 ? scoreAt(match, row, column - 1) : 0;
  return score > up && (score > left || (score === left && preferMatch));
};

/**
 * The positions a fuzzy match takes in its text, by fzf's backtrack: walk
 * back from the best cell of the last row, one column at a time.
 *
 * @param pattern - The pattern, in the case to compare.
 * @param subject - The text.
 * @param caseSensitive - Compare with the text's own case.
 * @returns The positions, ascending; empty when there is no match.
 */
const fuzzyPositions = (
  pattern: string,
  subject: Subject,
  caseSensitive: boolean,
): number[] => {
  const match = fill(pattern, subject, { caseSensitive, fresh: true });
  if (match === undefined) {
    return [];
  }
  const positions: number[] = [];
  const at = { column: bestColumn(match), row: pattern.length - 1 };
  let preferMatch = true;
  while (at.column >= 0 && positions.length < pattern.length) {
    const cell = at.row * match.width + at.column;
    if (takes(match, at, preferMatch)) {
      positions.push(match.first + at.column);
      at.row = Math.max(at.row - 1, 0);
    }
    preferMatch =
      (match.runs[cell] ?? 0) > 1 ||
      (match.runs[cell + match.width + 1] ?? 0) > 0;
    at.column -= 1;
  }
  return positions.toReversed();
};

/**
 * Whether a pattern is a subsequence of a text, without scoring it.
 *
 * @param pattern - The pattern, in the case to compare.
 * @param text - The text, in the same case.
 * @returns True when every character appears, in order.
 */
const isSubsequence = (pattern: string, text: string): boolean =>
  spanOf(pattern, text) !== undefined;

export { fuzzyPositions, fuzzyScore, isSubsequence, type Subject };
