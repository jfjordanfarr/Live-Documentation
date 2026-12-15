/**
 * Deterministic structural helper for the Project Historian: slices verbatim
 * Owner turns from session records/transcripts, inverts explicit Markdown
 * backlinks via the engine's CommonMark link reader, and reports exact UTF-8
 * byte and line budgets against workspace one-read caps.
 *
 * Strictly structural plumbing — zero semantic matching, zero parsed alias DSL,
 * and zero automated judgment (adopted 2026-12-15, Turns 7–9).
 *
 * Usage (from repository root):
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts owner <record.md> [--index | --turn N | --grep <regex>]
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts backlinks <target-path[#anchor]> [--include-records]
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts budget
 */

import fs from "node:fs";
import path from "node:path";
import { createSlugger, slugText } from "../../packages/engine/src/tooling/githubSlugger.ts";
import { readMarkdownLinks } from "../../packages/engine/src/tooling/markdownLinks.ts";

const REPO_ROOT = process.cwd();
const AGENTS_CAP_BYTES = 24_000;
const ONE_READ_BYTES = 36_000;
const ONE_READ_LINES = 750;

interface OwnerTurn {
  turn: number | null;
  heading: string;
  anchor: string;
  startLine: number;
  endLine: number;
  text: string;
}

/** Parse verbatim Owner turns from an agent-maintained `*.record.md` or legacy Copilot transcript. */
function extractOwnerTurns(filePath: string): OwnerTurn[] {
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split(/\r?\n/u);
  const slugger = createSlugger();
  const turns: OwnerTurn[] = [];

  // Detect legacy GitHub Copilot copy-all transcript format (`jfjordanfarr:` / `GitHub Copilot:`).
  const hasRecordHeadings = lines.some((line) => /^## Turn \d+/u.test(line));
  if (!hasRecordHeadings) {
    let seq = 0;
    let active: { startLine: number; buf: string[] } | null = null;
    const flush = (endLine: number): void => {
      if (!active) return;
      const text = active.buf.join("\n").trim();
      if (text) {
        seq += 1;
        turns.push({
          turn: seq,
          heading: `Owner message ${seq}`,
          anchor: `L${active.startLine}`,
          startLine: active.startLine,
          endLine,
          text
        });
      }
      active = null;
    };
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const lineNo = i + 1;
      const ownerPrefix = /^jfjordanfarr:\s*(.*)$/u.exec(line);
      if (ownerPrefix) {
        flush(lineNo - 1);
        active = { startLine: lineNo, buf: [ownerPrefix[1]] };
        continue;
      }
      if (/^(?:GitHub Copilot|Workspace|Claude|Assistant):/u.test(line)) {
        flush(lineNo - 1);
        continue;
      }
      if (active) active.buf.push(line);
    }
    flush(lines.length);
    return turns;
  }

  // Standard `*.record.md`: track fences globally so `## Turn` inside verbatim fenced blocks never splits turns.
  let fence = "";
  interface HeadingPos {
    turn: number;
    heading: string;
    anchor: string;
    lineNo: number;
  }
  const headings: HeadingPos[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const mark = /^ {0,3}(`{3,}|~{3,})/u.exec(line);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && line.trim() === mark[1]) fence = "";
      continue;
    }
    if (mark) {
      fence = mark[1];
      continue;
    }
    const h = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/u.exec(line);
    if (h) {
      const anchor = slugger.slug(slugText(h[2]));
      const tm = /^Turn\s+(\d+)\b/u.exec(h[2]);
      if (h[1] === "##" && tm) {
        headings.push({ turn: Number(tm[1]), heading: h[2], anchor, lineNo: i + 1 });
      }
    }
  }

  for (let hIdx = 0; hIdx < headings.length; hIdx += 1) {
    const cur = headings[hIdx];
    const nextLine = hIdx + 1 < headings.length ? headings[hIdx + 1].lineNo - 1 : lines.length;
    const slice = lines.slice(cur.lineNo, nextLine); // 0-based lines after `## Turn ...`

    // Find the first Owner speaker header within this turn (`### Owner`, `**Owner`, etc.).
    let ownerIdx = -1;
    for (let j = 0; j < slice.length; j += 1) {
      if (/^(?:###\s+Owner\b|\*\*Owner\b)/u.test(slice[j].trim())) {
        ownerIdx = j;
        break;
      }
    }
    if (ownerIdx === -1) continue;

    // Collect either the fenced block immediately following the Owner header or contiguous prose until the next section/speaker header.
    let k = ownerIdx + 1;
    while (k < slice.length && slice[k].trim() === "") k += 1;
    if (k >= slice.length) continue;

    const startMark = /^ {0,3}(`{3,}|~{3,})/u.exec(slice[k]);
    let startLine = cur.lineNo + k + 1;
    let endLine = startLine;
    let text = "";

    if (startMark) {
      const opener = startMark[1];
      const body: string[] = [];
      startLine = cur.lineNo + k + 2;
      let closed = false;
      for (let m = k + 1; m < slice.length; m += 1) {
        const closeMark = /^ {0,3}(`{3,}|~{3,})$/u.exec(slice[m].trim());
        if (closeMark && closeMark[1][0] === opener[0] && closeMark[1].length >= opener.length) {
          endLine = cur.lineNo + m;
          closed = true;
          break;
        }
        body.push(slice[m]);
      }
      if (!closed) endLine = nextLine;
      text = body.join("\n").trim();
    } else {
      const body: string[] = [];
      startLine = cur.lineNo + k + 1;
      for (let m = k; m < slice.length; m += 1) {
        if (/^(?:###\s+|\*\*(?:Root|Codex|Assistant|Work notes)\b|---$)/u.test(slice[m].trim())) {
          endLine = cur.lineNo + m;
          break;
        }
        body.push(slice[m]);
        endLine = cur.lineNo + m + 1;
      }
      text = body.join("\n").trim();
    }

    turns.push({
      turn: cur.turn,
      heading: cur.heading,
      anchor: cur.anchor,
      startLine,
      endLine,
      text
    });
  }

  return turns;
}

function runOwner(args: string[]): void {
  const fileArg = args.find((a) => !a.startsWith("--"));
  if (!fileArg) {
    console.error("Usage: historian-tools.mts owner <record.md> [--index | --turn N | --grep <regex>]");
    process.exit(2);
  }
  const resolved = path.resolve(REPO_ROOT, fileArg);
  if (!fs.existsSync(resolved)) {
    console.error(`File not found: ${fileArg}`);
    process.exit(1);
  }
  const rel = path.relative(REPO_ROOT, resolved).replace(/\\/gu, "/");
  const indexOnly = args.includes("--index");
  const turnFlagIdx = args.indexOf("--turn");
  const wantTurn = turnFlagIdx >= 0 ? Number(args[turnFlagIdx + 1]) : null;
  const grepFlagIdx = args.indexOf("--grep");
  const grepRegex = grepFlagIdx >= 0 ? new RegExp(args[grepFlagIdx + 1], "iu") : null;

  const allTurns = extractOwnerTurns(resolved);
  const filtered = allTurns.filter((t) => {
    if (wantTurn !== null && t.turn !== wantTurn) return false;
    if (grepRegex && !grepRegex.test(t.text)) return false;
    return true;
  });

  console.log(`# Owner turns in ${rel} (${filtered.length} shown / ${allTurns.length} total)`);
  console.log(`# Deterministic slice only — inspect surrounding turns and replies before citing as current truth.\n`);

  for (const t of filtered) {
    const loc = `${rel}#${t.anchor} (L${t.startLine}-L${t.endLine})`;
    if (indexOnly) {
      const preview = t.text.replace(/\s+/gu, " ").slice(0, 120);
      console.log(`- Turn ${t.turn ?? "?"} | ${loc} | ${preview}${t.text.length > 120 ? "…" : ""}`);
    } else {
      console.log(`## ${t.heading} — ${loc}`);
      console.log(t.text);
      console.log("");
    }
  }
}

/** Walk a directory recursively returning absolute `.md` file paths. */
function walkMarkdown(dir: string, predicate: (absPath: string) => boolean): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "tmp") continue;
        stack.push(full);
      } else if (entry.isFile() && entry.name.endsWith(".md") && predicate(full)) {
        results.push(full);
      }
    }
  }
  return results.sort();
}

