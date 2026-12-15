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

/** Read a fenced block starting at `startIdx`, returning its text and 1-based line bounds. */
function readFencedBlock(
  lines: string[],
  startIdx: number,
  maxIdx: number
): { text: string; startLine: number; endLine: number; nextIdx: number } | null {
  const startMark = /^ {0,3}(`{3,}|~{3,})/u.exec(lines[startIdx]);
  if (!startMark) return null;
  const opener = startMark[1];
  const body: string[] = [];
  const startLine = startIdx + 2;
  for (let m = startIdx + 1; m < maxIdx; m += 1) {
    const trimmed = lines[m].trim();
    const closeMark = /^(`{3,}|~{3,})$/u.exec(trimmed);
    if (closeMark && closeMark[1][0] === opener[0] && closeMark[1].length >= opener.length) {
      return { text: body.join("\n").trim(), startLine, endLine: m, nextIdx: m + 1 };
    }
    body.push(lines[m]);
  }
  return { text: body.join("\n").trim(), startLine, endLine: maxIdx, nextIdx: maxIdx };
}

/**
 * Parse verbatim Owner turns across all five historical archive formats:
 *   1. Legacy Copilot Copy-All (`jfjordanfarr:` / `User:` prefixes)
 *   2. September 2026 Claude Code transcripts (`## Owner · ...`)
 *   3. Agent-maintained `*.record.md` / `*.export.md` (`## Turn N` with `**Owner**`, `### Owner`, `### User`, `**User**`, or `Received ...` + fence)
 */
