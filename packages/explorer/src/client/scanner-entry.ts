/**
 * Single-file scanning page entry point.
 *
 * @remarks
 * Captures the pristine `document.documentElement` clone BEFORE any runtime DOM mutation so self-saved Filled and
 * Blank HTML copies preserve the exact same executable `<script>` SHA-256 CSP hash across unlimited generations.
 * Then either opens the embedded scans, one for each folder the copy holds (showing Trust Moment 3 while verifying
 * bytes via `readScan`), or presents the blank scanner Welcome screen.
 *
 * @module scanner-entry
 */

import { attachGlobalErrorHandler } from "./errors";
import { mountExplorerBundle } from "./index";
import { beginLocalNavigation, isOpaqueOrigin } from "./persistence/history";
import { scannerStorageScope } from "./persistence/storage-scope";
import { mergeExplorerSearchParams } from "./persistence/view-code";
import { createScannerController, type LiveDocsScannerHandle, type OpenExplorerPayload, type ScannerController } from "./scanner-ui";
import { newcomersFor } from "./scene/scan-here";
import { readEmbeddedBundledDocs, readEmbeddedHistory, readEmbeddedScans, readEmbeddedScene, usesPageAttachments, type EmbeddedScanMeta, type EmbeddedScanSet } from "./stored-scan";
import { SCAN_WORKER_ELEMENT_ID, verifiedWorkerScript, vouchForBlocks } from "./worker-block";

interface WindowWithScanner extends Window {
  __liveDocsScanner?: LiveDocsScannerHandle;
  __worldMap?: unknown;
}

/**
 * The SHA-256 hashes of every non-executable code block carried in this page (the scan worker and each tree-sitter
 * WebAssembly grammar), written into this script by the build (`scannerBuilder.ts`); each block is run or compiled
 * only when it matches its hash (`worker-block.ts`).
 */
declare const SCAN_BLOCK_HASHES: Readonly<Record<string, string>>;

startPage();

function startPage(): void {
  attachGlobalErrorHandler();
  // Capture BEFORE any DOM mutation (including applyPalette, Explorer mounting, or scanner UI rendering) so self-saved
  // HTML files always carry the untouched original executable <script> and keep the exact same SHA-256 CSP hash.
  const pristineRoot = document.documentElement.cloneNode(true) as HTMLElement;
  void bootScannerPage(pristineRoot, () => verifiedWorkerScript());
}

/**
 * True when this document is a lightweight read-only share snapshot (no scan worker or grammar blocks, no scan chrome).
 * A blank scanner missing its worker block is NOT treated as read-only so worker tamper checks still refuse it.
 */
function isReadOnlySharePage(doc: Document, embedded: { meta: EmbeddedScanMeta } | null): boolean {
  if (doc.body.dataset.readOnlyShare === "true") return true;
  if (embedded?.meta.readOnly === true) return true;
  return embedded !== null && !doc.getElementById(SCAN_WORKER_ELEMENT_ID);
}

/** Starts a clean New Scan session, tearing down any mounted Explorer/WebGL state cleanly. */
function resetForNewScan(): void {
  try {
    const next = new URL(window.location.href);
    next.search = `?new=${Date.now()}`;
    next.hash = "";
    window.location.replace(next.href);
  } catch {
    window.location.reload();
  }
}

function combineSignals(existing: AbortSignal, mountSignal: AbortSignal): AbortSignal {
  const combined = new AbortController();
  if (existing.aborted || mountSignal.aborted) {
    combined.abort();
    return combined.signal;
  }
  const abort = (): void => combined.abort();
  existing.addEventListener("abort", abort, { once: true });
  mountSignal.addEventListener("abort", abort, { once: true });
  return combined.signal;
}

function withAbortSignal(
  options: boolean | AddEventListenerOptions | undefined,
  signal: AbortSignal
): AddEventListenerOptions {
  if (typeof options === "boolean") return { capture: options, signal };
  if (!options) return { signal };
  if (options.signal) return { ...options, signal: combineSignals(options.signal, signal) };
  return { ...options, signal };
}

