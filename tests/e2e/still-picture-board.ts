/**
 * Concurrency-safe persistence for the still-picture scoreboard (`reports/still-picture/scoreboard.{json,md}`)
 * shared across the parallel 2D (`still-picture.spec.ts`, `dom` pass) and 3D (`still-picture-3d.spec.ts`, `webgl` pass)
 * deck specs.
 */
import type { Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

import { DECK_SCOPES, type DeckScope } from "./scopes";
import { chainTable, expandedTable, scoreboardTable, type Scoreboard } from "./still-picture";

export const STILL_PICTURE_REPORT_DIR = path.resolve(__dirname, "../../reports/still-picture");

const VIEW_ORDER = ["Local Map", "Rings", "Force Graph"];
const LOCK_STALE_MS = 30_000;
const LOCK_WAIT_MS = 15_000;
const SLEEP_CELL = new Int32Array(new SharedArrayBuffer(4));

export const nameOf = (id: string): string => id.split("/").pop() ?? id;

/** Runs `work` under an exclusive lock file so parallel Playwright workers never race on `scoreboard.json`. */
function withScoreboardLock<T>(work: () => T): T {
  fs.mkdirSync(STILL_PICTURE_REPORT_DIR, { recursive: true });
  const lockPath = path.join(STILL_PICTURE_REPORT_DIR, ".scoreboard.lock");
  const deadline = Date.now() + LOCK_WAIT_MS;
  let fd: number | null = null;
  while (fd === null) {
    try {
      fd = fs.openSync(lockPath, "wx");
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") throw error;
      try {
        const stat = fs.statSync(lockPath);
        if (Date.now() - stat.mtimeMs > LOCK_STALE_MS) {
          fs.rmSync(lockPath, { force: true });
          continue;
        }
      } catch {
        continue;
      }
      if (Date.now() >= deadline) {
        throw new Error(`Timed out waiting for still-picture scoreboard lock at ${lockPath}`, { cause: error });
      }
      Atomics.wait(SLEEP_CELL, 0, 0, 20);
    }
  }
  try {
    fs.writeFileSync(fd, `${process.pid}\n`, "utf8");
    return work();
  } finally {
    fs.closeSync(fd);
    fs.rmSync(lockPath, { force: true });
  }
}

/** Replaces a file atomically via a same-directory temp file so concurrent readers never observe partial output. */
function writeAtomic(target: string, text: string): void {
  const temp = `${target}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(temp, text, "utf8");
  fs.renameSync(temp, target);
}

/**
 * Merges one view's row into `reports/still-picture/scoreboard.json` (keyed by bundle, scope, view, and state) and
 * regenerates `scoreboard.md`. Safe under parallel workers across both the `dom` and `webgl` passes.
 */
export function recordBoard(board: Scoreboard): void {
  withScoreboardLock(() => {
    const jsonFile = path.join(STILL_PICTURE_REPORT_DIR, "scoreboard.json");
    const kept: Scoreboard[] = fs.existsSync(jsonFile) ? (JSON.parse(fs.readFileSync(jsonFile, "utf8")) as Scoreboard[]) : [];
    const same = (row: Scoreboard): boolean =>
      row.bundle === board.bundle
      && (row.scopeName ?? "five files") === board.scopeName
      && row.view === board.view
      && row.state === board.state;
    const boards = [...kept.filter(row => !same(row)), board];
    const order = (row: Scoreboard): number =>
      DECK_SCOPES.findIndex(run => run.bundle === row.bundle && run.scopeName === (row.scopeName ?? "five files")) * 100
      + VIEW_ORDER.indexOf(row.view) * 10
      + (row.state.startsWith("path") ? 1 : 0);
    boards.sort((a, b) => order(a) - order(b));
    writeAtomic(jsonFile, JSON.stringify(boards, null, 2));
    const sections = DECK_SCOPES.map(run => {
      const rows = boards.filter(row => row.bundle === run.bundle && (row.scopeName ?? "five files") === run.scopeName);
      if (rows.length === 0) return "";
      const notes = rows.flatMap(row => [
        `- ${row.view}, ${row.state}: measured ${row.measuredAt}`,
        ...row.notes.map(note => `- ${row.view}: ${note}`),
        ...(row.journey ? [`- ${row.view} journey, ${row.journey.question}: answer ${row.journey.answer.join(", ") || "(none)"}; ${row.journey.notes.join("; ")}`] : []),
        ...(row.chain ? [`- ${row.view} chain journey, ${row.chain.question}: ${row.chain.notes.join("; ")}`] : []),
        ...(row.tour && row.tour.notes.length > 0 ? [`- ${row.view} tour: ${row.tour.notes.join("; ")}`] : []),
        ...(row.text.collisions + row.text.cutOffs + (row.text.shortened ?? 0) > 0 ? [`- ${row.view} text:\n\n\`\`\`text\n${row.text.faults}\n\`\`\``] : [])
      ]);
      const chain = rows.some(row => row.chain) ? `\n\n${chainTable(rows)}` : "";
      return `## ${run.bundle}, ${run.scopeName}\n\n${scoreboardTable(rows)}\n\n${expandedTable(rows)}${chain}\n\n${notes.join("\n")}\n`;
    });
    const header = "# Still-picture scoreboard\n\nAt 1600 by 1000 CSS pixels; each row says when it was measured. The deck that defines each column is `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/Probes/still-picture-deck.md`.\n\n";
    writeAtomic(path.join(STILL_PICTURE_REPORT_DIR, "scoreboard.md"), header + sections.filter(Boolean).join("\n"));
  });
}

/** Saves a screenshot beside the scoreboard, named by bundle, scope, view, and moment. */
export const shot = async (page: Page, run: DeckScope, view: string, moment: string): Promise<void> => {
  fs.mkdirSync(STILL_PICTURE_REPORT_DIR, { recursive: true });
  const scope = run.scopeName === "chain" ? "-chain" : "";
  await page.screenshot({ path: path.join(STILL_PICTURE_REPORT_DIR, `${run.bundle}${scope}-${view.toLowerCase().replace(/ /gu, "-")}-${moment}.png`) });
};