function extractOwnerTurns(filePath: string): OwnerTurn[] {
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split(/\r?\n/u);
  const slugger = createSlugger();
  const turns: OwnerTurn[] = [];
  const isRecordFile = /\.(?:record|export)\.md$/iu.test(filePath);

  // Pass 1: Scan top-level structure outside code fences.
  let fence = "";
  let copilotPrefixCount = 0;
  let claudeOwnerHeadingCount = 0;
  interface HeadingPos {
    level: number;
    heading: string;
    anchor: string;
    lineNo: number;
    turn: number | null;
    isOwnerHeading: boolean;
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
    if (/^(?:jfjordanfarr|User):/u.test(line)) copilotPrefixCount += 1;
    const h = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/u.exec(line);
    if (h) {
      const level = h[1].length;
      const heading = h[2];
      const anchor = slugger.slug(slugText(heading));
      const tm = level === 2 ? /^Turn\s+(\d+)\b/u.exec(heading) : null;
      const isOwnerHeading = level === 2 && /^Owner\b/u.test(heading);
      if (isOwnerHeading) claudeOwnerHeadingCount += 1;
      headings.push({ level, heading, anchor, lineNo: i + 1, turn: tm ? Number(tm[1]) : null, isOwnerHeading });
    }
  }

  const turnHeadings = headings.filter((h) => h.turn !== null);

  // Format 1: Legacy GitHub Copilot copy-all transcripts (`jfjordanfarr:` or `User:`).
  // Speaker prefixes at column 0 are injected by VS Code Copy-All and override any unclosed fence in pasted logs.
  if ((!isRecordFile && copilotPrefixCount > 0) || (turnHeadings.length === 0 && claudeOwnerHeadingCount === 0 && copilotPrefixCount > 0)) {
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
      const ownerPrefix = /^(?:jfjordanfarr|User):\s*(.*)$/u.exec(line);
      if (ownerPrefix) {
        flush(lineNo - 1);
        active = { startLine: lineNo, buf: [ownerPrefix[1]] };
        continue;
      }
      if (/^(?:GitHub Copilot|Workspace|Claude|Assistant|Copilot):/u.test(line)) {
        flush(lineNo - 1);
        continue;
      }
      if (active) active.buf.push(line);
    }
    flush(lines.length);
    return turns;
  }

  // Format 2: September 2026 Claude Code transcripts (`## Owner · ...`).
  if (turnHeadings.length === 0 && claudeOwnerHeadingCount > 0) {
    const h2s = headings.filter((h) => h.level === 2);
    let seq = 0;
    for (let idx = 0; idx < h2s.length; idx += 1) {
      const cur = h2s[idx];
      if (!cur.isOwnerHeading) continue;
      const nextLine = idx + 1 < h2s.length ? h2s[idx + 1].lineNo - 1 : lines.length;
      let startIdx = cur.lineNo;
      while (startIdx < nextLine && lines[startIdx].trim() === "") startIdx += 1;
      let endIdx = nextLine;
      while (endIdx > startIdx && lines[endIdx - 1].trim() === "") endIdx -= 1;
      const text = lines.slice(startIdx, endIdx).join("\n").trim();
      if (!text) continue;
      seq += 1;
      turns.push({
        turn: seq,
        heading: cur.heading,
        anchor: cur.anchor,
        startLine: startIdx + 1,
        endLine: endIdx,
        text
      });
    }
    return turns;
  }

  // Format 3: Agent-maintained `*.record.md` and `*.export.md` (`## Turn N`).
  for (let hIdx = 0; hIdx < turnHeadings.length; hIdx += 1) {
    const cur = turnHeadings[hIdx];
    const nextLine = hIdx + 1 < turnHeadings.length ? turnHeadings[hIdx + 1].lineNo - 1 : lines.length;
    const secStart = cur.lineNo; // 0-based index of line immediately after `## Turn N`

    // Look for explicit speaker marker (`### Owner`, `### User`, `**Owner`, `**User`, `User:`) outside fences before any reply/work-note heading.
    let ownerLineIdx = -1;
    let inlineFirstLine: string | null = null;
    let secFence = "";
    for (let j = secStart; j < nextLine; j += 1) {
      const trimmed = lines[j].trim();
      const mark = /^ {0,3}(`{3,}|~{3,})/u.exec(lines[j]);
      if (secFence) {
        if (mark && mark[1][0] === secFence[0] && mark[1].length >= secFence.length && trimmed === mark[1]) secFence = "";
        continue;
      }
      if (/^(?:###\s+(?:Owner|User)\b|\*\*(?:Owner|User)\b)/u.test(trimmed)) {
        ownerLineIdx = j;
        break;
      }
      const bareUser = /^User:\s*(.*)$/u.exec(trimmed);
      if (bareUser) {
        ownerLineIdx = j;
        inlineFirstLine = bareUser[1];
        break;
      }
      if (/^(?:###\s+(?:Work notes|Root|Claude|Codex|Assistant|Reply|Turn)\b|\*\*(?:Root|Claude|Codex|Assistant)\b)/u.test(trimmed)) {
        break;
      }
      if (mark) secFence = mark[1];
    }

    let startLine = secStart + 1;
    let endLine = startLine;
    let text = "";

    if (ownerLineIdx !== -1) {
      let k = ownerLineIdx + 1;
      while (k < nextLine && lines[k].trim() === "") k += 1;
      if (inlineFirstLine !== null && inlineFirstLine.length > 0) {
        const body = [inlineFirstLine];
        startLine = ownerLineIdx + 1;
        endLine = startLine;
        for (let m = ownerLineIdx + 1; m < nextLine; m += 1) {
          if (/^(?:###\s+|\*\*(?:Root|Claude|Codex|Assistant|Work notes)\b|(?:Assistant|Claude|Codex):|---$)/u.test(lines[m].trim())) {
            endLine = m;
            break;
          }
          body.push(lines[m]);
          endLine = m + 1;
        }
        text = body.join("\n").trim();
      } else if (k < nextLine) {
        const fenced = readFencedBlock(lines, k, nextLine);
        if (fenced) {
          ({ text, startLine, endLine } = fenced);
        } else {
          const body: string[] = [];
          startLine = k + 1;
          for (let m = k; m < nextLine; m += 1) {
            if (/^(?:###\s+|\*\*(?:Root|Claude|Codex|Assistant|Work notes)\b|---$)/u.test(lines[m].trim())) {
              endLine = m;
              break;
            }
            body.push(lines[m]);
            endLine = m + 1;
          }
          text = body.join("\n").trim();
        }
      }
    } else {
      // Fallback for Claude Code `Received ...` + fenced block format (e.g., 2026-11-27 to 2026-12-04).
      let k = secStart;
      while (k < nextLine && lines[k].trim() === "") k += 1;
      if (k < nextLine && /^Received\b/u.test(lines[k].trim())) {
        k += 1;
        while (k < nextLine && lines[k].trim() === "") k += 1;
      }
      if (k < nextLine) {
        const fenced = readFencedBlock(lines, k, nextLine);
        if (fenced) {
          ({ text, startLine, endLine } = fenced);
        }
      }
    }

    if (!text) continue;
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
  if (allTurns.length === 0 && fs.statSync(resolved).size > 0) {
    console.error(`ERROR: Parsed 0 owner turns from non-empty record ${rel} — unrecognized speaker format (refusing silent 0/0).`);
    process.exit(1);
  }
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