/**
 * Manages clean Explorer mounting and same-tab remounting (for `+ Add Folder` multi-folder World Map transitions),
 * tearing down prior DOM mutations, WebGL contexts, and `window`/`document` listeners before mounting a merged scan.
 */
function createExplorerMounter(
  shell: HTMLElement,
  pristineRoot: HTMLElement,
  boardStorageKey: string | null,
  plantFolder: ScannerController["plantFolder"] | null
): (payload: OpenExplorerPayload) => void {
  let mounted = false;
  let mountAbort: AbortController | null = null;
  let disposeMounted: (() => void) | null = null;

  const resetDomForRemount = (): void => {
    disposeMounted?.();
    disposeMounted = null;
    mountAbort?.abort();
    mountAbort = null;

    for (const canvas of document.querySelectorAll<HTMLCanvasElement>("#graph-svg canvas")) {
      try {
        const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {
        // Ignore WebGL context cleanup errors.
      }
    }
    delete (window as WindowWithScanner).__worldMap;

    // Remove Explorer roots and runtime overlays (backdrops, menus, toasts), keeping #scanner-shell and <script> blocks.
    for (const child of Array.from(document.body.children)) {
      if (child.id === "scanner-shell" || child.tagName === "SCRIPT") continue;
      child.remove();
    }

    const pristineBody = pristineRoot.querySelector("body");
    if (pristineBody) {
      const fragment = document.createDocumentFragment();
      for (const child of Array.from(pristineBody.children)) {
        if (child.id === "scanner-shell" || child.tagName === "SCRIPT") continue;
        fragment.append(child.cloneNode(true));
      }
      shell.after(fragment);
    }

    // Drop stale Explorer query/hash params (e.g. ?view=local from a prior single-folder scan) while preserving foreign params.
    try {
      const nextHref = mergeExplorerSearchParams(window.location.href, {
        s: null,
        view: null,
        mode: null,
        layout: null,
        node: null,
        dir: null
      });
      const cleaned = new URL(nextHref);
      const nextTarget = cleaned.search ? `${cleaned.pathname}${cleaned.search}` : cleaned.pathname;
      if (nextTarget !== `${window.location.pathname}${window.location.search}` || window.location.hash) {
        window.history.replaceState(null, "", nextTarget);
      }
    } catch {
      // Opaque file:// origins may forbid replaceState; continuing cleanly.
    }
  };

  return (payload: OpenExplorerPayload): void => {
    if (mounted) {
      resetDomForRemount();
    }
    const controller = new AbortController();
    mountAbort = controller;
    mounted = true;

    const origWinAdd = window.addEventListener.bind(window);
    const origDocAdd = document.addEventListener.bind(document);
    window.addEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions
    ): void => {
      if (listener) origWinAdd(type, listener, withAbortSignal(options, controller.signal));
    }) as typeof window.addEventListener;
    document.addEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions
    ): void => {
      if (listener) origDocAdd(type, listener, withAbortSignal(options, controller.signal));
    }) as typeof document.addEventListener;

    try {
      const { data, meta, fromPage } = payload;
      if (!fromPage || isOpaqueOrigin()) beginLocalNavigation();
      const keepAttachments = usesPageAttachments(payload);
      const history = keepAttachments ? readEmbeddedHistory(document) : null;
      if (history?.head) data.history = { file: "embedded:history.fpk", head: history.head, embedded: true };
      if (keepAttachments && meta.sampleRoots) data.sampleRoots = meta.sampleRoots;
      const scene = keepAttachments ? readEmbeddedScene(document) : null;
      const embeddedDocs = keepAttachments ? readEmbeddedBundledDocs(document) : null;
      if (embeddedDocs) {
        data.bundledMarkdown = { ...embeddedDocs.bundledMarkdown };
        if (embeddedDocs.bundledMarkdownTree) data.bundledMarkdownTree = embeddedDocs.bundledMarkdownTree;
        if (embeddedDocs.relatedDocLinks?.length) data.relatedDocLinks = embeddedDocs.relatedDocLinks;
      }
      if (keepAttachments && meta.board) {
        data.board = meta.board;
        data.bundledMarkdown = { ...(data.bundledMarkdown ?? {}), [meta.board.path]: meta.board.text };
      }
      disposeMounted = mountExplorerBundle(data, {
        // A newly scanned or extended board lives only in this tab. A saved multi-folder board is
        // reconstructed from its folders, so it too is durable even though it carries no board text.
        boardStorageKey: fromPage ? boardStorageKey : null,
        historySource: history?.source,
        ...(scene ? { scene } : {}),
        ...(plantFolder ? { planting: { newcomers: newcomersFor, join: plantFolder, ...(payload.scene ? { begin: payload.scene } : {}) } } : {})
      });
    } finally {
      window.addEventListener = origWinAdd;
      document.addEventListener = origDocAdd;
    }
  };
}

