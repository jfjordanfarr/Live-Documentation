/**
 * The scanning page's worker script: the engine, which runs a scan off the page's thread (`scan-worker.ts`).
 *
 * @remarks
 * Bundled apart from the page's own script since 2026-12-04 (`scannerBuilder.ts`) and carried in the page as a block
 * the browser neither compiles nor runs, until a scan begins and the page makes this worker from it, once its own
 * script has checked the block against the hash it was built with (`worker-block.ts`). Until then the page's one script
 * held the engine and TypeScript, 4 of its 5.7 MB, which the page's thread compiled and started before its first
 * screen and never ran: one task of 8.7 s on two cores slowed four times
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/the-page.md`).
 *
 * @module scan-worker-entry
 */

import { runLiveDocs } from "@live-documentation/generator/generatorCore";

import { serveScan } from "./scan-worker";

serveScan(self as unknown as Parameters<typeof serveScan>[0], runLiveDocs);
