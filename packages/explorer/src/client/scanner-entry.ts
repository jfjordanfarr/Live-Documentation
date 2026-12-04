/**
 * Single-file scanning page entry point.
 *
 * @remarks
 * Captures the pristine `document.documentElement` clone BEFORE any runtime DOM mutation so self-saved Filled and
 * Blank HTML copies preserve the exact same executable `<script>` SHA-256 CSP hash across unlimited generations.
 * Then either opens an embedded scan (showing Trust Moment 3 while verifying bytes via `readScan`) or presents the
 * blank scanner Welcome screen.
 *
 * @module scanner-entry
 */

import { attachGlobalErrorHandler } from "./errors";
import { mountExplorerBundle } from "./index";
import { serveScan } from "./scan-worker";
import { createScannerController, type LiveDocsScannerHandle } from "./scanner-ui";
import { readEmbeddedScan } from "./stored-scan";

interface WindowWithScanner extends Window {
  __liveDocsScanner?: LiveDocsScannerHandle;
}

// The same script runs in two places: the page, and the worker the page makes from it to run a scan off its own thread
// (`scan-worker.ts`, 2026-12-04), where there is no document.
if (typeof document === "undefined") {
  serveScan(self as unknown as Parameters<typeof serveScan>[0]);
} else {
  startPage();
}

function startPage(): void {
  attachGlobalErrorHandler();
  // Capture BEFORE any DOM mutation (including applyPalette, Explorer mounting, or scanner UI rendering) so self-saved
  // HTML files always carry the untouched original executable <script> and keep the exact same SHA-256 CSP hash.
  const pristineRoot = document.documentElement.cloneNode(true) as HTMLElement;
  // The page's own script, from which the scan's worker is made: known only while the script first runs.
  const ownScript = document.currentScript;
  void bootScannerPage(pristineRoot, () => ownScript?.textContent ?? "");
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

async function bootScannerPage(pristineRoot: HTMLElement, ownScript: () => string): Promise<void> {
  const shell = document.getElementById("scanner-shell");
  if (!shell) {
    throw new Error("Expected #scanner-shell element in scanning page.");
  }

  const controller = createScannerController({
    shell,
    pristineRoot,
    ownScript,
    onOpenExplorer: (payload) => {
      mountExplorerBundle(payload.data, {
        scan: { bytes: payload.bytes, meta: payload.meta },
        onNewScan: resetForNewScan,
        freshNavigation: true
      });
    },
    onNewScan: resetForNewScan
  });

  (window as WindowWithScanner).__liveDocsScanner = controller.handle;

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

  try {
    const embedded = readEmbeddedScan(document);
    if (embedded) {
      await controller.openFromFpkBytes(embedded.bytes, {
        ...embedded.meta,
        source: "saved"
      });
      return;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    controller.showWelcome(message);
    return;
  }

  controller.showWelcome();
}
