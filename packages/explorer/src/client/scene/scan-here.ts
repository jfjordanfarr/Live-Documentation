/**
 * Scans a folder for a new building, in the page: somebody picks one, sees what of it is left out before any file is read,
 * and starts. The engine reads it beside the page, as the scanning page does. What becomes of it then is for the page to say:
 * the scanning page joins it to all it holds, and a page that has nothing but the scene places it as one more building.
 */
import { createLeaveOutSession, leftOutRecord, OWN_OUTPUT, type LeaveOutEvaluation } from "@live-documentation/engine/tooling/leaveOutModel";
import type { ScanProgressEvent } from "@live-documentation/generator/generatorCore";

import { answerFrom, type ScanRequest, type WorkerNews } from "../scan-worker";
import { createDirectoryHandleAdapter, createFileListAdapter, createPageGrammars, SCANNER_IDENTITY, type FolderAdapter } from "../scanner-ui";
import { verifiedWorkerScript } from "../worker-block";
import { beside } from "./beside";
import { joined } from "./join";
import type { SceneData } from "./payload";
import type { ToPlace } from "./placer";
import type { Newcomers } from "./scene";

/** Where the engine is told the picked folder lies. */
const ROOT = "/ws";
/** The code that places a building beside the page, as text: the build puts it here. */
declare const PLACER: string;
/** Reads a folder and gives the scan's bytes. */
const readFolder = async (folder: FolderAdapter, request: ScanRequest, tell: (event: ScanProgressEvent) => void, signal: AbortSignal): Promise<Uint8Array> => beside<Uint8Array>(await verifiedWorkerScript(), request, (worker, { data }: MessageEvent<WorkerNews>, done, fail) => {
  if (data.kind === "ask") answerFrom(folder.host, data).then(answer => { if (!signal.aborted) worker.postMessage(answer); }, fail); else if (data.kind === "progress") tell(data.event); else if (data.kind === "done") done(data.bytes); else fail(new Error(data.message));
}, signal);
/** Places a scan as one building. */
const placed = (asked: ToPlace, signal: AbortSignal): Promise<SceneData> => beside<SceneData>(PLACER, asked, (_worker, { data }: MessageEvent<SceneData>, done) => done(data), signal);

