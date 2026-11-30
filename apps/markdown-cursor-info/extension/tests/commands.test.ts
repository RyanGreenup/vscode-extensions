import type {
  CursorInspector,
  OrgMode,
} from "@ryangreenup/markdown-cursor-info-lib";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CommandId, Services } from "../src/commands.js";

import manifest from "../package.json" with { type: "json" };
import { commandTable, invocationOf } from "../src/commands.js";
import { commands } from "./fixtures/vscode.js";

vi.setConfig({ testTimeout: 5000 });

const done = (): ReturnType<typeof vi.fn<() => Promise<boolean>>> =>
  vi.fn<() => Promise<boolean>>(() => Promise.resolve(true));

const createServices = (): Services => {
  const org: OrgMode = {
    completeAllTodos: done(),
    createTable: done(),
    demote: done(),
    dwimAtPoint: done(),
    editRegion: done(),
    executeCodeBlock: done(),
    formatTable: done(),
    formatTableQuiet: done(),
    insertAdmonition: done(),
    insertChild: done(),
    insertFootnote: done(),
    insertLink: done(),
    insertSibling: done(),
    insertTableColumn: done(),
    insertTableRow: done(),
    linkToReference: done(),
    nextCell: vi.fn<OrgMode["nextCell"]>(() => Promise.resolve("moved")),
    previousCell: vi.fn<OrgMode["previousCell"]>(() =>
      Promise.resolve("moved"),
    ),
    promote: done(),
    toggleTodo: done(),
  };
  return {
    inspector: {
      inspect: vi
        .fn<CursorInspector["inspect"]>()
        .mockReturnValue({ elements: [], message: "nothing" }),
    },
    org,
    regions: { abort: vi.fn<() => Promise<void>>(() => Promise.resolve()) },
  };
};

const run = (id: CommandId, services: Services, ...args: unknown[]): unknown =>
  commandTable[id](services)(...args);

describe("commandTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists the same commands as contributes.commands in package.json", () => {
    const declared = manifest.contributes.commands.map(
      (entry) => entry.command,
    );

    expect(new Set(Object.keys(commandTable))).toStrictEqual(new Set(declared));
    expect(declared).toHaveLength(Object.keys(commandTable).length);
  });

  it("binds keys only to its own commands, in markdown or region tabs", () => {
    for (const binding of manifest.contributes.keybindings) {
      expect(Object.keys(commandTable)).toContain(binding.command);
      expect(binding.when).toMatch(
        /editorLangId == markdown|resourceScheme == markdown-org-region/u,
      );
    }
  });

  it("describes the element under the cursor", () => {
    const services = createServices();

    const result = run("markdown-cursor-info.describeElement", services);

    expect(services.inspector.inspect).toHaveBeenCalledOnce();
    expect(result).toStrictEqual({ elements: [], message: "nothing" });
  });

  it("passes the subtree flag to promote and demote", async () => {
    const services = createServices();

    await run("markdown-cursor-info.promoteSubtree", services);
    await run("markdown-cursor-info.demote", services);

    expect(services.org.promote).toHaveBeenCalledWith(true);
    expect(services.org.demote).toHaveBeenCalledWith(false);
  });

  it("passes a keybinding's modal flag to the inserts", async () => {
    const services = createServices();

    await run("markdown-cursor-info.insertSibling", services, { modal: true });
    await run("markdown-cursor-info.insertChild", services);

    expect(services.org.insertSibling).toHaveBeenCalledWith({ modal: true });
    expect(services.org.insertChild).toHaveBeenCalledWith({ modal: false });
  });

  it("opens a named kind of region", async () => {
    const services = createServices();

    await run("markdown-cursor-info.editCodeBlock", services);

    expect(services.org.editRegion).toHaveBeenCalledWith("code");
  });

  it("lets Tab do its usual job off a table", async () => {
    const services = createServices();
    vi.mocked(services.org.nextCell).mockResolvedValue("none");
    vi.mocked(services.org.previousCell).mockResolvedValue("moved");

    await run("markdown-cursor-info.nextCell", services);
    await run("markdown-cursor-info.previousCell", services);

    expect(commands.executeCommand).toHaveBeenCalledExactlyOnceWith("tab");
  });

  it("discards the region edit", async () => {
    const services = createServices();

    await run("markdown-cursor-info.abortRegion", services);

    expect(services.regions.abort).toHaveBeenCalledOnce();
  });
});

describe("invocationOf", () => {
  it.each([
    { args: [{ modal: true }], modal: true },
    { args: [{ modal: "yes" }], modal: false },
    { args: [], modal: false },
    { args: ["modal"], modal: false },
  ])("reads $args", ({ args, modal }) => {
    expect(invocationOf(args)).toStrictEqual({ modal });
  });
});
