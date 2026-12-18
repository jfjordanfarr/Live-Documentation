/**
 * @file studio-helper.ts
 * @description Reusable building blocks for headless VP8 walkthrough captures and studio launcher
 * packages: an in-process loopback static server, a strict-CSP-safe pointer cue overlay, WebM codec
 * header inspection and optional ffmpeg decode verification, a fixed-pixel mouse wrapper that records
 * intended screen coordinates before every dispatch (so locators can never mask a moved control), and
 * a local HTML link verifier for `Start.html` launchers. Re-exports `browserLaunchOptions`,
 * `asksForCard`, and `CARD_RENDERER` from `tests/e2e/browser-launch.ts` so GPU launch configuration
 * stays in one place.
 */

import type { Page } from "@playwright/test";
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as http from "node:http";
import type { AddressInfo } from "node:net";
import * as path from "node:path";

export { asksForCard, browserLaunchOptions, CARD_RENDERER } from "../../tests/e2e/browser-launch";

/** Default MIME types served by {@link serveStatic} for Explorer bundles, WASM grammars, and studio media. */
export const STATIC_MIME_TYPES: Readonly<Record<string, string>> = {
  ".cjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".fpk": "application/octet-stream",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

/** Running loopback HTTP server returned by {@link serveStatic}. */
export interface StaticServer {
  /** Base origin, e.g. `http://127.0.0.1:41234`. */
  readonly origin: string;
  /** Bound ephemeral TCP port on `127.0.0.1`. */
  readonly port: number;
  /** Resolved filesystem directory being served. */
  readonly root: string;
  /** Stops the server and closes any keep-alive sockets so scripts exit cleanly. */
  close(): Promise<void>;
}

/**
 * Starts a lightweight in-process `http.Server` bound to `127.0.0.1:0` serving static files from `dir`
 * with `Cache-Control: no-store`, strict directory-traversal checks, and proper MIME types for
 * Explorer assets (`.html`, `.js`, `.css`, `.wasm`, `.json`, `.svg`, `.fpk`, and studio media).
 */
export async function serveStatic(dir: string): Promise<StaticServer> {
  const root = path.resolve(dir);
  const rootWithSep = root.endsWith(path.sep) ? root : `${root}${path.sep}`;

  const server = http.createServer((req, res) => {
    const method = req.method ?? "GET";
    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8", Allow: "GET, HEAD" });
      res.end("Method Not Allowed");
      return;
    }

    let pathname: string;
    try {
      const rawPath = (req.url ?? "/").split(/[?#]/u, 1)[0];
      pathname = decodeURIComponent(rawPath);
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Bad Request");
      return;
    }

    const relative = pathname.replace(/^\/+/u, "");
    let filePath = path.resolve(root, relative);
    if (filePath !== root && !filePath.startsWith(rootWithSep)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    fs.stat(filePath, (statErr, stats) => {
      if (statErr) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }
      if (stats.isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!filePath.startsWith(rootWithSep)) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
      }
      fs.readFile(filePath, (readErr, data) => {
        if (readErr) {
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("Not Found");
          return;
        }
        const contentType = STATIC_MIME_TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream";
        res.writeHead(200, {
          "Content-Type": contentType,
          "Content-Length": String(data.byteLength),
          "Cache-Control": "no-store"
        });
        if (method === "HEAD") res.end();
        else res.end(data);
      });
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolve();
    });
  });

  const address = server.address() as AddressInfo;
  const port = address.port;
  return {
    origin: `http://127.0.0.1:${port}`,
    port,
    root,
    close: () => new Promise<void>((resolve, reject) => {
      server.closeAllConnections?.();
      server.close(err => (err ? reject(err) : resolve()));
    })
  };
}

/** Visual tuning for {@link installPointerCue}. */
export interface PointerCueOptions {
  /** DOM element ID used to keep installation idempotent across navigations. */
  id?: string;
  /** CSS `z-index` for the fixed non-interactive overlay (defaults to `2147483647`). */
  zIndex?: number;
  /** Outer ring diameter in CSS pixels (defaults to `26`). */
  sizePx?: number;
  /** Inner dot fill colour (defaults to `#ffffff`). */
  color?: string;
  /** Outer ring accent colour (defaults to `#111827`). */
  ringColor?: string;
  /** Press-pulse ring colour (defaults to `#f59e0b`). */
  pulseColor?: string;
}

/** Minimal Playwright `Page` subset accepted by {@link installPointerCue}. */
export interface PointerCuePage {
  /** Schedules a script to run on future document creations in this page. */
  addInitScript(script: { content: string }): Promise<unknown>;
  /** Evaluates a plain script string inside the currently loaded document. */
  evaluate(script: string): Promise<unknown>;
}

/**
 * Builds the plain-JavaScript browser source for the pointer cue overlay.
 * Sent as raw JS (never a compiled TS function) so `tsx`'s `__name` helper is never referenced inside
 * the page, and styled strictly via CSSOM (`element.style.*`) so strict-CSP snapshots without
 * `'unsafe-inline'` accept it with zero violations.
 */
export function buildPointerCueScript(options: PointerCueOptions = {}): string {
  const id = options.id ?? "ld-studio-pointer-cue";
  const zIndex = options.zIndex ?? 2147483647;
  const sizePx = options.sizePx ?? 26;
  const dotPx = Math.max(6, Math.round(sizePx * 0.3));
  const color = options.color ?? "#ffffff";
  const ringColor = options.ringColor ?? "#111827";
  const pulseColor = options.pulseColor ?? "#f59e0b";
  return `(() => {
  const ID = ${JSON.stringify(id)};
  const FLAG = "__ldPointerCue:" + ID;
  if (globalThis[FLAG]) return;
  globalThis[FLAG] = true;
  const SIZE = ${JSON.stringify(sizePx)};
  const DOT = ${JSON.stringify(dotPx)};
  const COLOR = ${JSON.stringify(color)};
  const RING = ${JSON.stringify(ringColor)};
  const PULSE = ${JSON.stringify(pulseColor)};
  const Z = ${JSON.stringify(String(zIndex))};
  let root = null;
  let ring = null;
  let dot = null;
  let ripple = null;
  let wheelTimer = 0;
  let pressed = false;
  let lastX = -9999;
  let lastY = -9999;

  const ensure = function () {
    const existing = document.getElementById(ID);
    if (existing) {
      root = existing;
      ring = existing.firstChild;
      dot = ring ? ring.nextSibling : null;
      ripple = dot ? dot.nextSibling : null;
      return true;
    }
    const host = document.body || document.documentElement;
    if (!host) return false;
    root = document.createElement("div");
    root.id = ID;
    root.setAttribute("aria-hidden", "true");
    root.style.position = "fixed";
    root.style.left = "0";
    root.style.top = "0";
    root.style.width = SIZE + "px";
    root.style.height = SIZE + "px";
    root.style.marginLeft = (-SIZE / 2) + "px";
    root.style.marginTop = (-SIZE / 2) + "px";
    root.style.pointerEvents = "none";
    root.style.userSelect = "none";
    root.style.zIndex = Z;
    root.style.opacity = "0";
    root.style.transform = "translate3d(-9999px, -9999px, 0)";
    root.style.transition = "opacity 120ms ease-out";
    root.style.willChange = "transform, opacity";

    ring = document.createElement("div");
    ring.style.position = "absolute";
    ring.style.inset = "0";
    ring.style.boxSizing = "border-box";
    ring.style.borderRadius = "50%";
    ring.style.border = "2px solid " + COLOR;
    ring.style.boxShadow = "0 0 0 1.5px " + RING + ", 0 2px 6px rgba(0, 0, 0, 0.35)";
    ring.style.transition = "transform 90ms ease-out, border-color 90ms ease-out";

    dot = document.createElement("div");
    dot.style.position = "absolute";
    dot.style.left = "50%";
    dot.style.top = "50%";
    dot.style.width = DOT + "px";
    dot.style.height = DOT + "px";
    dot.style.marginLeft = (-DOT / 2) + "px";
    dot.style.marginTop = (-DOT / 2) + "px";
    dot.style.borderRadius = "50%";
    dot.style.background = COLOR;
    dot.style.boxShadow = "0 0 0 1.5px " + RING;
    dot.style.transition = "transform 90ms ease-out, background-color 90ms ease-out";

    ripple = document.createElement("div");
    ripple.style.position = "absolute";
    ripple.style.inset = "-4px";
    ripple.style.borderRadius = "50%";
    ripple.style.border = "2px solid " + PULSE;
    ripple.style.opacity = "0";
    ripple.style.transform = "scale(0.6)";

    root.appendChild(ring);
    root.appendChild(dot);
    root.appendChild(ripple);
    host.appendChild(root);
    return true;
  };

  const place = function (x, y) {
    lastX = x;
    lastY = y;
    if (!ensure()) return;
    root.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";
    root.style.opacity = "1";
  };

  const pulse = function (scaleTo) {
    if (!ensure() || !ripple) return;
    ripple.style.transition = "none";
    ripple.style.opacity = "0.95";
    ripple.style.transform = "scale(0.65)";
    void ripple.offsetWidth;
    ripple.style.transition = "transform 280ms ease-out, opacity 280ms ease-out";
    ripple.style.opacity = "0";
    ripple.style.transform = "scale(" + scaleTo + ")";
  };

  window.addEventListener("pointermove", function (e) {
    place(e.clientX, e.clientY);
  }, { capture: true, passive: true });

  window.addEventListener("pointerdown", function (e) {
    pressed = true;
    place(e.clientX, e.clientY);
    if (!ring || !dot) return;
    ring.style.borderColor = PULSE;
    ring.style.transform = e.button === 2 ? "scale(0.88)" : "scale(0.76)";
    dot.style.background = PULSE;
    dot.style.transform = "scale(1.25)";
    pulse(e.button === 2 ? 1.85 : 1.6);
  }, { capture: true, passive: true });

  const release = function () {
    if (!pressed) return;
    pressed = false;
    if (!ring || !dot) return;
    ring.style.borderColor = COLOR;
    ring.style.transform = "scale(1)";
    dot.style.background = COLOR;
    dot.style.transform = "scale(1)";
  };
  window.addEventListener("pointerup", release, { capture: true, passive: true });
  window.addEventListener("pointercancel", release, { capture: true, passive: true });

  window.addEventListener("wheel", function (e) {
    if (lastX < -9000) place(e.clientX, e.clientY);
    if (!ring) return;
    ring.style.transform = e.deltaY < 0 ? "scale(1.18)" : "scale(0.86)";
    window.clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(function () {
      if (!pressed && ring) ring.style.transform = "scale(1)";
    }, 120);
  }, { capture: true, passive: true });

  document.documentElement.addEventListener("pointerleave", function () {
    if (root && !pressed) root.style.opacity = "0";
  }, { passive: true });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensure, { once: true });
  } else {
    ensure();
  }
})();`;
}

/**
 * Installs a crisp, non-interactive visible pointer dot/ring with press and wheel pulse feedback on
 * `page` (for silent VP8 walkthrough recordings). Registers via both `addInitScript` (surviving
 * navigations) and `evaluate` (taking effect immediately on the active document).
 */
export async function installPointerCue(page: PointerCuePage, options?: PointerCueOptions): Promise<void> {
  const script = buildPointerCueScript(options);
  await page.addInitScript({ content: script });
  await page.evaluate(script);
}

/** Video codec IDs inspected from a WebM/Matroska container header. */
export type WebmCodec = "V_VP8" | "V_VP9" | "V_AV1" | "unknown";

const WEBM_CODECS: readonly Exclude<WebmCodec, "unknown">[] = ["V_VP8", "V_VP9", "V_AV1"];
const WEBM_HEADER_BYTES = 8192;

/**
 * Reads the first 8 KB of `filePath` and identifies its WebM video codec ID (`"V_VP8"`, `"V_VP9"`,
 * `"V_AV1"`, or `"unknown"`). Prefers an exact EBML `CodecID` element (`0x86 0x85 <codec>`) so
 * container metadata strings cannot shadow the real track header, falling back to an ASCII scan for
 * lightweight synthetic buffers.
 */
export function inspectWebmCodec(filePath: string): WebmCodec {
  const buffer = Buffer.alloc(WEBM_HEADER_BYTES);
  const fd = fs.openSync(filePath, "r");
  let bytesRead: number;
  try {
    bytesRead = fs.readSync(fd, buffer, 0, WEBM_HEADER_BYTES, 0);
  } finally {
    fs.closeSync(fd);
  }
  const slice = buffer.subarray(0, bytesRead);
  for (const codec of WEBM_CODECS) {
    const ebmlTag = Buffer.concat([Buffer.from([0x86, 0x80 | codec.length]), Buffer.from(codec, "ascii")]);
    if (slice.indexOf(ebmlTag) !== -1) return codec;
  }
  for (const codec of WEBM_CODECS) {
    if (slice.indexOf(Buffer.from(codec, "ascii")) !== -1) return codec;
  }
  return "unknown";
}

/**
 * Enforces that `filePath` is encoded as `V_VP8` (required by VS Code Video Preview) and, when
 * `ffmpeg` is provided (either an executable path or a `[command, ...prefixArgs]` vector, spawned
 * without a shell), verifies that the file decodes cleanly via `-v error -i <filePath> -f null -`.
 */
export function assertVp8AndDecodable(filePath: string, ffmpeg?: string | readonly [string, ...string[]]): void {
  const codec = inspectWebmCodec(filePath);
  if (codec !== "V_VP8") {
    throw new Error(`Expected V_VP8 WebM at ${filePath}, but detected ${codec} (VS Code Video Preview rejects non-VP8).`);
  }
  if (!ffmpeg) return;
  const [command, ...prefixArgs] = typeof ffmpeg === "string" ? [ffmpeg] : ffmpeg;
  if (!command) return;
  const result = spawnSync(command, [...prefixArgs, "-v", "error", "-i", filePath, "-f", "null", "-"], { encoding: "utf8" });
  if (result.error) {
    throw new Error(`Failed to execute ffmpeg (${command}) on ${filePath}: ${result.error.message}`);
  }
  const stderr = (result.stderr ?? "").trim();
  if (result.status !== 0 || stderr.length > 0) {
    throw new Error(`ffmpeg decode check failed for ${filePath} (exit ${String(result.status)}): ${stderr || "unknown error"}`);
  }
}

/** Explorer view category recorded alongside fixed-pixel pointer telemetry. */
export type StudioViewKind = "world" | "2d" | "3d" | "other";

/** Semantic interpretation of a pointer drag gesture. */
export type StudioDragMode = "pan" | "orbit";

/** Mouse button accepted by {@link createFixedPixelMouse}. */
export type StudioMouseButton = "left" | "middle" | "right";

/** Keyboard modifier keys that can be held across pointer actions. */
export type StudioModifier = "Shift" | "Control" | "Alt" | "Meta";

/** One recorded pointer gesture emitted *before* the underlying Playwright mouse call runs. */
export interface FixedPixelMouseEvent {
  /** Monotonic 1-based sequence number. */
  readonly seq: number;
  /** Pointer action kind. */
  readonly action: "move" | "click" | "dblclick" | "down" | "up" | "drag" | "wheel";
  /** Human-readable intent label describing what the pointer is targeting. */
  readonly label: string;
  /** Intended target X coordinate in CSS pixels, recorded before moving. */
  readonly intendedX: number;
  /** Intended target Y coordinate in CSS pixels, recorded before moving. */
  readonly intendedY: number;
  /** Elapsed milliseconds since {@link createFixedPixelMouse} was created. */
  readonly atMs: number;
  /** Active Explorer view at the moment of dispatch. */
  readonly view: StudioViewKind;
  /** Actual mouse button pressed (`left` / `middle` / `right`). */
  readonly button?: StudioMouseButton;
  /** Modifiers held during the gesture (omitted when none). */
  readonly modifiers?: readonly StudioModifier[];
  /** Classified drag gesture mode (`pan` vs `orbit`). */
  readonly mode?: StudioDragMode;
  /** Drag destination X coordinate in CSS pixels. */
  readonly toX?: number;
  /** Drag destination Y coordinate in CSS pixels. */
  readonly toY?: number;
  /** Interpolation step count for `move` / `drag`. */
  readonly steps?: number;
  /** Horizontal wheel delta in pixels. */
  readonly deltaX?: number;
  /** Vertical wheel delta in pixels. */
  readonly deltaY?: number;
}

/** Options configuring {@link createFixedPixelMouse}. */
export interface FixedPixelMouseOptions {
  /** Initial Explorer view (defaults to `"other"`). */
  view?: StudioViewKind;
  /** Clock callback returning milliseconds (defaults to `Date.now`). */
  now?: () => number;
  /** Optional synchronous callback invoked right after each event is recorded (before dispatch). */
  onEvent?: (event: FixedPixelMouseEvent) => void;
}

/** Minimal Playwright `Page` subset accepted by {@link createFixedPixelMouse}. */
export interface FixedPixelMousePage {
  /** Underlying mouse dispatcher. */
  readonly mouse: Pick<Page["mouse"], "move" | "click" | "dblclick" | "down" | "up" | "wheel">;
  /** Underlying keyboard dispatcher for held modifiers. */
  readonly keyboard: Pick<Page["keyboard"], "down" | "up">;
}

/** Fixed-pixel mouse recorder returned by {@link createFixedPixelMouse}. */
export interface FixedPixelMouse {
  /** Updates the active view recorded on subsequent telemetry entries. */
  setView(view: StudioViewKind): void;
  /** Records `{ intendedX, intendedY, label, atMs }` before moving the pointer. */
  move(intendedX: number, intendedY: number, label: string, options?: { steps?: number }): Promise<void>;
  /** Records `{ intendedX, intendedY, label, atMs }` before clicking the exact pixel. */
  click(intendedX: number, intendedY: number, label: string, options?: { button?: StudioMouseButton; clickCount?: number; delay?: number; modifiers?: readonly StudioModifier[] }): Promise<void>;
  /** Records `{ intendedX, intendedY, label, atMs }` before double-clicking the exact pixel. */
  dblclick(intendedX: number, intendedY: number, label: string, options?: { button?: StudioMouseButton; delay?: number; modifiers?: readonly StudioModifier[] }): Promise<void>;
  /** Records `{ intendedX, intendedY, label, atMs }` before moving and pressing down. */
  down(intendedX: number, intendedY: number, label: string, options?: { button?: StudioMouseButton; modifiers?: readonly StudioModifier[] }): Promise<void>;
  /** Records `{ intendedX, intendedY, label, atMs }` before moving and releasing. */
  up(intendedX: number, intendedY: number, label: string, options?: { button?: StudioMouseButton; modifiers?: readonly StudioModifier[] }): Promise<void>;
  /** Records `{ intendedX, intendedY, label, atMs, button, modifiers, view, mode }` before dragging from start to end. */
  drag(fromX: number, fromY: number, toX: number, toY: number, label: string, options?: { button?: StudioMouseButton; modifiers?: readonly StudioModifier[]; steps?: number; mode?: StudioDragMode }): Promise<void>;
  /** Records `{ intendedX, intendedY, label, atMs, deltaX, deltaY }` before moving and wheeling. */
  wheel(intendedX: number, intendedY: number, deltaX: number, deltaY: number, label: string, options?: { modifiers?: readonly StudioModifier[] }): Promise<void>;
  /** Returns all recorded events in chronological order. */
  events(): readonly FixedPixelMouseEvent[];
  /** Serializes all recorded events as newline-delimited JSON (JSONL). */
  toJsonl(): string;
  /** Writes the JSONL telemetry log to `filePath`, creating parent directories as needed. */
  writeJsonl(filePath: string): void;
}

/**
 * Classifies whether a drag gesture acts as `orbit` or `pan` in the given Explorer view:
 * - `"3d"`: left-drag orbits; right, middle, or Shift/Control/Meta-modified drag pans (`forceGraphView.ts`).
 * - `"world"`: right, middle, or Shift-drag orbits; left-drag pans (`worldMap/controller.ts`).
 * - `"2d"` / `"other"`: always pans.
 */
export function classifyDragMode(
  view: StudioViewKind,
  button: StudioMouseButton,
  modifiers: readonly StudioModifier[] = []
): StudioDragMode {
  const shifted = modifiers.includes("Shift");
  const panMod = shifted || modifiers.includes("Control") || modifiers.includes("Meta");
  if (view === "3d") return button === "left" && !panMod ? "orbit" : "pan";
  if (view === "world") return button === "right" || button === "middle" || shifted ? "orbit" : "pan";
  return "pan";
}

function assertPoint(x: number, y: number, label: string): string {
  const cleanLabel = label.trim();
  if (!cleanLabel) throw new Error("Fixed-pixel mouse actions require a non-empty label.");
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`Fixed-pixel mouse action "${cleanLabel}" requires finite coordinates, got (${String(x)}, ${String(y)}).`);
  }
  return cleanLabel;
}

