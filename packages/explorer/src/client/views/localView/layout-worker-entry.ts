/**
 * Browser Web Worker entry for off-thread 2D Local Map Flow layout solving.
 *
 * Bundled once as a tiny minified IIFE string and inlined into the Explorer's
 * main script (`buildAssets.ts` and `scannerBuilder.ts`) so Hosted, Portable
 * Workbench, and Read-Only HTML all boot the exact same SHA-256-covered Blob Worker.
 */

import { serveLayoutWorker } from "./layout-worker";

serveLayoutWorker(self);
