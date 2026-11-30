import { afterEach, describe, expect, it, vi } from "vitest";

import { workbenchCursor } from "../src/vscode/workbench.js";
import { window } from "./fixtures/vscode.js";

vi.setConfig({ testTimeout: 5000 });

describe("workbenchCursor", () => {
  afterEach(() => {
    vi.clearAllMocks();
    window.activeTextEditor = undefined;
  });

  it("reports no cursor when no editor is open", () => {
    expect(workbenchCursor.currentCursor()).toBeUndefined();
  });

  it("counts the cursor from 1, as the status bar does", () => {
    window.activeTextEditor = {
      document: { getText: () => "# Hi", languageId: "markdown" },
      selection: { active: { character: 2, line: 0 } },
    };

    expect(workbenchCursor.currentCursor()).toStrictEqual({
      cursor: { column: 3, line: 1 },
      isMarkdown: true,
      text: "# Hi",
    });
  });

  it("tells markdown from other languages", () => {
    window.activeTextEditor = {
      document: { getText: () => "x", languageId: "plaintext" },
      selection: { active: { character: 0, line: 0 } },
    };

    expect(workbenchCursor.currentCursor()?.isMarkdown).toBe(false);
  });

  it("shows messages as information notifications", () => {
    workbenchCursor.showInformation("hi");

    expect(window.showInformationMessage).toHaveBeenCalledWith("hi");
  });
});
