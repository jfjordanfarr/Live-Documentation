/**
 * Every sample program read with Windows' line ends says what it says with others. Git on Windows writes them into most
 * checkouts, and a grammar may know only the other kind: until 2026-12-31 a C file whose string or macro went on over a line
 * was lost whole that way.
 */
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { generateLiveDocs } from "@live-documentation/generator/generator";

const PROGRAMS = path.resolve(__dirname, "../programs"), config = normalizeLiveDocumentationConfig({ exclude: ["expected/**"] }), made: string[] = [];
afterAll(() => { for (const folder of made) fs.rmSync(folder, { recursive: true, force: true }); });
const filesOf = (folder: string): string[] => fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath, entry.name));

/** What a program says: every file with its symbols, the lines they stand on, what they are made of, and where it leads. */
async function said(program: string, ends: "\n" | "\r\n"): Promise<Record<string, unknown>> {
  const workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), "line-ends-")); made.push(workspaceRoot);
  fs.cpSync(path.join(PROGRAMS, program), workspaceRoot, { recursive: true });
  for (const file of filesOf(workspaceRoot)) { const bytes = fs.readFileSync(file); if (!bytes.includes(0)) fs.writeFileSync(file, Buffer.from(bytes.toString("latin1").replace(/\r\n/gu, "\n").replaceAll("\n", ends), "latin1")); }
  await generateLiveDocs({ workspaceRoot, config, logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  const { files } = await readLiveDocGraph({ workspaceRoot, config });
  return Object.fromEntries(Object.entries(files).map(([file, { symbols, edges, unreadLines, unreadWhole }]) => [file, { symbols: symbols.map((symbol) => ({ ...symbol, documentation: undefined })), edges, unreadLines, unreadWhole }]));
}

describe("a program with Windows' line ends", () => {
  const programs = fs.readdirSync(PROGRAMS, { withFileTypes: true }).filter((entry) => entry.isDirectory()).flatMap(({ name: language }) => fs.readdirSync(path.join(PROGRAMS, language), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => `${language}/${name}`));
  it.each(programs.filter((program) => /\/(?:rosetta|modular|basics?|estate|tidepool)$/u.test(program)))("%s is read as with any other", async (program) => {
    expect(await said(program, "\r\n")).toEqual(await said(program, "\n"));
  }, 30_000);
});
