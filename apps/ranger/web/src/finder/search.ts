// One search after another, as the user types. Like fzf, a query that only
// adds to the last one searches the last results instead of every file: each
// added character can only narrow a match. A "!" breaks that rule, since a
// longer negated term rules out less, so such a query starts over.

import type { Candidate, Ranked } from "./rank";

import { rankFiles } from "./rank";

/** The outcome of one search, kept to narrow the next. */
interface Search {
  readonly candidates: readonly Candidate[];
  readonly query: string;
  readonly results: readonly Ranked[];
}

const narrows = (previous: Search, query: string): boolean =>
  previous.query.trim() !== "" &&
  query.startsWith(previous.query) &&
  !query.includes("!");

/**
 * Run a search, narrowing the previous one when the query allows it.
 *
 * @param previous - The last search over the same files, if any.
 * @param query - What the user typed.
 * @param candidates - Every file.
 * @returns The new search.
 */
const searchFiles = (
  previous: Search | undefined,
  query: string,
  candidates: readonly Candidate[],
): Search => {
  const reuse =
    previous !== undefined &&
    previous.candidates === candidates &&
    narrows(previous, query);
  const pool = reuse
    ? previous.results.map((ranked) => ranked.candidate)
    : candidates;
  return { candidates, query, results: rankFiles(query, pool) };
};

export { type Search, searchFiles };
