/**
 * The scanning page's scan, run off the page's thread: a worker made from the page's verified worker block runs the
 * engine (`runLiveDocs`), and the page answers what the engine asks of the folder (a file's bytes, its first bytes, a
 * folder's entries) and of the grammars, from the same host it would have handed the engine itself.
 *
 * @remarks
 * Since 2026-12-03 the engine gives a page its turn between one file and the next, but a file is read in one piece:
 * TypeScript's parser reads a file in one synchronous call, and a bundled script of a few megabytes held the page's
 * thread for 5.5 s on DNN Platform at the owner's scale, slowed four times (MonacoEditor's `editor.main.js`, in
 * "Connecting Files..."). In a worker the page's thread only answers the worker and draws the progress. The engine is
 * handed the same answers it was handed on the page, so the same folder gives the same bytes.
 *
 * The worker is made (a `blob:` URL, which the page's policy allows as `worker-src blob:`) from a script of its own,
 * carried in the page as a block the browser does not run and checked against the hash the page's script was built
 * with (`scan-worker-entry.ts`, `worker-block.ts`, since 2026-12-04). Until then it was made from the page's one
 * script, which so carried the engine and TypeScript onto the page's thread at its start.
 *
 * @module scan-worker
 */

import type { FileHost, FolderEntries } from "@live-documentation/engine/tooling/workspaceFiles";
import type { runLiveDocs, ScanProgressEvent } from "@live-documentation/generator/generatorCore";
import type { LeftOut } from "@live-documentation/stored-form";

import { BlockRefusedError } from "./worker-block";

/** What the page asks the worker to scan: everything `runLiveDocs` is handed but the host, which stays the page's. */
export interface ScanRequest {
  kind: "scan";
  workspaceRoot: string;
  list: string;
  ignoreCase: boolean;
  ownOutput: string[];
  scanner: string;
  leftOut: LeftOut[];
}

/** What the worker asks of the page's host, by the name of the host's method. */
export type HostQuestion =
  | { kind: "ask"; id: number; op: "read"; path: string }
  | { kind: "ask"; id: number; op: "head"; path: string; bytes: number }
  | { kind: "ask"; id: number; op: "size"; path: string }
  | { kind: "ask"; id: number; op: "entries"; path: string }
  | { kind: "ask"; id: number; op: "runtime" }
  | { kind: "ask"; id: number; op: "grammar"; name: string };

/** A failure as the page's host met it, carried to the worker whole: the engine reads its `code` and `syscall`. */
export interface CarriedFailure {
  name: string;
  message: string;
  errno?: number;
  code?: string;
  syscall?: string;
  path?: string;
}

/** The page's answer to a {@link HostQuestion}. */
export type HostAnswer =
  | { kind: "answer"; id: number; ok: true; value: Uint8Array | FolderEntries | number }
  | { kind: "answer"; id: number; ok: false; failure: CarriedFailure };

/** What the worker tells the page. */
export type WorkerNews =
  | HostQuestion
  | { kind: "progress"; event: ScanProgressEvent }
  | { kind: "done"; bytes: Uint8Array }
  | { kind: "failed"; message: string };

/** The worker's side of its messages, as a worker's global scope offers them. */
interface WorkerScope {
  postMessage(message: WorkerNews, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent<HostAnswer | ScanRequest>) => void): void;
}

/** A failure the page's host threw, as it can cross to the worker. */
export function carriedFailure(error: unknown): CarriedFailure {
  const e = (error ?? {}) as Partial<CarriedFailure>;
  return {
    name: typeof e.name === "string" ? e.name : "Error",
    message: typeof e.message === "string" ? e.message : String(error),
    ...(typeof e.errno === "number" ? { errno: e.errno } : {}),
    ...(typeof e.code === "string" ? { code: e.code } : {}),
    ...(typeof e.syscall === "string" ? { syscall: e.syscall } : {}),
    ...(typeof e.path === "string" ? { path: e.path } : {})
  };
}

