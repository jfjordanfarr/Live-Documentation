/**
 * Deterministic structural helper for the Project Historian: slices verbatim
 * Owner turns from session records/transcripts (single files or whole archive
 * directories), classifies grep hits between the owner's own words and quoted
 * or pasted blocks, shows immediate reply / next-turn context on request,
 * inverts explicit Markdown backlinks via the engine's CommonMark link reader,
 * and reports exact UTF-8 byte and line budgets against workspace one-read caps.
 *
 * Strictly structural plumbing — zero semantic matching, zero parsed alias DSL,
 * and zero automated judgment (adopted 2026-12-15, Turns 7–9).
 *
 * Usage (from repository root):
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts owner <record.md|dir> [--index | --turn N | --grep <regex> [--own-only]] [--next]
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
const NEXT_PREVIEW_LINES = 8;
const NEXT_PREVIEW_CHARS = 600;

process.stdout.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EPIPE") process.exit(0);
  throw err;
});

/** Closed set of Antigravity November 2025 export tool-action stubs terminating `### User Input` bodies. */
const ANTIGRAVITY_ACTION_STUB_RE =
  /^\*(?:Checked command status|Edited relevant file|Grep searched codebase|Listed directory |Read URL content from |Read resource from |Searched filesystem|Searched web for |Semantic searched codebase|User (?:accepted|rejected) the command |Viewed ).*\*$/u;

