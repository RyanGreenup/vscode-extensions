// The OrgHost the library's org-mode commands run against, backed by the VS
// Code window. It translates and nothing more: every decision is in the lib.

import type {
  Interpreter,
  OrgHost,
  OrgSettings,
  OutputMode,
  TextEdit,
} from "@ryangreenup/markdown-cursor-info-lib";
import type { TextDocument, TextEditor } from "vscode";

import {
  DEFAULT_ORG_SETTINGS,
  startInsertLua,
} from "@ryangreenup/markdown-cursor-info-lib";
import {
  commands,
  Range,
  Selection,
  TextEditorRevealType,
  Uri,
  window,
  workspace,
  WorkspaceEdit,
} from "vscode";

import type { RegionEditor } from "./region-editor.js";

/** The configuration section this extension's settings live under. */
const SETTINGS_SECTION = "markdown-cursor-info";

const documentFor = (id: string): TextDocument | undefined =>
  workspace.textDocuments.find((document) => document.uri.toString() === id);

const editorFor = (id: string): TextEditor | undefined => {
  const editor = window.activeTextEditor;
  return editor?.document.uri.toString() === id ? editor : undefined;
};

const toRange = (edit: Readonly<TextEdit>): Range =>
  new Range(
    edit.range.start.line,
    edit.range.start.character,
    edit.range.end.line,
    edit.range.end.character,
  );

const notify = (message: string): void => {
  // The promise settles only when the notification closes.
  // oxlint-disable-next-line promise/prefer-await-to-then
  Promise.resolve(window.showWarningMessage(message)).catch(() => {
    // A notification that cannot be shown has nobody to tell.
  });
};

/** Read the settings, falling back to the library defaults. */
const readSettings = (): OrgSettings => {
  const config = workspace.getConfiguration(SETTINGS_SECTION);
  const defaults = DEFAULT_ORG_SETTINGS;
  return {
    admonitionTypes: config.get<string[]>("admonitionTypes", [
      ...defaults.admonitionTypes,
    ]),
    executeTimeoutMs: config.get<number>(
      "executeTimeoutMs",
      defaults.executeTimeoutMs,
    ),
    footnoteKeyLength: config.get<number>(
      "footnoteKeyLength",
      defaults.footnoteKeyLength,
    ),
    interpreters: config.get<Record<string, Interpreter>>("interpreters", {}),
    keepWithinList: config.get<boolean>(
      "keepWithinList",
      defaults.keepWithinList,
    ),
    linkReference: config.get<boolean>("linkReference", defaults.linkReference),
    outputMode: config.get<OutputMode>("outputMode", defaults.outputMode),
  };
};

/**
 * Put vscode-neovim into insert mode at a position, as `startinsert` did in
 * the plugin. Only asked for when the key came from Neovim's normal mode.
 */
const startInsert = async (
  editor: Readonly<TextEditor>,
  line: number,
  character: number,
): Promise<void> => {
  const { text } = editor.document.lineAt(line);
  await commands.executeCommand(
    "vscode-neovim.lua",
    startInsertLua(text, line, character),
  );
};

/**
 * Create the org-mode host for the running window.
 *
 * @param regions - Opens region tabs.
 * @returns The host.
 */
const createWorkbenchOrgHost = (
  regions: Readonly<Pick<RegionEditor, "open">>,
): OrgHost => ({
  activeDocument: () => {
    const editor = window.activeTextEditor;
    if (editor === undefined) {
      return editor;
    }
    const { active, end, isEmpty, start } = editor.selection;
    return {
      cursor: { character: active.character, line: active.line },
      id: editor.document.uri.toString(),
      isMarkdown: editor.document.languageId === "markdown",
      path: editor.document.uri.path,
      selection: isEmpty
        ? undefined
        : {
            end: { character: end.character, line: end.line },
            start: { character: start.character, line: start.line },
          },
      text: editor.document.getText(),
    };
  },
  applyEdits: (id, edits) => {
    const edit = new WorkspaceEdit();
    const uri = Uri.parse(id);
    for (const one of edits) {
      edit.replace(uri, toRange(one), one.newText);
    }
    return workspace.applyEdit(edit);
  },
  ask: (prompt, value) =>
    window.showInputBox({ prompt, value, valueSelection: [0, value.length] }),
  documentText: (id) => documentFor(id)?.getText(),
  openRegion: (request) => regions.open(request),
  pick: (prompt, items) => window.showQuickPick(items, { placeHolder: prompt }),
  placeCursor: (id, placement) => {
    const editor = editorFor(id);
    if (editor === undefined) {
      return;
    }
    const { character, line } = placement.position;
    editor.selection = new Selection(line, character, line, character);
    editor.revealRange(
      editor.selection,
      TextEditorRevealType.InCenterIfOutsideViewport,
    );
    if (placement.startInsert) {
      // oxlint-disable-next-line promise/prefer-await-to-then
      startInsert(editor, line, character).catch(() => {
        // vscode-neovim is not running; the editor is already inserting.
      });
    }
  },
  settings: readSettings,
  warn: notify,
});

export { SETTINGS_SECTION, createWorkbenchOrgHost };