/** Answers one of the worker's questions from the page's host; the answer's bytes are copied, never taken from the host. */
export async function answerFrom(host: FileHost, question: HostQuestion): Promise<HostAnswer> {
  try {
    const value =
      question.op === "read" ? await host.read(question.path)
        : question.op === "head" ? await host.head(question.path, question.bytes)
          : question.op === "size" ? await readHostSize(host, question.path)
            : question.op === "entries" ? await host.entries(question.path)
              : question.op === "runtime" ? await requireGrammars(host).runtime()
                : await requireGrammars(host).grammar(question.name);
    return { kind: "answer", id: question.id, ok: true, value };
  } catch (error) {
    // Integrity refusals must abort the whole scan on the page side rather than being treated as per-file failures.
    if (error instanceof BlockRefusedError) throw error;
    return { kind: "answer", id: question.id, ok: false, failure: carriedFailure(error) };
  }
}

function readHostSize(host: FileHost, absPath: string): Promise<number> {
  if (!host.size) throw new Error("The scanning page offers no file size metadata.");
  return host.size(absPath);
}

function requireGrammars(host: FileHost): NonNullable<FileHost["grammars"]> {
  if (!host.grammars) throw new Error("The scanning page offers no grammars.");
  return host.grammars;
}

/**
 * In the worker: runs the scan the page asks for with `run` (the engine's `runLiveDocs`), asking the page for every
 * file, folder and grammar. The engine is handed in by the worker's own entry (`scan-worker-entry.ts`), so that this
 * module, whose page side the page's script imports, brings none of the engine into the page.
 */
export function serveScan(scope: WorkerScope, run: typeof runLiveDocs): void {
  let nextId = 0;
  const waiting = new Map<number, { resolve: (value: Uint8Array | FolderEntries | number) => void; reject: (error: Error) => void }>();
  function ask(question: { op: "read"; path: string } | { op: "head"; path: string; bytes: number } | { op: "runtime" } | { op: "grammar"; name: string }): Promise<Uint8Array>;
  function ask(question: { op: "size"; path: string }): Promise<number>;
  function ask(question: { op: "entries"; path: string }): Promise<FolderEntries>;
  function ask(question: Omit<HostQuestion, "kind" | "id">): Promise<Uint8Array | FolderEntries | number> {
    return new Promise((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      scope.postMessage({ kind: "ask", id, ...question } as HostQuestion);
    });
  }
  const host: FileHost = {
    read: (path) => ask({ op: "read", path }),
    head: (path, bytes) => ask({ op: "head", path, bytes }),
    size: (path) => ask({ op: "size", path }),
    entries: (path) => ask({ op: "entries", path }),
    grammars: { runtime: () => ask({ op: "runtime" }), grammar: (name) => ask({ op: "grammar", name }) }
  };

  scope.addEventListener("message", (event) => {
    const message = event.data;
    if (message.kind === "answer") {
      const pending = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.ok) pending?.resolve(message.value);
      else pending?.reject(Object.assign(new Error(message.failure.message), message.failure));
      return;
    }
    void (async () => {
      try {
        const result = await run({
          workspaceRoot: message.workspaceRoot,
          host,
          leaveOut: { list: message.list, ignoreCase: message.ignoreCase, ownOutput: message.ownOutput },
          storedForm: { scanner: message.scanner, leftOut: message.leftOut, skipMarkdownOutput: true },
          logger: { info: () => undefined, warn: () => undefined, error: () => undefined },
          onProgress: (progress) => scope.postMessage({ kind: "progress", event: progress })
        });
        if (!result.storedFormBytes) throw new Error("The scan finished without producing stored-form facts.");
        scope.postMessage({ kind: "done", bytes: result.storedFormBytes }, [result.storedFormBytes.buffer]);
      } catch (error) {
        scope.postMessage({ kind: "failed", message: error instanceof Error ? error.message : String(error) });
      }
    })();
  });
}