/** Bare GitHub Copilot Copy-All tool-action lines skipped when looking for prose reply text. */
const COPILOT_TOOL_LINE_RE =
  /^(?:GitHub Copilot|Workspace|Copilot):\s*(?:Read \[\]|Using "|Ran terminal command:|Created \d+ todos|Checked |Searched |Summarized conversation history|Edited |Applied |Thinking|Worked for )/u;

/** Directories skipped when walking an archive directory for primary session transcripts. */
const SKIP_RECORD_DIRS = new Set([
  "node_modules",
  ".git",
  "tmp",
  "Summarized",
  "Probes",
  "Research",
  "Screenshots"
]);

type QuoteKind = "codex-annotation" | "antigravity-quote" | "blockquote" | "fenced-paste";
const QUOTE_KINDS: readonly QuoteKind[] = [
  "codex-annotation",
  "antigravity-quote",
  "blockquote",
  "fenced-paste"
];

interface ReplySlice {
  startLine: number;
  endLine: number;
  text: string;
}

interface OwnerTurn {
  turn: number | null;
  heading: string;
  anchor: string;
  startLine: number;
  endLine: number;
  text: string;
  reply: ReplySlice | null;
}

interface QuotedSegments {
  ownText: string;
  quoted: Record<QuoteKind, string>;
}

interface GrepClassification {
  inOwn: boolean;
  quotedKinds: QuoteKind[];
  tag: string;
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
 * Extract one or more explicit `text`/`markdown`/`md` verbatim wrapper fences
 * following an agent-authored context preamble under `### User` / `### Owner`
 * (used across ~95 turns in Oct–Dec 2026 records, e.g., `2026-10-05` Turn 8).
 */
function readPreambleWrappedFences(
  lines: string[],
  startIdx: number,
  maxIdx: number
): { text: string; startLine: number; endLine: number; nextIdx: number } | null {
  const stopRe = /^(?:###\s+|\*\*(?:Root(?:'s)?|Claude|Codex|Assistant|Work notes)\b|---$)/u;
  const wrapperFenceRe = /^ {0,3}(`{3,}|~{3,})(?:text|markdown|md)\s*$/iu;
  const blocks: Array<{ text: string; startLine: number; endLine: number; nextIdx: number }> = [];

  for (let m = startIdx; m < maxIdx; m += 1) {
    const line = lines[m];
    if (stopRe.test(line.trim())) break;
    if (wrapperFenceRe.test(line)) {
      const fenced = readFencedBlock(lines, m, maxIdx);
      if (fenced) {
        if (fenced.text) blocks.push(fenced);
        m = fenced.nextIdx - 1;
        continue;
      }
    }
    const anyFence = /^ {0,3}(`{3,}|~{3,})/u.exec(line);
    if (anyFence) {
      const skipped = readFencedBlock(lines, m, maxIdx);
      if (skipped) m = skipped.nextIdx - 1;
    }
  }

  if (blocks.length === 0) return null;
  return {
    text: blocks.map((b) => b.text).join("\n\n"),
    startLine: blocks[0].startLine,
    endLine: blocks[blocks.length - 1].endLine,
    nextIdx: blocks[blocks.length - 1].nextIdx
  };
}

/**
 * Unwrap a whole-turn Markdown blockquote container (`> ...` on every non-empty
 * line) used by some agent-maintained records (e.g., `2026-12-01` Turn 1 and
 * `2026-12-10` Turns 6–28) instead of a fenced block. Preserves nested `>> `
 * quotes as `> ` so they still classify as `[QUOTED:blockquote]`.
 */
function unwrapBlockquoteContainer(bodyLines: string[]): string[] {
  const nonEmpty = bodyLines.filter((l) => l.trim().length > 0);
  if (nonEmpty.length === 0) return bodyLines;
  if (!nonEmpty.every((l) => /^ {0,3}>/u.test(l))) return bodyLines;
  return bodyLines.map((l) => l.replace(/^ {0,3}> ?/u, ""));
}

/** Extract the immediate assistant reply in Format 1 (Copilot Copy-All) between two owner turns. */
function extractFormat1Reply(lines: string[], fromIdx: number, toIdx: number): ReplySlice | null {
  const replyStartRe = /^(?:GitHub Copilot|Workspace|Claude|Assistant|Copilot):\s*(.*)$/u;
  let fallback: ReplySlice | null = null;
  let proseStart = -1;
  let proseEnd = -1;
  const proseLines: string[] = [];

  for (let i = fromIdx; i < toIdx; i += 1) {
    const line = lines[i];
    const m = replyStartRe.exec(line);
    if (m) {
      if (proseStart !== -1 && COPILOT_TOOL_LINE_RE.test(line)) {
        break;
      }
      if (COPILOT_TOOL_LINE_RE.test(line)) {
        if (!fallback && m[1].trim().length > 0) {
          fallback = { startLine: i + 1, endLine: i + 1, text: m[1].trim() };
        }
        continue;
      }
      if (proseStart === -1) {
        proseStart = i + 1;
      }
      proseEnd = i + 1;
      if (m[1].length > 0) proseLines.push(m[1]);
      continue;
    }
    if (proseStart !== -1) {
      proseLines.push(line);
      if (line.trim().length > 0) proseEnd = i + 1;
    }
  }

  const prose = proseLines.join("\n").trim();
  if (prose) return { startLine: proseStart, endLine: proseEnd, text: prose };
  return fallback;
}

/** Extract the first delivered assistant/root reply inside a Format 3 `## Turn N` section. */
function extractFormat3Reply(lines: string[], fromIdx: number, toIdx: number): ReplySlice | null {
  const replyHeaderRe =
    /^(?:###\s+(?:Root(?:'s)?|Claude|Codex|Assistant|Reply)\b|\*\*(?:Root(?:'s)?|Claude|Codex|Assistant)\b|(?:Assistant|Claude|Codex):)/iu;
  const stopLineRe =
    /^(?:###\s+|\*\*(?:Root(?:'s)?|Claude|Codex|Assistant|Owner|User|Work notes)\b|(?:Owner|User|Assistant|Claude|Codex):|---$)/iu;

  let fence = "";
  for (let j = fromIdx; j < toIdx; j += 1) {
    const line = lines[j];
    const trimmed = line.trim();
    const mark = /^ {0,3}(`{3,}|~{3,})/u.exec(line);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && trimmed === mark[1]) fence = "";
      continue;
    }
    if (mark) {
      fence = mark[1];
      continue;
    }
    if (!replyHeaderRe.test(trimmed)) continue;

    const inlineMatch = /^(?:Assistant|Claude|Codex):\s*(.*)$/iu.exec(trimmed);
    if (inlineMatch && inlineMatch[1].length > 0) {
      const body = [inlineMatch[1]];
      let endLine = j + 1;
      let innerFence = "";
      for (let m = j + 1; m < toIdx; m += 1) {
        const innerMark = /^ {0,3}(`{3,}|~{3,})/u.exec(lines[m]);
        if (innerFence) {
          body.push(lines[m]);
          endLine = m + 1;
          if (innerMark && innerMark[1][0] === innerFence[0] && innerMark[1].length >= innerFence.length && lines[m].trim() === innerMark[1]) {
            innerFence = "";
          }
          continue;
        }
        if (stopLineRe.test(lines[m].trim())) break;
        if (innerMark) innerFence = innerMark[1];
        body.push(lines[m]);
        if (lines[m].trim().length > 0) endLine = m + 1;
      }
      const text = body.join("\n").trim();
      if (text) return { startLine: j + 1, endLine, text };
      continue;
    }

    let k = j + 1;
    while (k < toIdx && lines[k].trim() === "") k += 1;
    if (k >= toIdx) return null;

    const fenced = readFencedBlock(lines, k, toIdx);
    if (fenced) {
      if (fenced.text) {
        return { startLine: fenced.startLine, endLine: fenced.endLine, text: fenced.text };
      }
      j = fenced.nextIdx - 1;
      continue;
    }

    const body: string[] = [];
    const startLine = k + 1;
    let endLine = startLine;
    let innerFence = "";
    for (let m = k; m < toIdx; m += 1) {
      const innerMark = /^ {0,3}(`{3,}|~{3,})/u.exec(lines[m]);
      if (innerFence) {
        body.push(lines[m]);
        endLine = m + 1;
        if (innerMark && innerMark[1][0] === innerFence[0] && innerMark[1].length >= innerFence.length && lines[m].trim() === innerMark[1]) {
          innerFence = "";
        }
        continue;
      }
      if (stopLineRe.test(lines[m].trim())) break;
      if (innerMark) innerFence = innerMark[1];
      body.push(lines[m]);
      if (lines[m].trim().length > 0) endLine = m + 1;
    }
    const text = unwrapBlockquoteContainer(body).join("\n").trim();
    if (text) return { startLine, endLine, text };
  }
  return null;
}

/** Extract `### Planner Response` in Format 4 (Nov 2025 Antigravity transcripts) between two user turns. */
function extractFormat4Reply(lines: string[], fromIdx: number, toIdx: number): ReplySlice | null {
  let fence = "";
  for (let i = fromIdx; i < toIdx; i += 1) {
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
    if (!/^###\s+Planner Response\s*$/u.test(line)) continue;
    let k = i + 1;
    while (k < toIdx && lines[k].trim() === "") k += 1;
    if (k >= toIdx) return null;
    const body: string[] = [];
    const startLine = k + 1;
    let endLine = startLine;
    let innerFence = "";
    for (let m = k; m < toIdx; m += 1) {
      const innerMark = /^ {0,3}(`{3,}|~{3,})/u.exec(lines[m]);
      if (innerFence) {
        body.push(lines[m]);
        endLine = m + 1;
        if (innerMark && innerMark[1][0] === innerFence[0] && innerMark[1].length >= innerFence.length && lines[m].trim() === innerMark[1]) {
          innerFence = "";
        }
        continue;
      }
      if (/^###\s+(?:User Input|Planner Response)\s*$/u.test(lines[m])) break;
      if (ANTIGRAVITY_ACTION_STUB_RE.test(lines[m].trim())) break;
      if (innerMark) innerFence = innerMark[1];
      body.push(lines[m]);
      if (lines[m].trim().length > 0) endLine = m + 1;
    }
    const text = body.join("\n").trim();
    if (text) return { startLine, endLine, text };
  }
  return null;
}

/**
 * Parse verbatim Owner turns across all four historical archive formats:
 *   1. Legacy Copilot Copy-All (`jfjordanfarr:` / `User:` prefixes)
 *   2. September 2026 Claude Code transcripts (`## Owner · ...`)
 *   3. Agent-maintained `*.record.md` / `*.export.md` (`## Turn N` with `**Owner**`, `### Owner`, `### User`, `**User**`, or `Received ...` + fence)
 *   4. November 2025 Antigravity transcripts (`### User Input` / `### Planner Response`)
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
  let antigravityUserInputCount = 0;
  interface HeadingPos {
    level: number;
    heading: string;
    anchor: string;
    lineNo: number;
    turn: number | null;
    isOwnerHeading: boolean;
    isAntigravityUserInput: boolean;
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
      const isAntigravityUserInput = level === 3 && /^User Input$/u.test(heading);
      if (isOwnerHeading) claudeOwnerHeadingCount += 1;
      if (isAntigravityUserInput) antigravityUserInputCount += 1;
      headings.push({
        level,
        heading,
        anchor,
        lineNo: i + 1,
        turn: tm ? Number(tm[1]) : null,
        isOwnerHeading,
        isAntigravityUserInput
      });
    }
  }

  const turnHeadings = headings.filter((h) => h.turn !== null);

  // Format 1: Legacy GitHub Copilot copy-all transcripts (`jfjordanfarr:` or `User:`).
  // Speaker prefixes at column 0 are injected by VS Code Copy-All and override any unclosed fence in pasted logs.
  if (
    (!isRecordFile && antigravityUserInputCount === 0 && copilotPrefixCount > 0) ||
    (turnHeadings.length === 0 && claudeOwnerHeadingCount === 0 && antigravityUserInputCount === 0 && copilotPrefixCount > 0)
  ) {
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
          text,
          reply: null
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
    for (let idx = 0; idx < turns.length; idx += 1) {
      const fromIdx = turns[idx].endLine;
      const toIdx = idx + 1 < turns.length ? turns[idx + 1].startLine - 1 : lines.length;
      turns[idx].reply = extractFormat1Reply(lines, fromIdx, toIdx);
    }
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

      let reply: ReplySlice | null = null;
      if (idx + 1 < h2s.length && !h2s[idx + 1].isOwnerHeading) {
        const repHeading = h2s[idx + 1];
        const repLimit = idx + 2 < h2s.length ? h2s[idx + 2].lineNo - 1 : lines.length;
        let repStart = repHeading.lineNo;
        while (repStart < repLimit && lines[repStart].trim() === "") repStart += 1;
        let repEnd = repLimit;
        while (repEnd > repStart && lines[repEnd - 1].trim() === "") repEnd -= 1;
        const repText = lines.slice(repStart, repEnd).join("\n").trim();
        if (repText) {
          reply = { startLine: repStart + 1, endLine: repEnd, text: repText };
        }
      }

      seq += 1;
      turns.push({
        turn: seq,
        heading: cur.heading,
        anchor: cur.anchor,
        startLine: startIdx + 1,
        endLine: endIdx,
        text,
        reply
      });
    }
    return turns;
  }

  // Format 4: November 2025 Antigravity transcripts (`### User Input` / `### Planner Response`).
  if (turnHeadings.length === 0 && claudeOwnerHeadingCount === 0 && antigravityUserInputCount > 0) {
    const userInputs = headings.filter((h) => h.isAntigravityUserInput);
    let seq = 0;
    for (let idx = 0; idx < userInputs.length; idx += 1) {
      const cur = userInputs[idx];
      const nextSectionIdx = idx + 1 < userInputs.length ? userInputs[idx + 1].lineNo - 1 : lines.length;
      let startIdx = cur.lineNo;
      while (startIdx < nextSectionIdx && lines[startIdx].trim() === "") startIdx += 1;
      const body: string[] = [];
      let endLine = startIdx + 1;
      let innerFence = "";
      let bodyEndIdx = startIdx;
      for (let m = startIdx; m < nextSectionIdx; m += 1) {
        const line = lines[m];
        const mark = /^ {0,3}(`{3,}|~{3,})/u.exec(line);
        if (innerFence) {
          body.push(line);
          endLine = m + 1;
          bodyEndIdx = m + 1;
          if (mark && mark[1][0] === innerFence[0] && mark[1].length >= innerFence.length && line.trim() === mark[1]) {
            innerFence = "";
          }
          continue;
        }
        if (/^###\s+(?:User Input|Planner Response)\s*$/u.test(line)) break;
        if (ANTIGRAVITY_ACTION_STUB_RE.test(line.trim())) break;
        if (mark) innerFence = mark[1];
        body.push(line);
        bodyEndIdx = m + 1;
        if (line.trim().length > 0) endLine = m + 1;
      }
      const text = body.join("\n").trim();
      if (!text) continue;
      const reply = extractFormat4Reply(lines, bodyEndIdx, nextSectionIdx);
      seq += 1;
      turns.push({
        turn: seq,
        heading: `User Input ${seq}`,
        anchor: cur.anchor,
        startLine: startIdx + 1,
        endLine,
        text,
        reply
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
        if (mark && mark[1][0] === secFence[0] && mark[1].length >= secFence.length && trimmed === secFence) secFence = "";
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
    let replyFromIdx = secStart;
    let text = "";

    if (ownerLineIdx !== -1) {
      let k = ownerLineIdx + 1;
      while (k < nextLine && lines[k].trim() === "") k += 1;
      if (inlineFirstLine !== null && inlineFirstLine.length > 0) {
        const body = [inlineFirstLine];
        startLine = ownerLineIdx + 1;
        endLine = startLine;
        replyFromIdx = ownerLineIdx + 1;
        let innerFence = "";
        for (let m = ownerLineIdx + 1; m < nextLine; m += 1) {
          const innerMark = /^ {0,3}(`{3,}|~{3,})/u.exec(lines[m]);
          if (innerFence) {
            body.push(lines[m]);
            endLine = m + 1;
            replyFromIdx = m + 1;
            if (innerMark && innerMark[1][0] === innerFence[0] && innerMark[1].length >= innerFence.length && lines[m].trim() === innerMark[1]) {
              innerFence = "";
            }
            continue;
          }
          if (/^(?:###\s+|\*\*(?:Root(?:'s)?|Claude|Codex|Assistant|Work notes)\b|(?:Assistant|Claude|Codex):|---$)/u.test(lines[m].trim())) {
            replyFromIdx = m;
            break;
          }
          if (innerMark) innerFence = innerMark[1];
          body.push(lines[m]);
          if (lines[m].trim().length > 0) endLine = m + 1;
          replyFromIdx = m + 1;
        }
        text = body.join("\n").trim();
      } else if (k < nextLine) {
        const fenced = readFencedBlock(lines, k, nextLine) ?? readPreambleWrappedFences(lines, k, nextLine);
        if (fenced) {
          ({ text, startLine, endLine } = fenced);
          replyFromIdx = fenced.nextIdx;
        } else {
          const body: string[] = [];
          startLine = k + 1;
          endLine = startLine;
          replyFromIdx = k;
          let innerFence = "";
          for (let m = k; m < nextLine; m += 1) {
            const innerMark = /^ {0,3}(`{3,}|~{3,})/u.exec(lines[m]);
            if (innerFence) {
              body.push(lines[m]);
              endLine = m + 1;
              replyFromIdx = m + 1;
              if (innerMark && innerMark[1][0] === innerFence[0] && innerMark[1].length >= innerFence.length && lines[m].trim() === innerMark[1]) {
                innerFence = "";
              }
              continue;
            }
            if (/^(?:###\s+|\*\*(?:Root(?:'s)?|Claude|Codex|Assistant|Work notes)\b|---$)/u.test(lines[m].trim())) {
              replyFromIdx = m;
              break;
            }
            if (innerMark) innerFence = innerMark[1];
            body.push(lines[m]);
            if (lines[m].trim().length > 0) endLine = m + 1;
            replyFromIdx = m + 1;
          }
          text = unwrapBlockquoteContainer(body).join("\n").trim();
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
          replyFromIdx = fenced.nextIdx;
        }
      }
    }

    if (!text) continue;
    const reply = extractFormat3Reply(lines, replyFromIdx, nextLine);
    turns.push({
      turn: cur.turn,
      heading: cur.heading,
      anchor: cur.anchor,
      startLine,
      endLine,
      text,
      reply
    });
  }

  return turns;
}

/**
 * Partition an owner turn deterministically into the owner's own text and
 * four quoted/pasted categories: `fenced-paste`, `codex-annotation`,
 * `antigravity-quote`, and Markdown `blockquote`.
 */
function splitQuotedSegments(text: string): QuotedSegments {
  // Step 1: Extract inner fenced code/markdown pastes (outer record wrapper fence is already removed).
  const lines = text.split(/\r?\n/u);
  const nonFencedLines: string[] = [];
  const fencedParts: string[] = [];
  let fence = "";
  let currentFenceBuf: string[] = [];

  for (const line of lines) {
    const mark = /^ {0,3}(`{3,}|~{3,})/u.exec(line);
    if (fence) {
      currentFenceBuf.push(line);
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && line.trim() === mark[1]) {
        fencedParts.push(currentFenceBuf.join("\n"));
        currentFenceBuf = [];
        fence = "";
      }
      continue;
    }
    if (mark) {
      fence = mark[1];
      currentFenceBuf = [line];
      continue;
    }
    nonFencedLines.push(line);
  }
  if (currentFenceBuf.length > 0) {
    fencedParts.push(currentFenceBuf.join("\n"));
  }

  // Step 2: Extract Codex `<response-annotations>...</response-annotations>` blocks and harness framing.
  const codexParts: string[] = [];
  const extraOwnComments: string[] = [];
  const codexRe =
    /(?:^|\n)(?:# Response annotations:[\r\n]+[\s\S]*?)?<response-annotations>([\s\S]*?)<\/response-annotations>(?:\s*## My request:\s*)?/gu;
  const afterCodex = nonFencedLines.join("\n").replace(codexRe, (fullMatch, innerJson: string) => {
    codexParts.push(fullMatch.trim());
    try {
      const parsed: unknown = JSON.parse(innerJson.trim());
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item === "object" && "comment" in item) {
            const comment = (item as { comment?: unknown }).comment;
            if (typeof comment === "string" && comment.trim().length > 0) {
              extraOwnComments.push(comment.trim());
            }
          }
        }
      }
    } catch {
      // Malformed or partial JSON still remains classified under codex-annotation.
    }
    return "\n";
  });

  // Step 3: Extract Antigravity `@[Quote...]` inline spans (supports multiline quotes and nested brackets).
  const antigravityParts: string[] = [];
  let afterAg = "";
  let cursor = 0;
  while (cursor < afterCodex.length) {
    const idx = afterCodex.indexOf("@[Quote", cursor);
    if (idx === -1) {
      afterAg += afterCodex.slice(cursor);
      break;
    }
    const nextChar = afterCodex[idx + 7];
    if (nextChar !== ":" && nextChar !== "]") {
      afterAg += afterCodex.slice(cursor, idx + 7);
      cursor = idx + 7;
      continue;
    }
    afterAg += afterCodex.slice(cursor, idx);
    let depth = 0;
    let end = -1;
    for (let j = idx + 1; j < afterCodex.length; j += 1) {
      if (afterCodex[j] === "[") depth += 1;
      else if (afterCodex[j] === "]") {
        depth -= 1;
        if (depth === 0) {
          end = j;
          break;
        }
      }
    }
    if (end === -1) {
      antigravityParts.push(afterCodex.slice(idx));
      break;
    }
    antigravityParts.push(afterCodex.slice(idx, end + 1));
    afterAg += "\n";
    cursor = end + 1;
  }

  // Step 4: Partition remaining lines into Markdown `> ` blockquotes vs. the owner's own lines.
  const ownLines: string[] = [];
  const blockquoteLines: string[] = [];
  for (const line of afterAg.split(/\r?\n/u)) {
    if (/^ {0,3}>/u.test(line)) {
      blockquoteLines.push(line);
    } else {
      ownLines.push(line);
    }
  }
  if (extraOwnComments.length > 0) {
    ownLines.push(...extraOwnComments);
  }

  return {
    ownText: ownLines.join("\n").trim(),
    quoted: {
      "codex-annotation": codexParts.join("\n").trim(),
      "antigravity-quote": antigravityParts.join("\n").trim(),
      blockquote: blockquoteLines.join("\n").trim(),
      "fenced-paste": fencedParts.join("\n").trim()
    }
  };
}

/** Classify a `--grep` match as `[OWN]`, `[QUOTED:<kinds>]`, or `[OWN+QUOTED:<kinds>]`. */
function classifyGrepMatch(text: string, regex: RegExp): GrepClassification | null {
  if (!regex.test(text)) return null;
  const segments = splitQuotedSegments(text);
  const inOwn = segments.ownText.length > 0 && regex.test(segments.ownText);
  const quotedKinds = QUOTE_KINDS.filter((kind) => segments.quoted[kind].length > 0 && regex.test(segments.quoted[kind]));

  if (inOwn && quotedKinds.length === 0) {
    return { inOwn: true, quotedKinds: [], tag: "[OWN]" };
  }
  if (!inOwn && quotedKinds.length > 0) {
    return { inOwn: false, quotedKinds, tag: `[QUOTED:${quotedKinds.join("+")}]` };
  }
  if (inOwn && quotedKinds.length > 0) {
    return { inOwn: true, quotedKinds, tag: `[OWN+QUOTED:${quotedKinds.join("+")}]` };
  }
  // Matched only across a boundary between own text and a quoted segment.
  const presentKinds = QUOTE_KINDS.filter((kind) => segments.quoted[kind].length > 0);
  const boundaryTag = presentKinds.length > 0 ? `[OWN+QUOTED:${presentKinds.join("+")}]` : "[OWN]";
  return { inOwn: true, quotedKinds: presentKinds, tag: boundaryTag };
}

/** Walk a directory recursively returning primary session records, skipping derived/probe/duplicate files. */
function walkPrimarySessionRecords(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    const entries = fs.readdirSync(cur, { withFileTypes: true });
    const hasCanonicalRecord = entries.some((e) => e.isFile() && /\.record\.md$/iu.test(e.name));
    for (const entry of entries) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_RECORD_DIRS.has(entry.name) || entry.name.endsWith(".images")) continue;
        stack.push(full);
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        const name = entry.name;
        if (/^(?:README|old-paths|commits(?:-\d+)?)\.md$/iu.test(name)) continue;
        if (/\.SUMMARIZED\.md$/iu.test(name)) continue;
        if (/\.snapshot-[^/]+\.md$/iu.test(name)) continue;
        if (hasCanonicalRecord && /\.export\.md$/iu.test(name)) continue;
        results.push(full);
      }
    }
  }
  return results.sort();
}

/** Collapse whitespace into a single-line preview bounded to `maxChars`, centering on a regex hit when provided. */
function oneLinePreview(text: string, maxChars: number, focusRegex?: RegExp | null): string {
  const flat = text.replace(/\s+/gu, " ").trim();
  if (flat.length <= maxChars) return flat;
  if (focusRegex) {
    const m = focusRegex.exec(flat);
    if (m && m.index > Math.floor(maxChars * 0.45)) {
      const start = Math.max(0, m.index - Math.floor(maxChars * 0.35));
      const slice = flat.slice(start, start + maxChars);
      return `${start > 0 ? "…" : ""}${slice}${start + maxChars < flat.length ? "…" : ""}`;
    }
  }
  return `${flat.slice(0, maxChars)}…`;
}

/** Bound a multi-line `--next` context block cleanly by lines and characters. */
function boundContextBlock(text: string): { lines: string[]; truncated: boolean } {
  const rawLines = text.trim().split(/\r?\n/u);
  const out: string[] = [];
  let chars = 0;
  let truncated = false;
  for (let i = 0; i < rawLines.length; i += 1) {
    if (out.length >= NEXT_PREVIEW_LINES) {
      truncated = true;
      break;
    }
    const line = rawLines[i];
    if (chars + line.length > NEXT_PREVIEW_CHARS) {
      const remain = Math.max(0, NEXT_PREVIEW_CHARS - chars);
      if (remain > 0) out.push(`${line.slice(0, remain)}…`);
      truncated = true;
      break;
    }
    out.push(line);
    chars += line.length + 1;
  }
  return { lines: out, truncated };
}

function parseOwnerArgs(args: string[]): {
  targetArg: string;
  indexOnly: boolean;
  ownOnly: boolean;
  showNext: boolean;
  wantTurn: number | null;
  grepRegex: RegExp | null;
} {
  let targetArg = "";
  let indexOnly = false;
  let ownOnly = false;
  let showNext = false;
  let wantTurn: number | null = null;
  let grepRegex: RegExp | null = null;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--index") {
      indexOnly = true;
    } else if (arg === "--own-only") {
      ownOnly = true;
    } else if (arg === "--next") {
      showNext = true;
    } else if (arg === "--turn") {
      const val = args[i + 1];
      if (!val || !/^\d+$/u.test(val)) {
        console.error("Usage: --turn requires a non-negative integer.");
        process.exit(2);
      }
      wantTurn = Number(val);
      i += 1;
    } else if (arg === "--grep") {
      const pattern = args[i + 1];
      if (!pattern) {
        console.error("Usage: --grep requires a regular expression pattern.");
        process.exit(2);
      }
      try {
        grepRegex = new RegExp(pattern, "iu");
      } catch (err) {
        console.error(`Invalid --grep regex: ${err instanceof Error ? err.message : String(err)}`);
        process.exit(2);
      }
      i += 1;
    } else if (arg.startsWith("--")) {
      console.error(`Unknown option for owner: ${arg}`);
      console.error("Usage: historian-tools.mts owner <record.md|dir> [--index | --turn N | --grep <regex> [--own-only]] [--next]");
      process.exit(2);
    } else if (!targetArg) {
      targetArg = arg;
    } else {
      console.error(`Unexpected extra positional argument: ${arg}`);
      process.exit(2);
    }
  }

  if (!targetArg) {
    console.error("Usage: historian-tools.mts owner <record.md|dir> [--index | --turn N | --grep <regex> [--own-only]] [--next]");
    process.exit(2);
  }
  if (ownOnly && !grepRegex) {
    console.error("Usage: --own-only requires --grep <regex>.");
    process.exit(2);
  }
  return { targetArg, indexOnly, ownOnly, showNext, wantTurn, grepRegex };
}

function runOwner(args: string[]): void {
  const { targetArg, indexOnly, ownOnly, showNext, wantTurn, grepRegex } = parseOwnerArgs(args);
  const resolved = path.resolve(REPO_ROOT, targetArg);
  if (!fs.existsSync(resolved)) {
    console.error(`Path not found: ${targetArg}`);
    process.exit(1);
  }

  const stat = fs.statSync(resolved);
  const targetRel = path.relative(REPO_ROOT, resolved).replace(/\\/gu, "/") || ".";
  const files = stat.isDirectory() ? walkPrimarySessionRecords(resolved) : [resolved];
  if (files.length === 0) {
    console.error(`ERROR: No primary session records found under ${targetRel}.`);
    process.exit(1);
  }

  interface MatchItem {
    rel: string;
    turn: OwnerTurn;
    nextTurn: OwnerTurn | null;
    classification: GrepClassification | null;
  }

  const unrecognized: string[] = [];
  const matches: MatchItem[] = [];
  let totalTurns = 0;
  let ownHits = 0;
  let bothHits = 0;
  let quotedOnlyHits = 0;
  let skippedQuotedOnly = 0;

  for (const file of files) {
    const fileRel = path.relative(REPO_ROOT, file).replace(/\\/gu, "/");
    const fileTurns = extractOwnerTurns(file);
    if (fileTurns.length === 0 && fs.statSync(file).size > 0) {
      unrecognized.push(fileRel);
      continue;
    }
    totalTurns += fileTurns.length;

    for (let idx = 0; idx < fileTurns.length; idx += 1) {
      const turn = fileTurns[idx];
      if (wantTurn !== null && turn.turn !== wantTurn) continue;

      let classification: GrepClassification | null = null;
      if (grepRegex) {
        classification = classifyGrepMatch(turn.text, grepRegex);
        if (!classification) continue;
        if (classification.inOwn && classification.quotedKinds.length === 0) {
          ownHits += 1;
        } else if (classification.inOwn) {
          bothHits += 1;
        } else {
          quotedOnlyHits += 1;
          if (ownOnly) {
            skippedQuotedOnly += 1;
            continue;
          }
        }
      }

      matches.push({
        rel: fileRel,
        turn,
        nextTurn: idx + 1 < fileTurns.length ? fileTurns[idx + 1] : null,
        classification
      });
    }
  }

  if (unrecognized.length > 0) {
    for (const rel of unrecognized) {
      console.error(`ERROR: Parsed 0 owner turns from non-empty record ${rel} — unrecognized speaker format (refusing silent 0/0).`);
    }
    process.exit(1);
  }

  const scopeSuffix = stat.isDirectory() ? ` across ${files.length} files` : "";
  let grepSummary = "";
  if (grepRegex) {
    grepSummary = ownOnly
      ? `; ${skippedQuotedOnly} [QUOTED]-only skipped by --own-only`
      : `; matches: ${ownHits} [OWN], ${bothHits} [OWN+QUOTED], ${quotedOnlyHits} [QUOTED]`;
  }
  console.log(`# Owner turns in ${targetRel} (${matches.length} shown / ${totalTurns} total${scopeSuffix}${grepSummary})`);
  console.log(`# Deterministic slice only — inspect surrounding turns and replies before citing as current truth.\n`);

  for (const item of matches) {
    const { rel, turn, nextTurn, classification } = item;
    const loc = `${rel}#${turn.anchor} (L${turn.startLine}-L${turn.endLine})`;
    const tagPart = classification ? ` ${classification.tag}` : "";

    if (indexOnly) {
      const focusText =
        grepRegex && classification?.inOwn ? splitQuotedSegments(turn.text).ownText || turn.text : turn.text;
      const preview = oneLinePreview(focusText, 120, grepRegex);
      console.log(`- Turn ${turn.turn ?? "?"}${tagPart} | ${loc} | ${preview}`);
      if (showNext) {
        if (turn.reply) {
          console.log(
            `  ↳ Reply (L${turn.reply.startLine}-L${turn.reply.endLine}): ${oneLinePreview(turn.reply.text, 140)}`
          );
        }
        if (nextTurn) {
          console.log(
            `  ↳ Next owner (Turn ${nextTurn.turn ?? "?"}, L${nextTurn.startLine}-L${nextTurn.endLine}): ${oneLinePreview(nextTurn.text, 140)}`
          );
        }
        if (!turn.reply && !nextTurn) {
          console.log(`  ↳ (no immediate reply or following owner turn in this file)`);
        }
      }
    } else {
      console.log(`## ${turn.heading}${tagPart} — ${loc}`);
      console.log(turn.text);
      console.log("");
      if (showNext) {
        if (turn.reply) {
          const bounded = boundContextBlock(turn.reply.text);
          console.log(`[Next · Reply] ${rel} (L${turn.reply.startLine}-L${turn.reply.endLine})`);
          for (const line of bounded.lines) console.log(`  ${line}`);
          if (bounded.truncated) {
            console.log(`  … (truncated; read ${rel}:L${turn.reply.startLine}-L${turn.reply.endLine})`);
          }
          console.log("");
        }
        if (nextTurn) {
          const bounded = boundContextBlock(nextTurn.text);
          console.log(
            `[Next · Owner ${nextTurn.heading}] ${rel}#${nextTurn.anchor} (L${nextTurn.startLine}-L${nextTurn.endLine})`
          );
          for (const line of bounded.lines) console.log(`  ${line}`);
          if (bounded.truncated) {
            console.log(`  … (truncated; read ${rel}:L${nextTurn.startLine}-L${nextTurn.endLine})`);
          }
          console.log("");
        }
        if (!turn.reply && !nextTurn) {
          console.log(`[Next] (no immediate reply or following owner turn in this file)\n`);
        }
      }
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