async function withModifiers<T>(
  keyboard: FixedPixelMousePage["keyboard"],
  modifiers: readonly StudioModifier[] | undefined,
  run: () => Promise<T>
): Promise<T> {
  if (!modifiers || modifiers.length === 0) return run();
  for (const key of modifiers) await keyboard.down(key);
  try {
    return await run();
  } finally {
    for (let i = modifiers.length - 1; i >= 0; i--) await keyboard.up(modifiers[i]);
  }
}

/**
 * Wraps Playwright's `page.mouse` so every gesture records `{ intendedX, intendedY, label, atMs }`
 * *before* moving, clicking, dragging, or wheeling, preventing locators from silently reacquiring a
 * control that shifted out from under the pointer. Tracks drag button, modifiers, view, and `pan` vs
 * `orbit` classification and exports structured JSONL telemetry.
 */
export function createFixedPixelMouse(page: FixedPixelMousePage, options: FixedPixelMouseOptions = {}): FixedPixelMouse {
  let currentView: StudioViewKind = options.view ?? "other";
  const now = options.now ?? (() => Date.now());
  const startedAt = now();
  const log: FixedPixelMouseEvent[] = [];

  const record = (entry: Omit<FixedPixelMouseEvent, "seq" | "atMs" | "view">): void => {
    const event: FixedPixelMouseEvent = {
      seq: log.length + 1,
      atMs: Math.round((now() - startedAt) * 1000) / 1000,
      view: currentView,
      ...entry
    };
    log.push(event);
    options.onEvent?.(event);
  };

  return {
    setView(view) {
      currentView = view;
    },
    async move(intendedX, intendedY, label, opts) {
      const clean = assertPoint(intendedX, intendedY, label);
      record({ action: "move", label: clean, intendedX, intendedY, ...(opts?.steps !== undefined ? { steps: opts.steps } : {}) });
      await page.mouse.move(intendedX, intendedY, opts);
    },
    async click(intendedX, intendedY, label, opts) {
      const clean = assertPoint(intendedX, intendedY, label);
      const button = opts?.button ?? "left";
      const modifiers = opts?.modifiers?.length ? [...opts.modifiers] : undefined;
      record({ action: "click", label: clean, intendedX, intendedY, button, ...(modifiers ? { modifiers } : {}) });
      await withModifiers(page.keyboard, modifiers, () =>
        page.mouse.click(intendedX, intendedY, {
          button,
          ...(opts?.clickCount !== undefined ? { clickCount: opts.clickCount } : {}),
          ...(opts?.delay !== undefined ? { delay: opts.delay } : {})
        })
      );
    },
    async dblclick(intendedX, intendedY, label, opts) {
      const clean = assertPoint(intendedX, intendedY, label);
      const button = opts?.button ?? "left";
      const modifiers = opts?.modifiers?.length ? [...opts.modifiers] : undefined;
      record({ action: "dblclick", label: clean, intendedX, intendedY, button, ...(modifiers ? { modifiers } : {}) });
      await withModifiers(page.keyboard, modifiers, () =>
        page.mouse.dblclick(intendedX, intendedY, {
          button,
          ...(opts?.delay !== undefined ? { delay: opts.delay } : {})
        })
      );
    },
    async down(intendedX, intendedY, label, opts) {
      const clean = assertPoint(intendedX, intendedY, label);
      const button = opts?.button ?? "left";
      const modifiers = opts?.modifiers?.length ? [...opts.modifiers] : undefined;
      record({ action: "down", label: clean, intendedX, intendedY, button, ...(modifiers ? { modifiers } : {}) });
      await withModifiers(page.keyboard, modifiers, async () => {
        await page.mouse.move(intendedX, intendedY);
        await page.mouse.down({ button });
      });
    },
    async up(intendedX, intendedY, label, opts) {
      const clean = assertPoint(intendedX, intendedY, label);
      const button = opts?.button ?? "left";
      const modifiers = opts?.modifiers?.length ? [...opts.modifiers] : undefined;
      record({ action: "up", label: clean, intendedX, intendedY, button, ...(modifiers ? { modifiers } : {}) });
      await withModifiers(page.keyboard, modifiers, async () => {
        await page.mouse.move(intendedX, intendedY);
        await page.mouse.up({ button });
      });
    },
    async drag(fromX, fromY, toX, toY, label, opts) {
      const clean = assertPoint(fromX, fromY, label);
      assertPoint(toX, toY, `${clean} (destination)`);
      const button = opts?.button ?? "left";
      const modifiers = opts?.modifiers?.length ? [...opts.modifiers] : undefined;
      const steps = opts?.steps ?? 12;
      const mode = opts?.mode ?? classifyDragMode(currentView, button, modifiers);
      record({
        action: "drag",
        label: clean,
        intendedX: fromX,
        intendedY: fromY,
        toX,
        toY,
        steps,
        button,
        mode,
        ...(modifiers ? { modifiers } : {})
      });
      await withModifiers(page.keyboard, modifiers, async () => {
        await page.mouse.move(fromX, fromY);
        await page.mouse.down({ button });
        try {
          await page.mouse.move(toX, toY, { steps });
        } finally {
          await page.mouse.up({ button });
        }
      });
    },
    async wheel(intendedX, intendedY, deltaX, deltaY, label, opts) {
      const clean = assertPoint(intendedX, intendedY, label);
      if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) {
        throw new Error(`Fixed-pixel wheel action "${clean}" requires finite deltas.`);
      }
      const modifiers = opts?.modifiers?.length ? [...opts.modifiers] : undefined;
      record({ action: "wheel", label: clean, intendedX, intendedY, deltaX, deltaY, ...(modifiers ? { modifiers } : {}) });
      await withModifiers(page.keyboard, modifiers, async () => {
        await page.mouse.move(intendedX, intendedY);
        await page.mouse.wheel(deltaX, deltaY);
      });
    },
    events: () => log.slice(),
    toJsonl: () => (log.length === 0 ? "" : `${log.map(event => JSON.stringify(event)).join("\n")}\n`),
    writeJsonl(filePath) {
      const resolved = path.resolve(filePath);
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
      fs.writeFileSync(resolved, log.length === 0 ? "" : `${log.map(event => JSON.stringify(event)).join("\n")}\n`, "utf8");
    }
  };
}

