/**
 * Scans a folder for a new building, in the page: somebody picks one, sees what of it is left out before any file is read,
 * and starts. The engine reads it beside the page, as the scanning page does, and the page then joins it to all it holds.
 */
import { createLeaveOutSession, leftOutRecord, OWN_OUTPUT, type LeaveOutEvaluation } from "@live-documentation/engine/tooling/leaveOutModel";
import type { ScanProgressEvent } from "@live-documentation/generator/generatorCore";

import { CLOSE_ICON, iconButton } from "../panels/icon-button";
import { answerFrom, type ScanRequest, type WorkerNews } from "../scan-worker";
import { createDirectoryHandleAdapter, createFileListAdapter, createPageGrammars, SCANNER_IDENTITY, type FolderAdapter } from "../scanner-ui";
import { verifiedWorkerScript } from "../worker-block";
import { beside } from "./beside";
import type { Newcomers } from "./scene";

/** Where the engine is told the picked folder lies. */
const ROOT = "/ws";
/** Reads a folder and gives the scan's bytes. */
const readFolder = async (folder: FolderAdapter, request: ScanRequest, tell: (event: ScanProgressEvent) => void, signal: AbortSignal): Promise<Uint8Array> => beside<Uint8Array>(await verifiedWorkerScript(), request, (worker, { data }: MessageEvent<WorkerNews>, done, fail) => {
  if (data.kind === "ask") answerFrom(folder.host, data).then(answer => { if (!signal.aborted) worker.postMessage(answer); }, fail); else if (data.kind === "progress") tell(data.event); else if (data.kind === "done") done(data.bytes); else fail(new Error(data.message));
}, signal);
type DirectoryHandle = Parameters<typeof createDirectoryHandleAdapter>[0];
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", kind = ""): HTMLElementTagNameMap[K] => { const element = document.createElement(tag); if (text) element.textContent = text; if (kind) element.className = kind; return element; };
/** A folder that was read: what it is called, its scan, and the list it was read by. */
export interface Arrival { label: string; bytes: Uint8Array; list: string; ignoreCase: boolean }
/** What becomes of a folder that was read, at this place of the ground. */
export type Finish = (arrival: Arrival, at: { x: number; z: number }) => Promise<void>;
/** Newcomers for a board: each is scanned in this page. */
export const newcomersFor = (finish: Finish): Newcomers => ({
  ask(at, panel, tell, off) {
    const over = new AbortController(), { signal } = over, end = (): void => { over.abort(); off(); }, shut = iconButton("Take it away", CLOSE_ICON), head = make("h2", "New building"), words = make("p", "", "scene-how"), choose = make("button", "Choose a folder", "scene-act"), input = make("input"); shut.onclick = end;
    // The panel keeps its head, with the way out, and asks one thing after another under it.
    const lay = (...rest: HTMLElement[]): void => { const top = make("div", "", "panel-head"), actions = make("div", "", "panel-actions"), body = make("div", "", "panel-body scene-ask"); actions.append(shut); top.append(head, actions); body.append(words, ...rest); panel.setAttribute("aria-label", "New building"); panel.replaceChildren(top, body); }; input.type = "file"; input.webkitdirectory = true; input.hidden = true; input.id = "newcomer-folder";
    const failed = (error: unknown): void => { if (signal.aborted) return; words.textContent = error instanceof Error ? error.message : String(error); lay(choose, input); tell({ words: "", files: 0, done: 0, part: 0 }); };
    const begin = (from: Promise<FolderAdapter>): void => { words.textContent = "Listing Files..."; choose.remove(); from.then(review).catch(failed); };
    // The files are listed first, and nothing in them is read before somebody has seen what is left out.
    const review = async (folder: FolderAdapter): Promise<void> => {
      head.textContent = folder.label; const session = createLeaveOutSession({ source: folder.source, ownOutput: [OWN_OUTPUT] }); await session.evaluate({ signal }); session.applyIgnoreFiles("use"); session.applyProposals();
      const list = make("textarea"), start = make("button", "", "scene-act"), box = make("details"), title = make("summary"); list.spellcheck = false; list.setAttribute("aria-label", "What is left out"); list.value = session.getState().list; let result: LeaveOutEvaluation | undefined, timer = 0;
      const weigh = async (): Promise<void> => { session.setList(list.value); const next = await session.evaluate({ signal }); if (next.superseded || signal.aborted) return; result = next; const { kept, totals } = next, out = totals.leftOutFiles; words.textContent = `${kept.length.toLocaleString("en-US")} files`; title.textContent = `Left out: ${out.toLocaleString("en-US")}`; start.textContent = "Read them"; start.disabled = !kept.length; tell({ words: "", files: kept.length, done: 0, part: 0 }); };
      list.oninput = () => { clearTimeout(timer); timer = window.setTimeout(() => void weigh().catch(failed), 250); }; start.onclick = () => { if (result) void read(folder, result).catch(failed); }; box.append(title, list); lay(box, start); await weigh(); start.focus();
    };
    const read = async (folder: FolderAdapter, chosen: LeaveOutEvaluation): Promise<void> => {
      lay(); const files = chosen.kept.length, bytes = await readFolder(folder, { kind: "scan", workspaceRoot: ROOT, list: chosen.list, ignoreCase: chosen.ignoreCase, ownOutput: [OWN_OUTPUT], scanner: SCANNER_IDENTITY, leftOut: leftOutRecord(chosen) }, event => { if (event.phase === "listing" || event.phase === "writing") return; const { phase, done: read1, total } = event, reading = phase === "reading"; words.textContent = `${reading ? "Connecting" : "Reading"} Files... ${read1.toLocaleString("en-US")} of ${total.toLocaleString("en-US")}`; tell({ words: "", files, done: reading ? files : read1, part: (reading ? 0.45 + 0.5 * read1 / Math.max(1, total) : 0.45 * read1 / Math.max(1, total)) }); }, signal);
      words.textContent = "Placing..."; tell({ words: "", files, done: files, part: 0.97 }); await new Promise(turn => setTimeout(turn, 60)); await finish({ label: folder.label, bytes, list: chosen.list, ignoreCase: chosen.ignoreCase }, at);
    };
    const pick = (window as { showDirectoryPicker?: (options: { mode: "read" }) => Promise<DirectoryHandle> }).showDirectoryPicker?.bind(window);
    choose.onclick = () => { if (pick) pick({ mode: "read" }).then(handle => begin(Promise.resolve(createDirectoryHandleAdapter(handle, createPageGrammars()))), (error: unknown) => { if ((error as { name?: string }).name !== "AbortError") input.click(); }); else input.click(); };
    input.onchange = () => { if (input.files?.length) begin(createFileListAdapter(input.files, createPageGrammars(), listed => { words.textContent = `Listing Files... (${listed.toLocaleString("en-US")})`; })); };
    lay(choose, input); choose.focus();
    addEventListener("keydown", event => { if (event.key === "Escape") { event.stopPropagation(); end(); } }, { capture: true, signal });
  }
});
