// Syntax highlighting for the preview pane. highlight.js turns the text of a
// note into HTML spans with `hljs-*` classes; the design system colours them
// with the `--syntax-*` tokens.
//
// The "common" build holds about 40 languages. It is imported statically: a
// webview's CSP may only allow the entry script, so a lazy chunk could not
// load.

import hljs from "highlight.js/lib/common";

/** The most text the preview highlights. The rest is cut off. */
const MAX_PREVIEW_CHARS = 64_000;
/** The most lines the preview shows. */
const MAX_PREVIEW_LINES = 400;

/** Text highlighted for the preview. */
interface HighlightedText {
  /** HTML made of escaped text and `hljs-*` spans. */
  html: string;
  /** The highlight.js language, or undefined for plain text. */
  language: string | undefined;
  /** The display name of the language, such as "TypeScript". */
  label: string;
  /** How many lines the HTML holds. */
  lines: number;
  /** Whether the text was cut to the preview limits. */
  truncated: boolean;
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const escapeHtml = (text: string): string =>
  text.replaceAll(/[&<>"']/gu, (char) => ESCAPES[char] ?? char);

// The extension of a file name, without the dot, or the whole name when it
// has none (Makefile, for one).
const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf(".");
  return (dot > 0 ? name.slice(dot + 1) : name).toLowerCase();
};

/**
 * Finds the highlight.js language of a file.
 * @param name The file name. Its extension is tried first.
 * @param syntax The syntax the data source reports, tried second.
 * @returns The language name, or undefined when no language matches.
 */
const languageOf = (
  name: string,
  syntax: string | undefined,
): string | undefined =>
  [extensionOf(name), syntax?.toLowerCase()].find(
    (candidate) =>
      candidate !== undefined &&
      candidate !== "" &&
      hljs.getLanguage(candidate) !== undefined,
  );

// The text cut to the preview limits.
const clip = (text: string): { text: string; truncated: boolean } => {
  let clipped = text.slice(0, MAX_PREVIEW_CHARS);
  let lineEnd = -1;
  for (let line = 0; line < MAX_PREVIEW_LINES; line += 1) {
    lineEnd = clipped.indexOf("\n", lineEnd + 1);
    if (lineEnd === -1) {
      break;
    }
  }
  if (lineEnd !== -1) {
    clipped = clipped.slice(0, lineEnd);
  }
  return { text: clipped, truncated: clipped.length < text.length };
};

// The lines of the text. A final newline ends the last line; it does not
// start another.
const countLines = (text: string): number => {
  if (text === "") {
    return 0;
  }
  const breaks = text.split("\n").length - 1;
  return text.endsWith("\n") ? breaks : breaks + 1;
};

/**
 * Tells whether text looks binary: it holds a NUL character.
 * @param text The text to test.
 * @returns True when the text should not be shown.
 */
const looksBinary = (text: string): boolean => text.includes("\0");

/**
 * Highlights the text of a file for the preview, cut to the preview limits.
 * @param text The text of the file.
 * @param name The file name, to pick the language.
 * @param syntax The syntax the data source reports.
 * @returns The HTML to show, and what was done to the text.
 */
const highlightText = (
  text: string,
  name: string,
  syntax: string | undefined,
): HighlightedText => {
  const clipped = clip(text);
  const language = languageOf(name, syntax);
  const html =
    language === undefined
      ? escapeHtml(clipped.text)
      : hljs.highlight(clipped.text, { ignoreIllegals: true, language }).value;
  return {
    html,
    label:
      language === undefined
        ? "Plain text"
        : (hljs.getLanguage(language)?.name ?? language),
    language,
    lines: countLines(clipped.text),
    truncated: clipped.truncated,
  };
};

export {
  highlightText,
  languageOf,
  looksBinary,
  MAX_PREVIEW_CHARS,
  MAX_PREVIEW_LINES,
};
export type { HighlightedText };