/** One missing relative file target discovered by {@link verifyHtmlLinks}. */
export interface BrokenHtmlLink {
  /** Raw attribute value written in the HTML document. */
  readonly raw: string;
  /** Attribute name carrying the target (`"href"` or `"src"`). */
  readonly attribute: "href" | "src";
  /** Resolved filesystem path that did not exist. */
  readonly resolvedPath: string;
}

/** Result returned by {@link verifyHtmlLinks}. */
export interface HtmlLinkCheckResult {
  /** Resolved path of the HTML file checked. */
  readonly htmlPath: string;
  /** Number of local `href`/`src` links verified. */
  readonly checked: number;
  /** Number of empty, fragment-only, protocol-relative, or scheme-qualified links skipped. */
  readonly skipped: number;
  /** Every checked local link whose resolved file target was absent. */
  readonly missing: readonly BrokenHtmlLink[];
  /** `true` when `missing` is empty. */
  readonly ok: boolean;
}

const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/u;

function decodeHtmlAttr(raw: string): string {
  return raw
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .trim();
}

/**
 * Parses local `href` and `src` links in an HTML launcher (such as a studio `Start.html`) and checks
 * that every relative file target exists on disk. Strips HTML comments and `<script>`/`<style>` blocks
 * before scanning, ignores empty/fragment/external/scheme-qualified references, and strips query and
 * fragment suffixes before resolving paths.
 */
