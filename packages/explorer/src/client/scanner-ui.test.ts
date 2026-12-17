import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type { GrammarHost } from "@live-documentation/engine/tooling/workspaceFiles";
import { writeScan } from "@live-documentation/stored-form";

import explorerPackage from "../../package.json";
import {
  activeWorldSlice,
  awaitDropHandle,
  clearProgressStatus,
  createDirectoryHandleAdapter,
  createFileListAdapter,
  createWebkitDirectoryAdapter,
  estimateCopySizes,
  formatCopyHonestyLines,
  MULTI_FOLDER_LEAVE_OUT_NOTE,
  SCANNER_IDENTITY,
  summarizeCopyContents,
  type DirectoryHandleLike,
  type FileHandleLike,
  type WebkitDirectoryEntryLike,
  type WebkitFileEntryLike
} from "./scanner-ui";
import {
  BUNDLED_DOCS_ELEMENT_ID,
  HISTORY_ELEMENT_ID,
  HISTORY_HEAD_ELEMENT_ID,
  READ_ONLY_SHARE_ATTR,
  SCAN_META_ELEMENT_ID,
  STORED_SCAN_ELEMENT_ID
} from "./stored-scan";
import { SCAN_WORKER_ELEMENT_ID } from "./worker-block";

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

describe("estimateCopySizes", () => {
  it("counts exact UTF-8 byte lengths across multi-byte scripts, doctype, and stripped worker/grammar/history blocks", () => {
    const unicodeBundle = "/* \u2014 \u2192 \u00b7 */".repeat(4_000);
    const workerOuter = `<script id="${SCAN_WORKER_ELEMENT_ID}" type="application/octet-stream" data-sha256="abc">WORKERDATA</script>`;
    const grammarOuter = `<script data-grammar="ts" data-sha256="def">GRAMMARDATA</script>`;
    const historyOuter = `<script id="${HISTORY_ELEMENT_ID}" type="application/octet-stream">HISTORYBYTES</script>`;
    const historyHeadOuter = `<script id="${HISTORY_HEAD_ELEMENT_ID}" type="application/json">{"commits":1}</script>`;
    const oldData = "AAAA";
    const oldMeta = `{"folderName":"old"}`;
    const fullOuter =
      `<html><head><title>Live Documentation</title><script>${unicodeBundle}</script></head>` +
      `<body>${workerOuter}${grammarOuter}${historyOuter}${historyHeadOuter}` +
      `<script id="${STORED_SCAN_ELEMENT_ID}" type="application/octet-stream">${oldData}</script>` +
      `<script id="${SCAN_META_ELEMENT_ID}" type="application/json">${oldMeta}</script></body></html>`;

    const fakeRoot = {
      outerHTML: fullOuter,
      hasAttribute: () => false,
      querySelector(selector: string) {
        if (selector === `#${STORED_SCAN_ELEMENT_ID}`) return { textContent: oldData };
        if (selector === `#${SCAN_META_ELEMENT_ID}`) return { textContent: oldMeta };
        if (selector === `#${HISTORY_ELEMENT_ID}`) return { outerHTML: historyOuter };
        if (selector === `#${HISTORY_HEAD_ELEMENT_ID}`) return { outerHTML: historyHeadOuter };
        if (selector === `#${SCAN_WORKER_ELEMENT_ID}`) return { outerHTML: workerOuter };
        if (selector === "title") return { textContent: "Live Documentation" };
        if (selector === "body") return { hasAttribute: () => false };
        return null;
      },
      querySelectorAll(selector: string) {
        return selector === "script[data-grammar]" ? [{ outerHTML: grammarOuter }] : [];
      }
    } as unknown as HTMLElement;

    const bytes = new Uint8Array(100);
    const fromPage = estimateCopySizes(fakeRoot, {
      scans: [{ folderName: "App", bytes }],
      meta: { folderName: "App", board: { path: "board.md", text: "# Board\n" } },
      fromPage: true
    });
    const replaced = estimateCopySizes(fakeRoot, {
      scans: [{ folderName: "App", bytes }],
      meta: { folderName: "App", board: { path: "board.md", text: "# Board\n" } },
      fromPage: false
    });
    const multiFolder = estimateCopySizes(fakeRoot, {
      scans: [
        { folderName: "Portal", bytes },
        { folderName: "Gateway", bytes: new Uint8Array(60) }
      ],
      meta: { folderName: "Portal + Gateway", folders: ["Portal", "Gateway"] },
      fromPage: false
    });

    const enc = new TextEncoder();
    const expectedShareFromPage =
      `<!DOCTYPE html>\n<html><head><title>App \u2014 Live Documentation</title><script>${unicodeBundle}</script></head>` +
      `<body ${READ_ONLY_SHARE_ATTR}="true">${historyOuter}${historyHeadOuter}` +
      `<script id="${STORED_SCAN_ELEMENT_ID}" type="application/octet-stream">${"A".repeat(Math.ceil(100 / 3) * 4)}</script>` +
      `<script id="${SCAN_META_ELEMENT_ID}" type="application/json">${JSON.stringify({ folderName: "App", board: { path: "board.md", text: "# Board\n" }, source: "saved", readOnly: true })}</script></body></html>`;
    expect(fromPage.shareBytes).toBe(enc.encode(expectedShareFromPage).byteLength);

    const expectedShareReplaced =
      `<!DOCTYPE html>\n<html><head><title>App \u2014 Live Documentation</title><script>${unicodeBundle}</script></head>` +
      `<body ${READ_ONLY_SHARE_ATTR}="true">` +
      `<script id="${STORED_SCAN_ELEMENT_ID}" type="application/octet-stream">${"A".repeat(Math.ceil(100 / 3) * 4)}</script>` +
      `<script id="${SCAN_META_ELEMENT_ID}" type="application/json">${JSON.stringify({ folderName: "App", source: "saved", readOnly: true })}</script></body></html>`;
    expect(replaced.shareBytes).toBe(enc.encode(expectedShareReplaced).byteLength);

    const expectedShareMulti =
      `<!DOCTYPE html>\n<html><head><title>Portal + Gateway \u2014 Live Documentation</title><script>${unicodeBundle}</script></head>` +
      `<body ${READ_ONLY_SHARE_ATTR}="true">` +
      `<script id="${STORED_SCAN_ELEMENT_ID}" type="application/octet-stream">${"A".repeat(Math.ceil(100 / 3) * 4)}</script>` +
      `<script id="${STORED_SCAN_ELEMENT_ID}-2" type="application/octet-stream">${"A".repeat(Math.ceil(60 / 3) * 4)}</script>` +
      `<script id="${SCAN_META_ELEMENT_ID}" type="application/json">${JSON.stringify({ folderName: "Portal + Gateway", folders: ["Portal", "Gateway"], source: "saved", readOnly: true })}</script></body></html>`;
    expect(multiFolder.shareBytes).toBe(enc.encode(expectedShareMulti).byteLength);
  });

  it("retains #live-docs-bundled-docs bytes on fromPage copies and drops them on replacement scans", () => {
    const bundledDocsOuter = `<script id="${BUNDLED_DOCS_ELEMENT_ID}" type="application/json">${JSON.stringify({ bundledMarkdown: { "docs/guide.md": "Guide body ".repeat(200) } })}</script>`;
    const oldData = "AAAA";
    const oldMeta = `{"folderName":"old"}`;
    const fullOuter =
      `<html><head><title>Live Documentation</title></head><body>${bundledDocsOuter}` +
      `<script id="${STORED_SCAN_ELEMENT_ID}" type="application/octet-stream">${oldData}</script>` +
      `<script id="${SCAN_META_ELEMENT_ID}" type="application/json">${oldMeta}</script></body></html>`;

    const fakeRoot = {
      outerHTML: fullOuter,
      hasAttribute: () => false,
      querySelector(selector: string) {
        if (selector === `#${STORED_SCAN_ELEMENT_ID}`) return { textContent: oldData };
        if (selector === `#${SCAN_META_ELEMENT_ID}`) return { textContent: oldMeta };
        if (selector === `#${BUNDLED_DOCS_ELEMENT_ID}`) return { outerHTML: bundledDocsOuter };
        if (selector === "title") return { textContent: "Live Documentation" };
        if (selector === "body") return { hasAttribute: () => false };
        return null;
      },
      querySelectorAll: () => []
    } as unknown as HTMLElement;

    const bytes = new Uint8Array(40);
    const kept = estimateCopySizes(fakeRoot, {
      scans: [{ folderName: "App", bytes }],
      meta: { folderName: "App" },
      fromPage: true
    });
    const replaced = estimateCopySizes(fakeRoot, {
      scans: [{ folderName: "App", bytes }],
      meta: { folderName: "App" },
      fromPage: false
    });
    const bundledBytes = new TextEncoder().encode(bundledDocsOuter).byteLength;
    expect(kept.shareBytes - replaced.shareBytes).toBe(bundledBytes);
    expect(kept.workbenchBytes - replaced.workbenchBytes).toBe(bundledBytes);
  });
});

