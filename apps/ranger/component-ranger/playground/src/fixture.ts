import type {
  TreeFixtureFolder,
  VaultNote,
} from "../../vendor/rs/ranger-modal/src";

const MONTHS = 12;
const SIZE_STEPS = 5;
const BASE_WORDS = 150;
const WORDS_PER_MONTH = 37;

/**
 * One monthly journal note.
 * @param index The month, from 0.
 * @returns The note.
 */
const journalEntry = (index: number): VaultNote => {
  const month = String(index + 1).padStart(2, "0");
  return {
    id: `journal-2026-${month}`,
    kind: "note",
    name: `2026-${month}.md`,
    updated: `${MONTHS - index} months ago`,
    size: `${(index % SIZE_STEPS) + 1}.0 KB`,
    words: BASE_WORDS + index * WORDS_PER_MONTH,
    syntax: "markdown",
  };
};

/** The notes of one project. */
const rangerFolder = (): TreeFixtureFolder => ({
  id: "ranger",
  kind: "folder",
  name: "ranger",
  updated: "today",
  children: [
    {
      id: "ranger-spec",
      kind: "note",
      name: "spec.md",
      updated: "today",
      size: "4.2 KB",
      words: 812,
      backlinks: 3,
      syntax: "markdown",
      tags: ["spec", "ranger"],
      abstract:
        "The controller owns navigation and UI state. The consumer owns the data through an async data source.",
      related: ["ranger-keymap"],
    },
    {
      id: "ranger-keymap",
      kind: "note",
      name: "keymap.md",
      updated: "yesterday",
      size: "1.9 KB",
      words: 340,
      backlinks: 1,
      syntax: "markdown",
      tags: ["keys"],
      abstract:
        "Vim-like keys: h/j/k/l to move, / to filter, a to create, r to rename, d to delete.",
    },
    {
      id: "ranger-todo",
      kind: "note",
      name: "todo.md",
      updated: "3 hours ago",
      size: "0.6 KB",
      words: 92,
      tag: "wip",
      syntax: "markdown",
    },
  ],
});

/** Nested project folders, one of them empty. */
const projectsFolder = (): TreeFixtureFolder => ({
  id: "projects",
  kind: "folder",
  name: "projects",
  updated: "2 days ago",
  children: [
    rangerFolder(),
    {
      id: "website",
      kind: "folder",
      name: "website",
      updated: "last week",
      children: [
        {
          id: "website-launch",
          kind: "note",
          name: "launch-plan.md",
          updated: "last week",
          size: "3.1 KB",
          words: 604,
          tags: ["plan"],
          abstract: "Milestones, owners and the checklist for launch day.",
        },
        {
          id: "website-copy",
          kind: "note",
          name: "copy.md",
          updated: "last week",
          size: "2.4 KB",
          words: 455,
        },
      ],
    },
    {
      id: "empty",
      kind: "folder",
      name: "empty-folder",
      updated: "a month ago",
      children: [],
    },
  ],
});

/** A long list of notes, two levels down. */
const journalFolder = (): TreeFixtureFolder => ({
  id: "journal",
  kind: "folder",
  name: "journal",
  updated: "today",
  children: [
    {
      id: "journal-2026",
      kind: "folder",
      name: "2026",
      updated: "today",
      children: Array.from({ length: MONTHS }, (_, index) =>
        journalEntry(index),
      ),
    },
  ],
});

/** Notes with tags and abstracts. */
const readingFolder = (): TreeFixtureFolder => ({
  id: "reading",
  kind: "folder",
  name: "reading",
  updated: "3 days ago",
  children: [
    {
      id: "reading-sicp",
      kind: "note",
      name: "sicp.md",
      updated: "3 days ago",
      size: "5.5 KB",
      words: 1020,
      backlinks: 6,
      tags: ["books", "lisp"],
      abstract: "Notes on Structure and Interpretation of Computer Programs.",
    },
    {
      id: "reading-papers",
      kind: "note",
      name: "papers.md",
      updated: "a week ago",
      size: "2.2 KB",
      words: 380,
      tags: ["papers"],
    },
  ],
});

/** A small vault for the playground. The mock data source edits it in place. */
const createFixture = (): TreeFixtureFolder => ({
  id: "root",
  kind: "folder",
  name: "Vault",
  children: [
    projectsFolder(),
    journalFolder(),
    readingFolder(),
    {
      id: "inbox",
      kind: "note",
      name: "inbox.md",
      updated: "just now",
      size: "0.3 KB",
      words: 41,
      tag: "inbox",
      abstract: "Things to file later.",
    },
    {
      id: "readme",
      kind: "note",
      name: "README.md",
      updated: "a month ago",
      size: "1.1 KB",
      words: 180,
      syntax: "markdown",
    },
  ],
});

export { createFixture };
