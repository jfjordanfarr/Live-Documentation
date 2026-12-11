/**
 * Unified client for the 2D Local Map's off-thread layout solver.
 *
 * Boots ONE inline Blob Worker from the esbuild-injected `LAYOUT_WORKER_SCRIPT`
 * constant across Hosted, Portable Workbench, and Read-Only HTML surfaces
 * (covered automatically by the main script's CSP SHA-256 hash). Falls back
 * safely to running the exact same incremental runner in-process if `Worker` is
 * unavailable or blocked by a host sandbox.
 */

import {
  createLayoutJobRunner,
  type LayoutWorkerIncoming,
  type LayoutWorkerRequest,
  type LayoutWorkerUpdate
} from "./layout-worker";

/** Minified IIFE source of `layout-worker-entry.ts`, injected at bundle time via esbuild `define`. */
declare const LAYOUT_WORKER_SCRIPT: string | undefined;

/** Client handle for submitting, pausing, resuming, cancelling, and tearing down off-thread 2D layout jobs. */
export interface LayoutWorkerClient {
  /** Submit a versioned layout job, superseding any earlier job; returns a cancel function. */
  submit(request: LayoutWorkerRequest, onUpdate: (update: LayoutWorkerUpdate) => void): () => void;
  /** Pause the active job without discarding its search state (e.g. when the Local Map or tab is hidden). */
  pause(jobId: number): void;
  /** Resume a previously paused job from its exact search state. */
  resume(jobId: number): void;
  /** Cancel the active job without tearing down the worker. */
  cancel(jobId: number): void;
  /** Terminate the underlying worker and cancel any pending fallback timers. */
  dispose(): void;
}

/** Read the build-injected worker script safely (undefined inside unit tests without esbuild define). */
function embeddedWorkerScript(): string | null {
  try {
    return typeof LAYOUT_WORKER_SCRIPT === "string" && LAYOUT_WORKER_SCRIPT.length > 0
      ? LAYOUT_WORKER_SCRIPT
      : null;
  } catch {
    return null;
  }
}

/**
 * Create a lazily booted layout worker client. Only instantiates the Blob Worker
 * on the first Flow/multi-start job so calm Structure views pay zero Worker cost.
 */