describe("scanner-ui manifest identity and live decoded Save Copy honesty", () => {
  it("derives SCANNER_IDENTITY from the Explorer package manifest rather than a hardcoded string", () => {
    expect(SCANNER_IDENTITY).toBe(`live-documentation ${explorerPackage.version}`);
  });

  it("decodes actual .fpk bytes to report two-number sheet vs saved totals plus symbols, comments, openings, docs, board, and history authors", async () => {
    const written = await writeScan({
      head: { root: "", scanner: SCANNER_IDENTITY, leftOut: [] },
      files: [
        {
          codePath: "docs/README.md",
          archetype: "document",
          entries: [],
          authored: "",
          symbols: [],
          dependencies: []
        },
        {
          codePath: "src/api.ts",
          archetype: "implementation",
          entries: [],
          authored: "",
          description: "Payment API endpoint.",
          symbols: [
            {
              name: "postPayment",
              kind: "function",
              flags: [],
              openings: [{ name: "POST /payments", kind: "route" }],
              references: [],
              sections: [{ title: "Summary", body: ["Creates a payment."] }],
              documentation: []
            },
            { name: "getPayment", kind: "function", flags: [], references: [], sections: [], documentation: [] }
          ],
          dependencies: [{ label: "https://hub.internal/api", qualifiers: ["configuration"] }]
        },
        {
          codePath: "src/helper.ts",
          archetype: "implementation",
          entries: [],
          authored: "",
          symbols: [{ name: "formatMoney", kind: "function", flags: [], references: [], sections: [], documentation: [] }],
          dependencies: []
        }
      ]
    });
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    const summary = await summarizeCopyContents(written.value, {
      visibleOnSheet: 1,
      extraBundledDocs: 2,
      board: "board.md",
      history: { commits: 14, includesAuthors: true }
    });
    expect(summary).toEqual({
      totalFiles: 3,
      visibleOnSheet: 1,
      symbols: 3,
      commentedFiles: 1,
      openings: 2,
      documents: 3,
      board: "board.md",
      history: { commits: 14, includesAuthors: true }
    });

    const subsetLines = formatCopyHonestyLines(summary);
    expect(subsetLines.headline).toBe("1 file on this sheet \u00b7 3 files in the saved copy");
    expect(subsetLines.details).toBe(
      "Includes 3 symbols, 1 file with comments, 2 service addresses, 3 documents, board (board.md), 14 history commits (includes commit author names)."
    );

    const noAuthors = formatCopyHonestyLines({
      ...summary,
      visibleOnSheet: 3,
      board: undefined,
      history: { commits: 4, includesAuthors: false }
    });
    expect(noAuthors.headline).toBe("3 files in the saved copy");
    expect(noAuthors.details).toContain("4 history commits (no commit author names)");
    expect(noAuthors.details).not.toContain("board");

    // Multi-folder estates decode every folder's intact .fpk bytes and sum totals cleanly.
    const multiSummary = await summarizeCopyContents([
      { folderName: "Portal", bytes: written.value },
      { folderName: "Gateway", bytes: written.value }
    ]);
    expect(multiSummary.folders).toBe(2);
    expect(multiSummary.totalFiles).toBe(6);
    expect(multiSummary.symbols).toBe(6);
    const multiLines = formatCopyHonestyLines(multiSummary);
    expect(multiLines.headline).toBe("6 files in the saved copy");
    expect(multiLines.details).toContain("2 folders");

    // Active World Map visual slice warns explicitly that visual filters do not redact hidden systems from the saved file.
    const slicedSummary = await summarizeCopyContents(written.value, {
      worldSlice: { shown: 2, total: 7 }
    });
    const slicedLines = formatCopyHonestyLines(slicedSummary);
    expect(slicedLines.headline).toBe("Showing 2 of 7 systems in this slice \u00b7 3 files in the saved copy");
    expect(slicedLines.details).toContain(
      "Visual filters do not remove hidden systems from the saved file \u2014 this copy carries the full scan (3 files)."
    );

    const genericSlice = formatCopyHonestyLines({ ...slicedSummary, worldSlice: true });
    expect(genericSlice.headline).toBe("Filtered World Map view \u00b7 3 files in the saved copy");
    expect(genericSlice.details).toContain("Visual filters do not remove hidden systems from the saved file");

    const sheetWithSlice = formatCopyHonestyLines({ ...slicedSummary, visibleOnSheet: 1 });
    expect(sheetWithSlice.headline).toBe("1 file on this sheet \u00b7 3 files in the saved copy");
    expect(sheetWithSlice.details).toContain("Visual filters do not remove hidden systems from the saved file");
  });

  it("detects an active World Map slice chip cleanly via activeWorldSlice", () => {
    const docWithChip = (chip: { text?: string; countText?: string } | null): Document => ({
      getElementById: (id: string) =>
        id === "view-world"
          ? {
              querySelector: (selector: string) => {
                if (selector !== ".world-slice-chip:not([hidden])" || !chip) return null;
                return {
                  textContent: chip.text ?? "",
                  querySelector: (inner: string) =>
                    inner === ".world-slice-count" && chip.countText !== undefined
                      ? { textContent: chip.countText }
                      : null
                };
              }
            }
          : null
    }) as unknown as Document;

    expect(activeWorldSlice(docWithChip(null))).toBeUndefined();
    expect(activeWorldSlice(docWithChip({ countText: "Showing 2 of 7" }))).toEqual({ shown: 2, total: 7 });
    expect(activeWorldSlice(docWithChip({ text: "Filtered slice" }))).toBe(true);
  });

  it("carries a plain multi-folder leave-out scope note for Add Folder scans", () => {
    expect(MULTI_FOLDER_LEAVE_OUT_NOTE).toContain("applies only to this folder");
    expect(MULTI_FOLDER_LEAVE_OUT_NOTE).toContain("apply the same rules to both");
  });

  it("uses the engine's leftOutRecord instead of a duplicate local summarizeLeftOut", () => {
    const source = readFileSync(path.resolve(__dirname, "scanner-ui.ts"), "utf8");
    expect(source).not.toContain("summarizeLeftOut");
    expect(source).toContain("leftOutRecord(");
  });

  it("clears the scanner progress live region text, role, and aria-live when hiding the shell", () => {
    const attrs = new Map<string, string>([["role", "status"], ["aria-live", "polite"]]);
    const heading = {
      textContent: "Opening saved scan on your machine…",
      removeAttribute: (name: string): void => { attrs.delete(name); }
    };
    const container = {
      querySelector: (selector: string) => (selector === "#scanner-progress-heading" ? heading : null)
    } as unknown as ParentNode;

    clearProgressStatus(container);
    expect(heading.textContent).toBe("");
    expect(attrs.has("role")).toBe(false);
    expect(attrs.has("aria-live")).toBe(false);

    const source = readFileSync(path.resolve(__dirname, "scanner-ui.ts"), "utf8");
    expect(source.match(/clearProgressStatus\(shell\);/gu)).toHaveLength(2);
  });
});
