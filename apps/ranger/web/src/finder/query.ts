// fzf's extended search syntax. Terms are separated by spaces and must all
// match, in any order:
//
//   app         fuzzy match
//   'app        exact match (a substring)
//   ^src        the path starts with "src"
//   .ts$        the path ends with ".ts"
//   !test       the path does not contain "test"
//
// Smart case, as in fzf: a term is case-sensitive only when it has an upper
// case letter.

import type { Subject } from "./fuzzy";

import { fuzzyPositions, fuzzyScore, isSubsequence } from "./fuzzy";
import {
  BONUS_CONSECUTIVE,
  FIRST_CHAR_MULTIPLIER,
  SCORE_MATCH,
} from "./scoring";

/** How a term matches. */
type TermKind = "exact" | "fuzzy" | "prefix" | "suffix" | "whole";

/** One term of a query. */
interface Term {
  readonly caseSensitive: boolean;
  readonly kind: TermKind;
  /** The path must not match the term. */
  readonly negate: boolean;
  /** The text to match, lower case unless the term is case-sensitive. */
  readonly text: string;
}

const kindOf = (
  token: string,
  negate: boolean,
): { readonly kind: TermKind; readonly text: string } => {
  if (token.startsWith("'")) {
    return { kind: "exact", text: token.slice(1) };
  }
  const prefix = token.startsWith("^");
  const suffix = token.length > 1 && token.endsWith("$");
  const text = token.slice(prefix ? 1 : 0, suffix ? -1 : undefined);
  if (prefix && suffix) {
    return { kind: "whole", text };
  }
  if (prefix || suffix) {
    return { kind: prefix ? "prefix" : "suffix", text };
  }
  // fzf: a negated term matches exactly; a fuzzy "not" would hide too much.
  return { kind: negate ? "exact" : "fuzzy", text };
};

/**
 * Read a query into terms.
 *
 * @param query - What the user typed.
 * @returns The terms; empty when the query is blank.
 */
const parseQuery = (query: string): Term[] =>
  query
    .split(/\s+/u)
    .filter((token) => token !== "" && token !== "!")
    .map((token) => {
      const negate = token.startsWith("!");
      const { kind, text } = kindOf(negate ? token.slice(1) : token, negate);
      const caseSensitive = /\p{Lu}/u.test(text);
      return {
        caseSensitive,
        kind,
        negate,
        text: caseSensitive ? text : text.toLowerCase(),
      };
    })
    .filter((term) => term.text !== "");

// The score of a run of characters: fzf scores a run by its first
// character's bonus, which every later character keeps at least.
const runScore = (subject: Subject, start: number, length: number): number => {
  const firstBonus = subject.bonuses[start] ?? 0;
  let score = SCORE_MATCH + firstBonus * FIRST_CHAR_MULTIPLIER;
  for (let offset = 1; offset < length; offset += 1) {
    const bonus = subject.bonuses[start + offset] ?? 0;
    score += SCORE_MATCH + Math.max(bonus, BONUS_CONSECUTIVE, firstBonus);
  }
  return score;
};

// Every index where a text holds a term.
const occurrences = (text: string, term: string): number[] => {
  const found: number[] = [];
  for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + 1)) {
    found.push(at);
  }
  return found;
};

// Where an exact term starts in the text: the occurrence with the best
// score, as fzf picks; the first of equals.
const exactStart = (term: Term, subject: Subject): number | undefined => {
  const text = term.caseSensitive ? subject.text : subject.lower;
  let best = -1;
  let bestScore = 0;
  for (const at of occurrences(text, term.text)) {
    const score = runScore(subject, at, term.text.length);
    if (score > bestScore) {
      best = at;
      bestScore = score;
    }
  }
  return best < 0 ? undefined : best;
};

// Where an anchored or exact term starts, or undefined.
const anchoredStart = (term: Term, subject: Subject): number | undefined => {
  const text = term.caseSensitive ? subject.text : subject.lower;
  if (term.kind === "prefix") {
    return text.startsWith(term.text) ? 0 : undefined;
  }
  if (term.kind === "suffix") {
    return text.endsWith(term.text)
      ? text.length - term.text.length
      : undefined;
  }
  if (term.kind === "whole") {
    return text === term.text ? 0 : undefined;
  }
  return exactStart(term, subject);
};

// The score of a term as if it were not negated.
const positiveScore = (term: Term, subject: Subject): number | undefined => {
  if (term.kind === "fuzzy") {
    return fuzzyScore(term.text, subject, term.caseSensitive);
  }
  const start = anchoredStart(term, subject);
  return start === undefined
    ? undefined
    : runScore(subject, start, term.text.length);
};

/**
 * Score one term against a text.
 *
 * @param term - The term.
 * @param subject - The text.
 * @returns The score (0 for a negated term that holds), or undefined when
 * the term rules the text out.
 */
const termScore = (term: Term, subject: Subject): number | undefined => {
  const score = positiveScore(term, subject);
  if (term.negate) {
    return score === undefined ? 0 : undefined;
  }
  return score;
};

/**
 * The positions one term takes in a text, to highlight.
 *
 * @param term - The term.
 * @param subject - The text.
 * @returns The positions; none for a negated term.
 */
const termPositions = (term: Term, subject: Subject): number[] => {
  if (term.negate) {
    return [];
  }
  if (term.kind === "fuzzy") {
    return fuzzyPositions(term.text, subject, term.caseSensitive);
  }
  const start = anchoredStart(term, subject);
  return start === undefined
    ? []
    : Array.from({ length: term.text.length }, (_, offset) => start + offset);
};

/**
 * Whether a term fits inside a name alone, for fzf's "pathname" tiebreak.
 *
 * @param term - The term.
 * @param name - The file name, in its own case.
 * @returns True when a positive term matches within the name.
 */
const termFitsName = (term: Term, name: string): boolean => {
  if (term.negate || term.kind === "prefix") {
    return true;
  }
  const text = term.caseSensitive ? name : name.toLowerCase();
  return term.kind === "fuzzy"
    ? isSubsequence(term.text, text)
    : text.includes(term.text);
};

export { parseQuery, type Term, termFitsName, termPositions, termScore };
