import { describe, expect, it } from "vitest";

import type { FileHost } from "@live-documentation/engine/tooling/workspaceFiles";
import type { runLiveDocs } from "@live-documentation/generator/generatorCore";

import { answerFrom, serveScan, type HostAnswer, type ScanRequest, type WorkerNews } from "./scan-worker";

describe("scan-worker size op", () => {
  it("answers op: 'size' from host.size and reports failure cleanly when size throws or is omitted", async () => {
    const calls: string[] = [];
    const host: FileHost = {
      entries: async () => ({ files: [], folders: [] }),
      read: async () => new Uint8Array(),
      head: async () => new Uint8Array(),
      size: async (target) => {
        calls.push(target);
        if (target === "/ws/missing.bin") {
          throw Object.assign(new Error("ENOENT"), { code: "ENOENT", syscall: "stat", errno: -2, path: target });
        }
        return 2_097_152;
      }
    };

    const ok = await answerFrom(host, { kind: "ask", id: 7, op: "size", path: "/ws/lib.dll" });
    expect(ok).toEqual({ kind: "answer", id: 7, ok: true, value: 2_097_152 });
    expect(calls).toEqual(["/ws/lib.dll"]);

    const missing = await answerFrom(host, { kind: "ask", id: 8, op: "size", path: "/ws/missing.bin" });
    expect(missing).toMatchObject({ kind: "answer", id: 8, ok: false, failure: { code: "ENOENT", syscall: "stat" } });

    const minimalHost: FileHost = {
      entries: async () => ({ files: [], folders: [] }),
      read: async () => new Uint8Array(),
      head: async () => new Uint8Array()
    };
    const unsupported = await answerFrom(minimalHost, { kind: "ask", id: 9, op: "size", path: "/ws/a.bin" });
    expect(unsupported.ok).toBe(false);
  });

  it("bridges host.size through serveScan without invoking host.read", async () => {
    let listener: ((event: MessageEvent<HostAnswer | ScanRequest>) => void) | undefined;
    const posted: WorkerNews[] = [];
    const readCalls: string[] = [];
    const pageHost: FileHost = {
      entries: async () => ({ files: ["big.dll"], folders: [] }),
      read: async (p) => {
        readCalls.push(p);
        return new Uint8Array();
      },
      head: async () => new Uint8Array([0]),
      size: async () => 5_000_000
    };

    const scope = {
      postMessage(message: WorkerNews): void {
        posted.push(message);
        if (message.kind === "ask") {
          void answerFrom(pageHost, message).then((answer) => {
            listener?.({ data: answer } as unknown as MessageEvent<HostAnswer>);
          });
        }
      },
      addEventListener(_type: "message", fn: (event: MessageEvent<HostAnswer | ScanRequest>) => void): void {
        listener = fn;
      }
    };

    let observedSize: number | undefined;
    const fakeRun = (async ({ host }) => {
      observedSize = await host.size?.("/ws/big.dll");
      return {
        processed: 1,
        written: 1,
        skipped: 0,
        files: [],
        deleted: 0,
        deletedFiles: [],
        failed: [],
        readings: { utf16: [], windows1252: [], unread: [] },
        notices: [],
        unreadLines: [],
        storedFormBytes: new Uint8Array([1, 2, 3])
      };
    }) as typeof runLiveDocs;

    serveScan(scope, fakeRun);
    listener?.({
      data: {
        kind: "scan",
        workspaceRoot: "/ws",
        list: "",
        ignoreCase: true,
        ownOutput: [],
        scanner: "test",
        leftOut: []
      }
    } as unknown as MessageEvent<ScanRequest>);

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(observedSize).toBe(5_000_000);
    expect(readCalls).toEqual([]);
    expect(posted.some((m) => m.kind === "ask" && m.op === "size" && m.path === "/ws/big.dll")).toBe(true);
    expect(posted.some((m) => m.kind === "done")).toBe(true);
  });
});