async function bootScannerPage(pristineRoot: HTMLElement, workerScript: () => Promise<string>): Promise<void> {
  const shell = document.getElementById("scanner-shell");
  if (!shell) {
    throw new Error("Expected #scanner-shell element in scanning page.");
  }

  // Every folder's scan the page carries, each its own bytes: one for a copy of one folder.
  let embedded: EmbeddedScanSet | null = null;
  let embeddedError: string | null = null;
  try {
    embedded = readEmbeddedScans(document);
  } catch (error) {
    embeddedError = error instanceof Error ? error.message : String(error);
  }

  const readOnly = isReadOnlySharePage(document, embedded);
  if (readOnly) {
    document.body.dataset.readOnlyShare = "true";
    vouchForBlocks({});
  } else {
    vouchForBlocks(SCAN_BLOCK_HASHES);
  }

  let pageUrl: URL | null;
  try {
    pageUrl = new URL(window.location.href);
  } catch {
    pageUrl = null;
  }
  const scope = pageUrl ? await scannerStorageScope(pageUrl, embedded?.meta) : null;
  // The controller opens what the mounter shows, and the mounter's map hands it back what is put on its board.
  const mountExplorer = createExplorerMounter(shell, pristineRoot, embedded ? scope : null, readOnly ? null : (...asked) => controller.plantFolder(...asked));
  const controller: ScannerController = createScannerController({
    shell,
    pristineRoot,
    leaveOutKey: scope && `${scope}.leave-out`,
    workerScript,
    readOnly,
    onOpenExplorer: mountExplorer,
    onNewScan: resetForNewScan
  });

  (window as WindowWithScanner).__liveDocsScanner = controller.handle;

  if (readOnly) {
    if (embeddedError) {
      controller.showReadOnlyError(embeddedError);
      return;
    }
    if (!embedded) {
      controller.showReadOnlyError("This read-only snapshot does not contain an embedded scan.");
      return;
    }
    try {
      await controller.openEmbeddedScan(embedded);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      controller.showReadOnlyError(message);
    }
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const requestedNew = params.has("new");
  if (requestedNew) {
    // Strip the one-shot ?new= flag when the origin allows it so a later manual reload behaves normally.
    try {
      const cleaned = new URL(window.location.href);
      cleaned.searchParams.delete("new");
      const target = cleaned.searchParams.toString() ? `${cleaned.pathname}?${cleaned.searchParams.toString()}` : cleaned.pathname;
      window.history.replaceState(null, "", target);
    } catch {
      // Opaque file:// origins may forbid replaceState; continuing cleanly.
    }
    controller.showWelcome();
    return;
  }

  if (embeddedError) {
    controller.showWelcome(embeddedError);
    return;
  }

  if (embedded) {
    try {
      await controller.openEmbeddedScan(embedded);
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      controller.showWelcome(message);
      return;
    }
  }

  controller.showWelcome();
}
