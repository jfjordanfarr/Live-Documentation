import { describe, expect, it } from "vitest";

import type { GrammarHost } from "@live-documentation/engine/tooling/workspaceFiles";

import {
  awaitDropHandle,
  createDirectoryHandleAdapter,
  createFileListAdapter,
  createWebkitDirectoryAdapter,
  type DirectoryHandleLike,
  type FileHandleLike,
  type WebkitDirectoryEntryLike,
  type WebkitFileEntryLike
} from "./scanner-ui";

const dummyGrammars: GrammarHost = {
  runtime: async () => new Uint8Array(),
  grammar: async () => new Uint8Array()
};

/** A File-like stub whose `.arrayBuffer()` throws if ever called, proving `host.size()` reads metadata only. */
function metadataOnlyFile(name: string, size: number, webkitRelativePath?: string): File {
  return {
    name,
    size,
    webkitRelativePath: webkitRelativePath ?? "",
    arrayBuffer: async () => {
      throw new Error(`arrayBuffer() must not be called by host.size() for ${name}`);
    },
    slice: () => {
      throw new Error(`slice() must not be called by host.size() for ${name}`);
    },
    text: async () => {
      throw new Error(`text() must not be called by host.size() for ${name}`);
    }
  } as unknown as File;
}

describe("scanner-ui browser folder adapters host.size()", () => {
  it("reads file.size without calling arrayBuffer() on DirectoryHandle adapter", async () => {
    const fileHandle: FileHandleLike = {
      kind: "file",
      name: "native.dll",
      getFile: async () => metadataOnlyFile("native.dll", 3_145_728)
    };
    const binDir: DirectoryHandleLike = {
      kind: "directory",
      name: "bin",
      async *entries() {
        yield ["native.dll", fileHandle];
      },
      getDirectoryHandle: async () => {
        throw new DOMException("missing", "NotFoundError");
      },
      getFileHandle: async (name) => {
        if (name === "native.dll") return fileHandle;
        throw new DOMException("missing", "NotFoundError");
      }
    };
    const rootDir: DirectoryHandleLike = {
      kind: "directory",
      name: "repo",
      async *entries() {
        yield ["bin", binDir];
      },
      getDirectoryHandle: async (name) => {
        if (name === "bin") return binDir;
        throw new DOMException("missing", "NotFoundError");
      },
      getFileHandle: async () => {
        throw new DOMException("missing", "NotFoundError");
      }
    };

    const adapter = createDirectoryHandleAdapter(rootDir, dummyGrammars);
    expect(await adapter.host.size?.("/ws/bin/native.dll")).toBe(3_145_728);
    await expect(adapter.host.size?.("/ws/bin/missing.dll")).rejects.toMatchObject({ code: "ENOENT" });
    await expect(adapter.host.size?.("/ws")).rejects.toMatchObject({ code: "EISDIR" });
  });

  it("reads file.size without calling arrayBuffer() on WebkitDirectoryEntry adapter", async () => {
    const fileEntry: WebkitFileEntryLike = {
      isFile: true,
      isDirectory: false,
      name: "archive.zip",
      file: (success) => success(metadataOnlyFile("archive.zip", 9_876_543))
    };
    const rootEntry: WebkitDirectoryEntryLike = {
      isFile: false,
      isDirectory: true,
      name: "repo",
      createReader: () => {
        let done = false;
        return {
          readEntries: (success) => {
            if (done) {
              success([]);
              return;
            }
            done = true;
            success([fileEntry]);
          }
        };
      }
    };

    const adapter = createWebkitDirectoryAdapter(rootEntry, dummyGrammars);
    expect(await adapter.host.size?.("/ws/archive.zip")).toBe(9_876_543);
    await expect(adapter.host.size?.("/ws/nope.zip")).rejects.toMatchObject({ code: "ENOENT" });
    await expect(adapter.host.size?.("/ws")).rejects.toMatchObject({ code: "EISDIR" });
  });

  it("reads file.size without calling arrayBuffer() on FileList adapter", async () => {
    const files = [
      metadataOnlyFile("zero.bin", 0, "repo/assets/zero.bin"),
      metadataOnlyFile("model.onnx", 52_428_800, "repo/assets/model.onnx")
    ];
    const adapter = await createFileListAdapter(files, dummyGrammars);
    expect(await adapter.host.size?.("/ws/assets/zero.bin")).toBe(0);
    expect(await adapter.host.size?.("/ws/assets/model.onnx")).toBe(52_428_800);
    await expect(adapter.host.size?.("/ws/assets")).rejects.toMatchObject({ code: "EISDIR" });
    await expect(adapter.host.size?.("/ws/assets/absent.bin")).rejects.toMatchObject({ code: "ENOENT" });
  });
});

describe("awaitDropHandle", () => {
  it("resolves immediately when the handle promise settles before the timeout", async () => {
    const dir = { kind: "directory", name: "repo" } as DirectoryHandleLike;
    const outcome = await awaitDropHandle(Promise.resolve({ handle: dir, status: "directory" }), 100);
    expect(outcome).toEqual({ handle: dir, status: "directory" });
  });

  it("times out cleanly when getAsFileSystemHandle hangs and ignores a late rejection", async () => {
    let rejectLater!: (error: unknown) => void;
    const hanging = new Promise<{ handle: null; status: string }>((_resolve, reject) => {
      rejectLater = reject;
    });
    const outcome = await awaitDropHandle(hanging, 25);
    expect(outcome).toEqual({ handle: null, status: "timeout(25ms)" });
    // Late settlement after timeout must not trigger an unhandled rejection.
    rejectLater(new Error("late failure"));
    await new Promise<void>((resolve) => setTimeout(resolve, 10));
  });

  it("captures an unexpected promise rejection as an error status", async () => {
    const outcome = await awaitDropHandle(Promise.reject(new DOMException("Blocked", "SecurityError")), 100);
    expect(outcome).toEqual({ handle: null, status: "error(SecurityError: Blocked)" });
  });
});