export function verifyHtmlLinks(htmlPath: string): HtmlLinkCheckResult {
  const resolvedHtml = path.resolve(htmlPath);
  const baseDir = path.dirname(resolvedHtml);
  const rawHtml = fs.readFileSync(resolvedHtml, "utf8");
  const stripped = rawHtml
    .replace(/<!--[\s\S]*?-->/gu, "")
    .replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/giu, "$1</script>")
    .replace(/(<style\b[^>]*>)[\s\S]*?<\/style>/giu, "$1</style>");

  const attrRe = /\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/giu;
  const missing: BrokenHtmlLink[] = [];
  let checked = 0;
  let skipped = 0;

  for (const match of stripped.matchAll(attrRe)) {
    const attribute = match[1].toLowerCase() as "href" | "src";
    const raw = match[2] ?? match[3] ?? match[4] ?? "";
    const decodedAttr = decodeHtmlAttr(raw);
    if (!decodedAttr || decodedAttr.startsWith("#") || decodedAttr.startsWith("//") || SCHEME_RE.test(decodedAttr)) {
      skipped++;
      continue;
    }
    const withoutQuery = decodedAttr.split(/[?#]/u, 1)[0];
    if (!withoutQuery) {
      skipped++;
      continue;
    }
    checked++;
    let targetPath: string;
    try {
      targetPath = decodeURIComponent(withoutQuery);
    } catch {
      targetPath = withoutQuery;
    }
    const resolvedPath = path.resolve(baseDir, targetPath);
    if (!fs.existsSync(resolvedPath)) {
      missing.push({ raw, attribute, resolvedPath });
    }
  }

  return { htmlPath: resolvedHtml, checked, skipped, missing, ok: missing.length === 0 };
}
