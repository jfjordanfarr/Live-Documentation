/**
 * Cuts the owner's own messages out of every form of session record this archive holds, for the two programs that
 * read them: historian-tools.mts and owner-prompts.mts. One cutter, so that both see the same messages.
 *
 * It decides nothing about what a message means. It says where each one starts and ends, which words in it are the
 * owner's and which are quoted or pasted, and what the agent answered.
 */
import fs from "node:fs";
import path from "node:path";
import { createSlugger, slugText } from "../../packages/engine/src/tooling/githubSlugger.ts";

/** Closed set of Antigravity November 2025 export tool-action stubs terminating `### User Input` bodies. */
const ANTIGRAVITY_ACTION_STUB_RE =
  /^\*(?:Checked command status|Edited relevant file|Grep searched codebase|Listed directory |Read URL content from |Read resource from |Searched filesystem|Searched web for |Semantic searched codebase|User (?:accepted|rejected) the command |Viewed ).*\*$/u;

/** Bare GitHub Copilot Copy-All tool-action lines skipped when looking for prose reply text. */
const COPILOT_TOOL_LINE_RE =
  /^(?:GitHub Copilot|Workspace|Copilot):\s*(?:Read \[\]|Using "|Ran terminal command:|Created \d+ todos|Checked |Searched |Summarized conversation history|Edited |Applied |Thinking|Worked for )/u;

/** What claude-code-transcript.mjs notes on its own account: a compaction, a commit, work done. Never the owner's words. */
const TRANSCRIPT_NOTE_RE = /^_(?:\d{4}-\d\d-\d\d \d\d:\d\d UTC: |Work, \d\d:\d\d ).*$/u;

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

export type QuoteKind = "codex-annotation" | "antigravity-quote" | "blockquote" | "fenced-paste";

export const QUOTE_KINDS: readonly QuoteKind[] = [
  "codex-annotation",
  "antigravity-quote",
  "blockquote",
  "fenced-paste"
];

export interface ReplySlice {
  startLine: number;
  endLine: number;
  text: string;
}

export interface OwnerTurn {
  turn: number | null;
  heading: string;
  anchor: string;
  startLine: number;
  endLine: number;
  text: string;
  reply: ReplySlice | null;
}

export interface QuotedSegments {
  ownText: string;
  quoted: Record<QuoteKind, string>;
}

/** How claude-code-transcript.mjs heads a reply that closed a turn, apart from what Claude said on the way. */
export const isClosingReply = (heading: string): boolean => / · closing reply$/u.test(heading);

/**
 * The transcript a program wrote for the session whose notes a record holds: `<day>.<n>.md` beside
 * `<day>.<n>.record.md`. Since 2026-12-22 a Claude Code session's conversation stands only there.
 */
export function transcriptOf(recordPath: string): string | null {
  const beside = recordPath.replace(/\.record\.md$/iu, ".md");
  return beside !== recordPath && fs.existsSync(beside) ? beside : null;
}

/** Read a fenced block starting at `startIdx`, returning its text and 1-based line bounds. */
export function readFencedBlock(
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

/** A heading or bold label under which a record keeps a message of the owner's, whatever else the label says. */
const OWNER_LABEL_RE = /^(?:#{3,4}\s+(?:Owner|User)\b(?!['’])|\*\*(?:Owner|User)\b(?!['’])|Follow-up \d+ \(|#{3,4}\s.*\bowner message$)/u;

/** What a record says before a message of the owner's that has no label of its own. */
const OWNER_LEAD_IN_RE = /^(?:Quoting (?:root['’]s line )?["“]|A (?:second|third|fourth|fifth) message of the turn\b|The (?:second|third|fourth), the owner's:)/u;

/**
 * The owner's messages of a turn after its first: sent while the root worked, or kept as "message 2", "mid-turn" or
 * "continued". Until 2026-12-24 only the first was read, and about eighty messages were missing from every search.
 */
function laterOwnerMessages(lines: string[], fromIdx: number, toIdx: number): Array<{ text: string; startLine: number; endLine: number }> {
  const found: Array<{ text: string; startLine: number; endLine: number }> = [];
  let inOwner = false;
  let quoting = "";
  for (let i = fromIdx; i < toIdx; i += 1) {
    const trimmed = lines[i].trim();
    const fenced = readFencedBlock(lines, i, toIdx);
    if (fenced) {
      if (inOwner && fenced.text) {
        found.push({ text: quoting ? `> ${quoting}\n\n${fenced.text}` : fenced.text, startLine: fenced.startLine, endLine: fenced.endLine });
      }
      quoting = "";
      i = fenced.nextIdx - 1;
      continue;
    }
    if (OWNER_LABEL_RE.test(trimmed)) inOwner = true;
    else if (OWNER_LEAD_IN_RE.test(trimmed)) {
      inOwner = true;
      quoting = /^Quoting (?:root['’]s line )?["“](.*)["”]:?$/u.exec(trimmed)?.[1] ?? "";
    } else if (/^(?:#{1,6}\s|\*\*|---$|- )/u.test(trimmed)) inOwner = false;
  }
  return found;
}

/**
 * Parse verbatim Owner turns across all four historical archive formats:
 *   1. Legacy Copilot Copy-All (`jfjordanfarr:` / `User:` prefixes)
 *   2. Claude Code transcripts written by claude-code-transcript.mjs (`## Owner · ...`)
 *   3. Agent-maintained `*.record.md` / `*.export.md` (`## Turn N` with `**Owner**`, `### Owner`, `### User`, `**User**`, or `Received ...` + fence)
 *   4. November 2025 Antigravity transcripts (`### User Input` / `### Planner Response`)
 */
export function extractOwnerTurns(filePath: string): OwnerTurn[] {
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

  // Format 2: Claude Code transcripts written by claude-code-transcript.mjs (`## Owner · ...`).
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
      for (let at = startIdx; at < nextLine; at += 1) {
        if (!TRANSCRIPT_NOTE_RE.test(lines[at])) continue;
        endIdx = at;
        break;
      }
      while (endIdx > startIdx && lines[endIdx - 1].trim() === "") endIdx -= 1;
      // A prompt that would break the transcript's outline is kept in a code block, which is not the owner's.
      const fenced = readFencedBlock(lines, startIdx, endIdx);
      const whole = fenced !== null && fenced.nextIdx === endIdx && /^`{3,}text$/u.test(lines[startIdx]);
      const text = whole ? fenced.text : lines.slice(startIdx, endIdx).join("\n").trim();
      if (!text) continue;

      // The reply that closed the turn where the transcript names it, else the first thing Claude said.
      let reply: ReplySlice | null = null;
      let nextOwner = idx + 1;
      while (nextOwner < h2s.length && !h2s[nextOwner].isOwnerHeading) nextOwner += 1;
      const closing = h2s.slice(idx + 1, nextOwner).findLastIndex((h) => isClosingReply(h.heading));
      const replyAt = closing === -1 ? idx + 1 : idx + 1 + closing;
      if (replyAt < nextOwner) {
        const repHeading = h2s[replyAt];
        const repLimit = replyAt + 1 < h2s.length ? h2s[replyAt + 1].lineNo - 1 : lines.length;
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
      // No label: a "Received ..." line, then the message in a fence, after a list of its pictures, or bare.
      let k = secStart;
      while (k < nextLine && lines[k].trim() === "") k += 1;
      const received = k < nextLine && /^Received\b/u.test(lines[k].trim());
      if (received) {
        k += 1;
        while (k < nextLine && lines[k].trim() === "") k += 1;
      }
      if (received && /^\d+\. \[/u.test(lines[k] ?? "")) {
        while (k < nextLine && !/^ {0,3}(?:`{3,}|~{3,}|#{1,6}\s)/u.test(lines[k])) k += 1;
      }
      if (k < nextLine && OWNER_LEAD_IN_RE.test(lines[k].trim())) {
        replyFromIdx = k;
      } else if (k < nextLine) {
        const fenced = readFencedBlock(lines, k, nextLine);
        if (fenced) {
          ({ text, startLine, endLine } = fenced);
          replyFromIdx = fenced.nextIdx;
        } else if (received) {
          let end = k;
          while (end < nextLine && !/^(?:#{1,6}\s|\*\*(?:Root|Claude|Codex|Assistant|Work notes)\b|---$)/u.test(lines[end].trim())) end += 1;
          replyFromIdx = end;
          while (end > k && lines[end - 1].trim() === "") end -= 1;
          text = lines.slice(k, end).join("\n").trim();
          startLine = k + 1;
          endLine = end;
        }
      }
    }

    const messages = laterOwnerMessages(lines, replyFromIdx, nextLine);
    if (text) messages.unshift({ text, startLine, endLine });
    for (const message of messages) {
      turns.push({
        turn: cur.turn,
        heading: cur.heading,
        anchor: message === messages[0] ? cur.anchor : `L${message.startLine}`,
        ...message,
        reply: extractFormat3Reply(lines, message === messages[0] && text ? replyFromIdx : message.endLine + 1, nextLine)
      });
    }
  }

  return turns;
}

/** The file that holds a session's conversation: a record itself, or the transcript beside a record of notes alone. */
export function conversationIn(filePath: string): string {
  const transcript = transcriptOf(filePath);
  return transcript && extractOwnerTurns(filePath).length === 0 && extractOwnerTurns(transcript).length > 0 ? transcript : filePath;
}

/**
 * Partition an owner turn deterministically into the owner's own text and
 * four quoted/pasted categories: `fenced-paste`, `codex-annotation`,
 * `antigravity-quote`, and Markdown `blockquote`.
 */
export function splitQuotedSegments(text: string): QuotedSegments {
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

  // Step 1b: Extract terminal `<pasted_content ...>...</pasted_content ...>` blocks into `fenced-paste`.
  const pastedRe = /<pasted_content(?:\s[^>]*)?>[\s\S]*?<\/pasted_content(?:\s[^>]*)?>/giu;
  const afterPasted = nonFencedLines.join("\n").replace(pastedRe, (fullMatch) => {
    fencedParts.push(fullMatch.trim());
    return "\n";
  });

  // Step 2: Extract Codex `<response-annotations>...</response-annotations>` blocks and harness framing.
  const codexParts: string[] = [];
  const extraOwnComments: string[] = [];
  const codexRe =
    /(?:^|\n)(?:# Response annotations:[\r\n]+[\s\S]*?)?<response-annotations>([\s\S]*?)<\/response-annotations>(?:\s*## My request:\s*)?/gu;
  const afterCodex = afterPasted.replace(codexRe, (fullMatch, innerJson: string) => {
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

  // Step 4: Partition remaining lines into Markdown blockquotes (including backslash-escaped `\>`, `\\>` from Codex/exports) vs. the owner's own lines.
  const ownLines: string[] = [];
  const blockquoteLines: string[] = [];
  for (const line of afterAg.split(/\r?\n/u)) {
    if (/^ {0,3}\\*>/u.test(line)) {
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

/** Walk a directory recursively returning primary session records, skipping derived/probe/duplicate files. */
export function walkPrimarySessionRecords(dir: string): string[] {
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
