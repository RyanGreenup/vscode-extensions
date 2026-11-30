import type { RangerController } from "@ryangreenup/component-ranger";

import {
  createHostChannel,
  createTransportPair,
} from "@ryangreenup/webview-channel";
import { describe, expect, it, vi } from "vitest";

import { createChannelDataSource, listenForRefresh } from "./data-source";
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

// The page's channel and data source, with a host channel playing the
// extension.
const connect = (): {
  host: ReturnType<typeof createHostChannel<typeof rangerProtocol>>;
  page: ReturnType<typeof createMemoryChannel>;
  source: ReturnType<typeof createChannelDataSource>;
} => {
  const [hostEnd, pageEnd] = createTransportPair();
  const host = createHostChannel(rangerProtocol);
  host.attach(hostEnd);
  const page = createMemoryChannel(pageEnd);
  page.ready();
  return { host, page, source: createChannelDataSource(page) };
};

// The parts of the controller that listenForRefresh uses, recording the
// order of the calls.
const stubController = (): {
  readonly calls: string[];
  readonly controller: RangerController;
} => {
  const calls: string[] = [];
  const stub = {
    invalidateAll: vi.fn<() => Promise<void>>(async () => {
      await Promise.resolve();
      calls.push("invalidateAll");
    }),
    reveal: vi.fn<(id: string) => Promise<void>>(async (id) => {
      await Promise.resolve();
      calls.push(`reveal ${id}`);
    }),
  };
  // A stand-in with only the members above; the rest are never called.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return { calls, controller: stub as unknown as RangerController };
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

describe("listenForRefresh", () => {
  it("reloads the folders, then selects the file the extension names", async () => {
    const { host, page } = connect();
    const { calls, controller } = stubController();
    listenForRefresh(page, () => controller);

    host.send("refresh", { revealId: NOTE.id });

    await vi.waitFor(() => {
      expect(calls).toStrictEqual(["invalidateAll", `reveal ${NOTE.id}`]);
    });
  });

  it("only reloads when no file is named", async () => {
    const { host, page } = connect();
    const { calls, controller } = stubController();
    listenForRefresh(page, () => controller);

    host.send("refresh", {});

    await vi.waitFor(() => {
      expect(calls).toStrictEqual(["invalidateAll"]);
    });
  });

  it("selects the file of a reveal", async () => {
    const { host, page } = connect();
    const { calls, controller } = stubController();
    listenForRefresh(page, () => controller);

    host.send("reveal", { id: NOTE.id });

    await vi.waitFor(() => {
      expect(calls).toStrictEqual([`reveal ${NOTE.id}`]);
    });
  });

  it("stops listening", async () => {
    const { host, page } = connect();
    const { calls, controller } = stubController();
    const stop = listenForRefresh(page, () => controller);

    stop();
    host.send("reveal", { id: NOTE.id });
    host.send("refresh", {});
    await Promise.resolve();

    expect(calls).toStrictEqual([]);
  });
});