type DirectoryHandle = Parameters<typeof createDirectoryHandleAdapter>[0];
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", kind = ""): HTMLElementTagNameMap[K] => { const element = document.createElement(tag); if (text) element.textContent = text; if (kind) element.className = kind; return element; };
/** A folder that was read: what it is called, its scan, and the list it was read by. */
export interface Arrival { label: string; bytes: Uint8Array; list: string; ignoreCase: boolean }
/** What becomes of a folder that was read, at this place of the ground; and, where the scene goes on by itself, the board with it. */
export type Finish = (arrival: Arrival, at: { x: number; z: number }, signal: AbortSignal) => Promise<SceneData | void>;
/** Places what was read as a building by itself, on a board that stands already. What the two have to do with one another is not found so. */
export const placedOn = (board: () => SceneData): Finish => async ({ label, bytes }, at, signal) => joined(board(), await placed({ bytes, name: label }, signal), at);
/** Newcomers for a board: each is scanned in this page. */
export const newcomersFor = (finish: Finish): Newcomers => ({
  ask(at, panel, tell, done, off) {
    const over = new AbortController(), { signal } = over, end = (): void => { over.abort(); off(); }, shut = make("button", "\u00d7", "to2d shut"), head = make("h2", "New building"), words = make("p", "", "path"), choose = make("button", "Choose a folder", "act"), input = make("input"); shut.setAttribute("aria-label", "Take it away"); shut.onclick = end; input.type = "file"; input.webkitdirectory = true; input.hidden = true; input.id = "newcomer-folder";
    const failed = (error: unknown): void => { if (signal.aborted) return; words.textContent = error instanceof Error ? error.message : String(error); panel.replaceChildren(shut, head, words, choose, input); tell({ words: "", files: 0, done: 0, part: 0 }); };
    const begin = (from: Promise<FolderAdapter>): void => { words.textContent = "Listing Files..."; choose.remove(); from.then(review).catch(failed); };
    // The files are listed first, and nothing in them is read before somebody has seen what is left out.
    const review = async (folder: FolderAdapter): Promise<void> => {
      head.textContent = folder.label; const session = createLeaveOutSession({ source: folder.source, ownOutput: [OWN_OUTPUT] }); await session.evaluate({ signal }); session.applyIgnoreFiles("use"); session.applyProposals();
      const list = make("textarea"), start = make("button", "", "act"), box = make("details"), title = make("summary"); list.spellcheck = false; list.setAttribute("aria-label", "What is left out"); list.value = session.getState().list; let result: LeaveOutEvaluation | undefined, timer = 0;
      const weigh = async (): Promise<void> => { session.setList(list.value); const next = await session.evaluate({ signal }); if (next.superseded || signal.aborted) return; result = next; const { kept, totals } = next, out = totals.leftOutFiles; words.textContent = `${kept.length.toLocaleString("en-US")} files`; title.textContent = `Left out: ${out.toLocaleString("en-US")}`; start.textContent = "Read them"; start.disabled = !kept.length; tell({ words: "", files: kept.length, done: 0, part: 0 }); };
      list.oninput = () => { clearTimeout(timer); timer = window.setTimeout(() => void weigh().catch(failed), 250); }; start.onclick = () => { if (result) void read(folder, result).catch(failed); }; box.append(title, list); panel.replaceChildren(shut, head, words, box, start); await weigh(); start.focus();
    };
    const read = async (folder: FolderAdapter, chosen: LeaveOutEvaluation): Promise<void> => {
      panel.replaceChildren(shut, head, words); const files = chosen.kept.length, bytes = await readFolder(folder, { kind: "scan", workspaceRoot: ROOT, list: chosen.list, ignoreCase: chosen.ignoreCase, ownOutput: [OWN_OUTPUT], scanner: SCANNER_IDENTITY, leftOut: leftOutRecord(chosen) }, event => { if (event.phase === "listing" || event.phase === "writing") return; const { phase, done: read1, total } = event, reading = phase === "reading"; words.textContent = `${reading ? "Connecting" : "Reading"} Files... ${read1.toLocaleString("en-US")} of ${total.toLocaleString("en-US")}`; tell({ words: "", files, done: reading ? files : read1, part: (reading ? 0.45 + 0.5 * read1 / Math.max(1, total) : 0.45 * read1 / Math.max(1, total)) }); }, signal);
      words.textContent = "Placing..."; tell({ words: "", files, done: files, part: 0.97 }); await new Promise(turn => setTimeout(turn, 60)); const next = await finish({ label: folder.label, bytes, list: chosen.list, ignoreCase: chosen.ignoreCase }, at, signal); if (!next || signal.aborted) return;
      tell({ words: "", files, done: files, part: 1 }); setTimeout(() => { if (!signal.aborted) done(next, next.systems.at(-1)!.name); }, 700);
    };
    const pick = (window as { showDirectoryPicker?: (options: { mode: "read" }) => Promise<DirectoryHandle> }).showDirectoryPicker?.bind(window);
    choose.onclick = () => { if (pick) pick({ mode: "read" }).then(handle => begin(Promise.resolve(createDirectoryHandleAdapter(handle, createPageGrammars()))), (error: unknown) => { if ((error as { name?: string }).name !== "AbortError") input.click(); }); else input.click(); };
    input.onchange = () => { if (input.files?.length) begin(createFileListAdapter(input.files, createPageGrammars(), listed => { words.textContent = `Listing Files... (${listed.toLocaleString("en-US")})`; })); };
    panel.replaceChildren(shut, head, words, choose, input); choose.focus();
    addEventListener("keydown", event => { if (event.key === "Escape") { event.stopPropagation(); end(); } }, { capture: true, signal });
  }
});