export function createLayoutWorkerClient(): LayoutWorkerClient {
  let worker: Worker | null = null;
  let pendingBlobUrl = "";
  let workerFailed = false;
  let activeJobId = 0;
  let activeRequest: LayoutWorkerRequest | null = null;
  let activeListener: ((update: LayoutWorkerUpdate) => void) | null = null;
  let paused = false;
  let bufferedWhilePaused: LayoutWorkerUpdate | null = null;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  let fallbackStep: (() => boolean) | null = null;
  let fallbackPhase: "initial" | "search" = "initial";

  const revokeBlobUrl = (): void => {
    if (!pendingBlobUrl) return;
    const url = pendingBlobUrl;
    pendingBlobUrl = "";
    URL.revokeObjectURL(url);
  };

  const clearFallbackTimer = (): void => {
    if (fallbackTimer !== null) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const clearFallback = (): void => {
    clearFallbackTimer();
    fallbackStep = null;
    fallbackPhase = "initial";
  };

  const deliverUpdate = (update: LayoutWorkerUpdate): void => {
    if (update.jobId !== activeJobId) return;
    if (paused) {
      bufferedWhilePaused = bufferedWhilePaused && !update.adopted && bufferedWhilePaused.adopted
        ? { ...update, adopted: bufferedWhilePaused.adopted }
        : update;
      return;
    }
    if (update.stats.settled) activeRequest = null;
    activeListener?.(update);
  };

  const scheduleFallbackPump = (jobId: number): void => {
    if (paused || fallbackTimer !== null || !fallbackStep || activeJobId !== jobId) return;
    fallbackTimer = setTimeout(() => {
      fallbackTimer = null;
      if (paused || activeJobId !== jobId || !fallbackStep) return;
      const more = fallbackStep();
      if (activeJobId !== jobId) return;
      if (more) {
        if (!paused) scheduleFallbackPump(jobId);
      } else {
        fallbackStep = null;
      }
    }, fallbackPhase === "search" ? 16 : 0);
  };

  // Minimal safety net when Worker is absent or blocked asynchronously (Vitest, restricted sandbox iframe):
  // execute the exact same incremental runner one candidate per timer turn.
  const runFallback = (request: LayoutWorkerRequest): void => {
    clearFallback();
    fallbackPhase = "initial";
    fallbackStep = createLayoutJobRunner(
      request,
      () => activeJobId !== request.jobId,
      update => deliverUpdate(update),
      phase => {
        if (activeJobId === request.jobId) fallbackPhase = phase;
      }
    );
    scheduleFallbackPump(request.jobId);
  };

  const ensureWorker = (): Worker | null => {
    if (worker) return worker;
    if (workerFailed || typeof Worker !== "function" || typeof Blob !== "function" || typeof URL?.createObjectURL !== "function") {
      return null;
    }
    const source = embeddedWorkerScript();
    if (!source) return null;
    try {
      pendingBlobUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      const instance = new Worker(pendingBlobUrl);
      instance.addEventListener("message", event => {
        // Script is confirmed loaded and running; safe to revoke the temporary Blob URL without racing load.
        revokeBlobUrl();
        const update = event.data as LayoutWorkerUpdate | undefined;
        if (!update || update.type !== "update" || update.jobId !== activeJobId) return;
        deliverUpdate(update);
      });
      instance.addEventListener("error", () => {
        revokeBlobUrl();
        workerFailed = true;
        worker?.terminate();
        worker = null;
        // Never leave an in-flight job wedged in `refining` state if a host sandbox rejects the Blob Worker asynchronously.
        if (activeRequest && activeRequest.jobId === activeJobId) {
          runFallback(activeRequest);
        }
      });
      worker = instance;
      return worker;
    } catch {
      revokeBlobUrl();
      workerFailed = true;
      return null;
    }
  };

  const pause = (jobId: number): void => {
    if (jobId !== activeJobId || paused) return;
    paused = true;
    clearFallbackTimer();
    if (worker) {
      const msg: LayoutWorkerIncoming = { type: "pause", jobId };
      worker.postMessage(msg);
    }
  };

  const resume = (jobId: number): void => {
    if (jobId !== activeJobId || !paused) return;
    paused = false;
    if (bufferedWhilePaused) {
      const pending = bufferedWhilePaused;
      bufferedWhilePaused = null;
      deliverUpdate(pending);
      if (activeJobId !== jobId) return;
    }
    if (worker) {
      const msg: LayoutWorkerIncoming = { type: "resume", jobId };
      worker.postMessage(msg);
    } else if (fallbackStep) {
      scheduleFallbackPump(jobId);
    }
  };

  const cancel = (jobId: number): void => {
    if (jobId !== activeJobId) return;
    activeJobId++;
    activeRequest = null;
    activeListener = null;
    paused = false;
    bufferedWhilePaused = null;
    clearFallback();
    if (worker) {
      const msg: LayoutWorkerIncoming = { type: "cancel", jobId };
      worker.postMessage(msg);
    }
  };

  const submit = (request: LayoutWorkerRequest, onUpdate: (update: LayoutWorkerUpdate) => void): (() => void) => {
    clearFallback();
    paused = false;
    bufferedWhilePaused = null;
    activeJobId = request.jobId;
    activeRequest = request;
    activeListener = onUpdate;

    const liveWorker = ensureWorker();
    if (liveWorker) {
      const msg: LayoutWorkerIncoming = { type: "solve", request };
      liveWorker.postMessage(msg);
      return () => cancel(request.jobId);
    }

    runFallback(request);
    return () => cancel(request.jobId);
  };

  const dispose = (): void => {
    activeJobId++;
    activeRequest = null;
    activeListener = null;
    paused = false;
    bufferedWhilePaused = null;
    clearFallback();
    revokeBlobUrl();
    if (worker) {
      worker.terminate();
      worker = null;
    }
  };

  return { submit, pause, resume, cancel, dispose };
}
