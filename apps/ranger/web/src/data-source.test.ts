import {
  createHostChannel,
  createTransportPair,
} from "@ryangreenup/webview-channel";
import { describe, expect, it, vi } from "vitest";

import { createChannelDataSource } from "./data-source";
import { createMemoryChannel } from "./host";
import { rangerProtocol } from "./protocol";

vi.setConfig({ testTimeout: 5000 });

const DOCS = { id: "0:docs", kind: "folder", name: "docs" } as const;
const NOTE = {
  id: "0:docs/a.md",
  kind: "note",
  name: "a.md",
  updated: "2026-11-27 18:00",
} as const;

// The page's data source, with a host channel playing the extension.
const connect = (): {
  host: ReturnType<typeof createHostChannel<typeof rangerProtocol>>;
  source: ReturnType<typeof createChannelDataSource>;
} => {
  const [hostEnd, pageEnd] = createTransportPair();
  const host = createHostChannel(rangerProtocol);
  host.attach(hostEnd);
  const page = createMemoryChannel(pageEnd);
  page.ready();
  return { host, source: createChannelDataSource(page) };
};

describe("createChannelDataSource", () => {
  it("asks the extension for a folder's children", async () => {
    const { host, source } = connect();
    const getChildren = vi.fn<(params: unknown) => (typeof DOCS)[]>(() => [
      DOCS,
    ]);
    host.handle("getChildren", getChildren);

    await expect(source.getChildren("0:")).resolves.toStrictEqual([DOCS]);
    expect(getChildren).toHaveBeenCalledWith({ parentId: "0:" });
  });

  it("asks for a node's ancestors", async () => {
    const { host, source } = connect();
    host.handle("getPathTo", () => [DOCS]);

    await expect(source.getPathTo(NOTE.id)).resolves.toStrictEqual([DOCS]);
  });

  it("creates a note as a file", async () => {
    const { host, source } = connect();
    const createFile = vi.fn<(params: unknown) => typeof NOTE>(() => NOTE);
    host.handle("createFile", createFile);

    await expect(source.createNote?.("0:docs", "a.md")).resolves.toStrictEqual(
      NOTE,
    );
    expect(createFile).toHaveBeenCalledWith({
      name: "a.md",
      parentId: "0:docs",
    });
  });

  it("passes renames, moves and removals on", async () => {
    const { host, source } = connect();
    const calls: unknown[] = [];
    const record = (params: unknown): void => {
      calls.push(params);
    };
    host.handle("rename", record);
    host.handle("move", record);
    host.handle("remove", record);

    await source.rename?.(NOTE.id, "b.md");
    await source.move?.([NOTE.id], "0:");
    await source.remove?.([NOTE.id]);

    expect(calls).toStrictEqual([
      { id: NOTE.id, name: "b.md" },
      { ids: [NOTE.id], targetId: "0:" },
      { ids: [NOTE.id] },
    ]);
  });

  it("rejects with the extension's message", async () => {
    const { host, source } = connect();
    host.handle("createFolder", () => {
      throw new Error("docs already exists");
    });

    await expect(source.createFolder?.("0:", "docs")).rejects.toThrow(
      "docs already exists",
    );
  });
});
