// Rank files against a query, as fzf does with --scheme=path: every term
// must match and the scores add up. Ties go to the path whose file name
// holds the match ("pathname"), then to the shorter path ("length"), then to
// the path that sorts first.

import type { FoundFile } from "../protocol";
import type { Subject } from "./fuzzy";
import type { Term } from "./query";

import { parseQuery, termFitsName, termPositions, termScore } from "./query";
import { bonusesOf } from "./scoring";

/** A file prepared for matching. */
interface Candidate {
  readonly file: FoundFile;
  readonly subject: Subject;
}

/** A file that matched, with its score. */
interface Ranked {
  readonly candidate: Candidate;
  /** Every term matches inside the file name alone. */
  readonly inName: boolean;
  readonly score: number;
}

const nameOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

/**
 * Prepare files for matching. Sorted by path, which is the order of an
 * empty query.
 *
 * @param files - The files from the extension.
 * @returns The candidates.
 */
const prepareFiles = (files: readonly FoundFile[]): Candidate[] =>
  files
    .map((file) => ({
      file,
      subject: {
        bonuses: bonusesOf(file.path),
        lower: file.path.toLowerCase(),
        text: file.path,
      },
    }))
    .toSorted((left, right) => left.file.path.localeCompare(right.file.path));

// The total score of all terms, or undefined when one rules the file out.
const totalScore = (
  terms: readonly Term[],
  subject: Subject,
): number | undefined => {
  let total = 0;
  for (const term of terms) {
    const score = termScore(term, subject);
    if (score === undefined) {
      return undefined;
    }
    total += score;
  }
  return total;
};

const byRank = (left: Ranked, right: Ranked): number =>
  right.score - left.score ||
  Number(right.inName) - Number(left.inName) ||
  left.candidate.file.path.length - right.candidate.file.path.length ||
  left.candidate.file.path.localeCompare(right.candidate.file.path);

/**
 * Rank candidates against a query.
 *
 * @param query - What the user typed, in fzf's extended syntax.
 * @param candidates - The prepared files, in path order.
 * @returns The matches, best first. A blank query matches every file, in
 * path order.
 */
const rankFiles = (
  query: string,
  candidates: readonly Candidate[],
): Ranked[] => {
  const terms = parseQuery(query);
  if (terms.length === 0) {
    return candidates.map((candidate) => ({
      candidate,
      inName: true,
      score: 0,
    }));
  }
  const ranked: Ranked[] = [];
  for (const candidate of candidates) {
    const score = totalScore(terms, candidate.subject);
    if (score !== undefined) {
      const name = nameOf(candidate.file.path);
      const inName = terms.every((term) => termFitsName(term, name));
      ranked.push({ candidate, inName, score });
    }
  }
  return ranked.toSorted(byRank);
};

/**
 * The positions to highlight in a matched path.
 *
 * @param query - The query it matched.
 * @param candidate - The file.
 * @returns The positions, ascending and without repeats.
 */
const highlightsOf = (query: string, candidate: Candidate): number[] => {
  const positions = new Set<number>();
  for (const term of parseQuery(query)) {
    for (const position of termPositions(term, candidate.subject)) {
      positions.add(position);
    }
  }
  return [...positions].toSorted((left, right) => left - right);
};

export { type Candidate, highlightsOf, prepareFiles, type Ranked, rankFiles };
