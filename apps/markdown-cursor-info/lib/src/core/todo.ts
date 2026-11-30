// Task markers (the words in MARKERS), flipped one line at a time. Ported from the
// toggle and complete-all commands of markdown-org-mode.nvim. A
// marker is found by a plain search of the line, so the dwim key asks about
// code blocks and tables first: a marker written inside either is not a task.

import type { TextEdit } from "./org/text-edit.js";

const MARKERS = ["TODO", "DONE"] as const;

type Marker = (typeof MARKERS)[number];

const FLIPPED: Readonly<Record<Marker, Marker>> = {
  DONE: "TODO",
  TODO: "DONE",
};

/** A marker found on a line, and the 0-based character it starts at. */
interface FoundMarker {
  character: number;
  marker: Marker;
}

/**
 * The first marker on a line, in MARKERS order.
 *
 * @param text - The line.
 * @returns The marker, or undefined when the line has none.
 */
const markerIn = (text: string): FoundMarker | undefined => {
  for (const marker of MARKERS) {
    const character = text.indexOf(marker);
    if (character !== -1) {
      return { character, marker };
    }
  }
  return undefined;
};

const flipEdit = (line: number, found: FoundMarker): TextEdit => ({
  newText: FLIPPED[found.marker],
  range: {
    end: { character: found.character + found.marker.length, line },
    start: { character: found.character, line },
  },
});

/**
 * The edit that flips the marker on one line.
 *
 * @param markdown - The document.
 * @param line - The 0-based line.
 * @returns The edit, or undefined when the line carries no marker.
 */
const todoToggleEdit = (
  markdown: string,
  line: number,
): TextEdit | undefined => {
  const found = markerIn(markdown.split("\n")[line] ?? "");
  return found === undefined ? undefined : flipEdit(line, found);
};

/**
 * The edits that mark every open task in a document done.
 *
 * @param markdown - The document.
 * @returns One edit per open task.
 */
const todoCompleteAllEdits = (markdown: string): TextEdit[] =>
  markdown.split("\n").flatMap((text, line) => {
    const found = markerIn(text);
    return found?.marker === "TODO" ? [flipEdit(line, found)] : [];
  });

export { todoCompleteAllEdits, todoToggleEdit };