/** Map a byte/char offset to 1-based line number using precomputed newline offsets. */
function lineOfOffset(lineStarts: number[], offset: number): number {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineStarts[mid] <= offset) lo = mid + 1;
    else hi = mid - 1;
  }
  return Math.max(1, lo);
}

function computeLineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}

function runBacklinks(args: string[]): void {
  const targetArg = args.find((a) => !a.startsWith("--"));
  if (!targetArg) {
    console.error("Usage: historian-tools.mts backlinks <target-path[#anchor]> [--include-records]");
    process.exit(2);
  }
  const includeRecords = args.includes("--include-records");
  const [rawTargetPath, rawAnchor] = targetArg.split("#");
  const targetAbs = path.resolve(REPO_ROOT, rawTargetPath);
  const targetRel = path.relative(REPO_ROOT, targetAbs).replace(/\\/gu, "/");
  const wantAnchor = rawAnchor ? decodeURIComponent(rawAnchor).toLowerCase() : null;

  const isRawRecord = (absPath: string): boolean => {
    const rel = path.relative(REPO_ROOT, absPath).replace(/\\/gu, "/");
    if (!rel.startsWith("AI-Agent-Workspace/AgentSessionHistory/")) return false;
    if (rel.includes("/Summarized/") || rel.includes("/Probes/") || rel.includes("/Research/") || rel.includes("/Screenshots/")) return false;
    if (rel.endsWith("/README.md") || rel === "AI-Agent-Workspace/AgentSessionHistory/README.md" || rel === "AI-Agent-Workspace/AgentSessionHistory/old-paths.md") return false;
    return true;
  };

  const candidates = [
    ...["AGENTS.md", "GEMINI.md", "README.md"].map((f) => path.join(REPO_ROOT, f)).filter((f) => fs.existsSync(f)),
    ...walkMarkdown(path.join(REPO_ROOT, "docs"), () => true),
    ...walkMarkdown(path.join(REPO_ROOT, "AI-Agent-Workspace/Memory"), () => true),
    ...walkMarkdown(path.join(REPO_ROOT, "AI-Agent-Workspace/AgentSessionHistory"), (p) => includeRecords || !isRawRecord(p))
  ];

  interface Hit {
    sourceRel: string;
    line: number;
    anchor: string;
    label: string;
    destination: string;
  }
  const hits: Hit[] = [];

  for (const file of candidates) {
    const content = fs.readFileSync(file, "utf8");
    const reading = readMarkdownLinks(content);
    let lineStarts: number[] | null = null;

    for (const link of reading.links) {
      if (link.kind === "autolink") continue;
      const dest = link.destination.trim();
      if (!dest || /^[a-z][a-z0-9+.-]*:/iu.test(dest)) continue;
      const [linkFile, linkAnchor] = dest.split("#");
      let resolved: string;
      try {
        resolved = linkFile ? path.resolve(path.dirname(file), decodeURIComponent(linkFile)) : file;
      } catch {
        continue;
      }
      if (resolved !== targetAbs) continue;
      const normAnchor = linkAnchor ? decodeURIComponent(linkAnchor).toLowerCase() : "";
      if (wantAnchor && normAnchor !== wantAnchor && !normAnchor.startsWith(`${wantAnchor}-`)) continue;

      lineStarts ??= computeLineStarts(content);
      const line = lineOfOffset(lineStarts, link.start);
      const label = content.slice(link.textStart, link.textEnd).replace(/\s+/gu, " ").trim();
      hits.push({
        sourceRel: path.relative(REPO_ROOT, file).replace(/\\/gu, "/"),
        line,
        anchor: linkAnchor ?? "",
        label,
        destination: dest
      });
    }
  }

  console.log(`# Backlinks to ${targetRel}${wantAnchor ? `#${wantAnchor}` : ""}`);
  console.log(`# Scanned ${candidates.length} Markdown files (${includeRecords ? "including" : "excluding"} raw transcripts/records); ${hits.length} explicit link(s) found.\n`);
  for (const hit of hits) {
    const anchorTag = hit.anchor ? `#${hit.anchor}` : "";
    console.log(`- ${hit.sourceRel}:L${hit.line} — [${hit.label}] → ${targetRel}${anchorTag}`);
  }
}

interface BudgetRow {
  rel: string;
  bytes: number;
  lines: number;
  capBytes: number;
  capLines: number | null;
}

function measureFile(absPath: string, capBytes: number, capLines: number | null): BudgetRow {
  const buf = fs.readFileSync(absPath);
  const text = buf.toString("utf8");
  const lines = text.length === 0 ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
  return {
    rel: path.relative(REPO_ROOT, absPath).replace(/\\/gu, "/"),
    bytes: buf.byteLength,
    lines,
    capBytes,
    capLines
  };
}

function overCap(row: BudgetRow): boolean {
  return row.bytes > row.capBytes || (row.capLines !== null && row.lines > row.capLines);
}

function formatSection(title: string, rows: BudgetRow[], showAll: boolean): void {
  const totalBytes = rows.reduce((sum, r) => sum + r.bytes, 0);
  const totalLines = rows.reduce((sum, r) => sum + r.lines, 0);
  const breached = rows.filter(overCap);
  console.log(`## ${title} (${rows.length} files · ${totalBytes.toLocaleString("en-US")} B · ${totalLines.toLocaleString("en-US")} L · ${breached.length} over target)`);
  const toShow = showAll ? rows : breached;
  if (toShow.length === 0) {
    console.log("  All files within target.\n");
    return;
  }
  for (const r of toShow) {
    const status = overCap(r) ? "OVER" : "OK  ";
    const linePart = r.capLines !== null ? `${String(r.lines).padStart(4)}/${r.capLines} L` : `${String(r.lines).padStart(4)} L`;
    console.log(`  [${status}] ${String(r.bytes).padStart(7)}/${r.capBytes} B | ${linePart} | ${r.rel}`);
  }
  console.log("");
}

function runBudget(): void {
  const agents = [path.join(REPO_ROOT, "AGENTS.md")].filter((f) => fs.existsSync(f)).map((f) => measureFile(f, AGENTS_CAP_BYTES, null));
  const memory = walkMarkdown(path.join(REPO_ROOT, "AI-Agent-Workspace/Memory"), () => true).map((f) => measureFile(f, ONE_READ_BYTES, ONE_READ_LINES));
  const allSummaries = walkMarkdown(path.join(REPO_ROOT, "AI-Agent-Workspace/AgentSessionHistory"), (p) => p.endsWith(".SUMMARIZED.md"));
  const monthly = allSummaries.filter((p) => /\/\d{4}-\d{2}\.SUMMARIZED\.md$/u.test(p)).map((f) => measureFile(f, ONE_READ_BYTES, ONE_READ_LINES));
  const daily = allSummaries.filter((p) => !/\/\d{4}-\d{2}\.SUMMARIZED\.md$/u.test(p)).map((f) => measureFile(f, ONE_READ_BYTES, ONE_READ_LINES));
  const docs = walkMarkdown(path.join(REPO_ROOT, "docs"), () => true).map((f) => measureFile(f, ONE_READ_BYTES, ONE_READ_LINES));

  console.log("# Historian One-Read & Rule Cap Budget\n");
  formatSection("Workspace Rules (24,000 B hard cap)", agents, true);
  formatSection("Memory (36,000 B / 750 L soft target)", memory, true);
  formatSection("Monthly Summaries (36,000 B / 750 L soft target)", monthly, true);
  formatSection("Daily Summaries (36,000 B / 750 L soft target — showing over-cap only)", daily, false);
  formatSection("Project Docs (36,000 B / 750 L soft target — showing over-cap only)", docs, false);
}

const [command, ...rest] = process.argv.slice(2);
if (command === "owner") {
  runOwner(rest);
} else if (command === "backlinks") {
  runBacklinks(rest);
} else if (command === "budget") {
  runBudget();
} else {
  console.error("Usage: historian-tools.mts <owner|backlinks|budget> [options]");
  process.exit(2);
}
