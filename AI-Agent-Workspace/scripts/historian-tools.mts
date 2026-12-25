/**
 * Deterministic structural helper for the Project Historian: slices verbatim
 * Owner turns from session records/transcripts (single files or whole archive
 * directories), parts the owner's own words from quoted or pasted blocks,
 * shows immediate reply / next-turn context on request, inverts explicit Markdown backlinks via the engine's CommonMark link reader,
 * and reports exact UTF-8 byte and line budgets against workspace one-read caps.
 *
 * Strictly structural plumbing — zero semantic matching, zero parsed alias DSL,
 * and zero automated judgment (adopted 2026-12-15, Turns 7–9). To find what the
 * owner said about something, use owner-prompts.mts, which reads the same turns.
 *
 * Usage (from repository root):
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts owner <record.md|dir> [--index | --turn N] [--own-only] [--next]
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts backlinks <target-path[#anchor]> [--include-records]
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts budget
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts media-index [dir] [--view <tag>] [--json] [--out <path>]
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts resume <record.md>
 *   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts sync <session.jsonl> <record.md> [--dry-run] [--codex-root <id> | --reply-at <timestamp> | --as-reply] [--label <name>]
 */

import fs from "node:fs";
import path from "node:path";
import { readMarkdownLinks } from "../../packages/engine/src/tooling/markdownLinks.ts";
import {
  QUOTE_KINDS,
  conversationIn,
  extractOwnerTurns,
  isClosingReply,
  readFencedBlock,
  splitQuotedSegments,
  walkPrimarySessionRecords,
  type OwnerTurn
} from "./owner-turns.mts";
import { HARNESS_NOTICE_RE, readVisibleMessages } from "./visible-messages.mjs";

const REPO_ROOT = process.cwd();
const AGENTS_CAP_BYTES = 24_000;
const ROLE_CAP_BYTES = 4_000;
const ONE_READ_BYTES = 36_000;
const ONE_READ_LINES = 750;
const NEXT_PREVIEW_LINES = 8;
const NEXT_PREVIEW_CHARS = 600;

process.stdout.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EPIPE") process.exit(0);
  throw err;
});

/** Collapse whitespace into a single-line preview bounded to `maxChars`. */
function oneLinePreview(text: string, maxChars: number): string {
  const flat = text.replace(/\s+/gu, " ").trim();
  return flat.length <= maxChars ? flat : `${flat.slice(0, maxChars)}…`;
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
} {
  let targetArg = "";
  let indexOnly = false;
  let ownOnly = false;
  let showNext = false;
  let wantTurn: number | null = null;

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
    } else if (arg.startsWith("--")) {
      console.error(`Unknown option for owner: ${arg}`);
      console.error("Usage: historian-tools.mts owner <record.md|dir> [--index | --turn N] [--own-only] [--next]");
      process.exit(2);
    } else if (!targetArg) {
      targetArg = arg;
    } else {
      console.error(`Unexpected extra positional argument: ${arg}`);
      process.exit(2);
    }
  }

  if (!targetArg) {
    console.error("Usage: historian-tools.mts owner <record.md|dir> [--index | --turn N] [--own-only] [--next]");
    process.exit(2);
  }
  return { targetArg, indexOnly, ownOnly, showNext, wantTurn };
}

function runOwner(args: string[]): void {
  const { targetArg, indexOnly, ownOnly, showNext, wantTurn } = parseOwnerArgs(args);
  const resolved = path.resolve(REPO_ROOT, targetArg);
  if (!fs.existsSync(resolved)) {
    console.error(`Path not found: ${targetArg}`);
    process.exit(1);
  }

  const stat = fs.statSync(resolved);
  const targetRel = path.relative(REPO_ROOT, resolved).replace(/\\/gu, "/") || ".";
  const files = stat.isDirectory() ? walkPrimarySessionRecords(resolved) : [conversationIn(resolved)];
  if (files.length === 0) {
    console.error(`ERROR: No primary session records found under ${targetRel}.`);
    process.exit(1);
  }

  interface MatchItem {
    rel: string;
    turn: OwnerTurn;
    displayText: string;
    nextTurn: OwnerTurn | null;
    /** With `--own-only`: whether the owner's words stood alone, or beside which kinds of quote. */
    tag: string;
  }

  const unrecognized: string[] = [];
  const matches: MatchItem[] = [];
  let totalTurns = 0;
  let skippedQuotedOnly = 0;

  for (const file of files) {
    const fileRel = path.relative(REPO_ROOT, file).replace(/\\/gu, "/");
    const fileTurns = extractOwnerTurns(file);
    if (fileTurns.length === 0 && fs.statSync(file).size > 0) {
      // A record of notes alone is no gap when its transcript, read here on its own account, holds the turns.
      if (conversationIn(file) === file) unrecognized.push(fileRel);
      continue;
    }
    totalTurns += fileTurns.length;

    for (let idx = 0; idx < fileTurns.length; idx += 1) {
      const turn = fileTurns[idx];
      if (wantTurn !== null && turn.turn !== wantTurn) continue;

      let tag = "";
      let displayText = turn.text;
      if (ownOnly) {
        const segments = splitQuotedSegments(turn.text);
        displayText = segments.ownText.replace(/\n{3,}/gu, "\n\n").trim();
        if (!displayText) {
          skippedQuotedOnly += 1;
          continue;
        }
        const quotedKinds = QUOTE_KINDS.filter((kind) => segments.quoted[kind].length > 0);
        tag = quotedKinds.length === 0 ? " [OWN]" : ` [OWN+QUOTED:${quotedKinds.join("+")}]`;
      }

      matches.push({
        rel: fileRel,
        turn,
        displayText,
        nextTurn: idx + 1 < fileTurns.length ? fileTurns[idx + 1] : null,
        tag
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
  const ownSummary = ownOnly ? `; --own-only (quoted segments stripped; ${skippedQuotedOnly} [QUOTED]-only skipped)` : "";
  console.log(`# Owner turns in ${targetRel} (${matches.length} shown / ${totalTurns} total${scopeSuffix}${ownSummary})`);
  console.log(`# Deterministic slice only — inspect surrounding turns and replies before citing as current truth.\n`);

  for (const item of matches) {
    const { rel, turn, displayText, nextTurn, tag } = item;
    const loc = `${rel}#${turn.anchor} (L${turn.startLine}-L${turn.endLine})`;

    if (indexOnly) {
      console.log(`- Turn ${turn.turn ?? "?"}${tag} | ${loc} | ${oneLinePreview(displayText, 120)}`);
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
      console.log(`## ${turn.heading}${tag} — ${loc}`);
      console.log(displayText);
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
  const roles = walkMarkdown(path.join(REPO_ROOT, "AI-Agent-Workspace/Roles"), () => true).map((f) => measureFile(f, ROLE_CAP_BYTES, null));
  const memory = walkMarkdown(path.join(REPO_ROOT, "AI-Agent-Workspace/Memory"), () => true).map((f) => measureFile(f, ONE_READ_BYTES, ONE_READ_LINES));
  const allSummaries = walkMarkdown(path.join(REPO_ROOT, "AI-Agent-Workspace/AgentSessionHistory"), (p) => p.endsWith(".SUMMARIZED.md"));
  const monthly = allSummaries.filter((p) => /\/\d{4}-\d{2}\.SUMMARIZED\.md$/u.test(p)).map((f) => measureFile(f, ONE_READ_BYTES, ONE_READ_LINES));
  const daily = allSummaries.filter((p) => !/\/\d{4}-\d{2}\.SUMMARIZED\.md$/u.test(p)).map((f) => measureFile(f, ONE_READ_BYTES, ONE_READ_LINES));
  const docs = walkMarkdown(path.join(REPO_ROOT, "docs"), () => true).map((f) => measureFile(f, ONE_READ_BYTES, ONE_READ_LINES));

  console.log("# Historian One-Read & Rule Cap Budget\n");
  formatSection("Workspace Rules (24,000 B hard cap)", agents, true);
  formatSection("Role Contracts (4,000 B cap)", roles, true);
  formatSection("Memory (36,000 B / 750 L soft target)", memory, true);
  formatSection("Monthly Summaries (36,000 B / 750 L soft target)", monthly, true);
  formatSection("Daily Summaries (36,000 B / 750 L soft target — showing over-cap only)", daily, false);
  formatSection("Project Docs (36,000 B / 750 L soft target — showing over-cap only)", docs, false);
}

const MEDIA_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".webm", ".mp4", ".pdf"]);
type ViewTag = "3d" | "world" | "2d" | "shell" | "print" | "history" | "other";
const VIEW_TAGS: readonly ViewTag[] = ["3d", "world", "2d", "shell", "print", "history", "other"];
type WebmCodec = "V_VP8" | "V_VP9" | "V_AV1" | "unknown";

interface MediaEntry {
  path: string;
  date: string | null;
  ext: string;
  bytes: number;
  width: number | null;
  height: number | null;
  webmCodec: WebmCodec | null;
  viewTag: ViewTag;
  caption: string | null;
}

const SKIP_MEDIA_DIRS = new Set(["node_modules", ".git", "tmp"]);

/** Read up to `maxBytes` from the start of a file without loading full media payloads. */
function readFileHead(absPath: string, maxBytes: number): Buffer {
  const fd = fs.openSync(absPath, "r");
  try {
    const buf = Buffer.allocUnsafe(maxBytes);
    const bytesRead = fs.readSync(fd, buf, 0, maxBytes, 0);
    return bytesRead === maxBytes ? buf : buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

/** Parse JPEG dimensions by walking SOF markers; returns null if unreadable inside `buf`. */
function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i < buf.length) {
    while (i < buf.length && buf[i] === 0xff) i += 1;
    if (i >= buf.length) return null;
    const marker = buf[i];
    i += 1;
    if (marker === 0xd9 || marker === 0xda) return null; // EOI / SOS
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue; // standalone
    if (i + 2 > buf.length) return null;
    const segLen = buf.readUInt16BE(i);
    if (segLen < 2) return null;
    const isSof =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isSof) {
      if (i + 7 > buf.length) return null;
      const height = buf.readUInt16BE(i + 3);
      const width = buf.readUInt16BE(i + 5);
      return width > 0 && height > 0 ? { width, height } : null;
    }
    i += segLen;
  }
  return null;
}

/** Parse image width/height from PNG IHDR, JPEG SOF, WebP VP8X/VP8/VP8L, or GIF headers. */
function readImageDimensions(
  absPath: string,
  ext: string,
  fileBytes: number
): { width: number | null; height: number | null } {
  try {
    if (ext === ".png") {
      const buf = readFileHead(absPath, Math.min(fileBytes, 32));
      if (
        buf.length >= 24 &&
        buf[0] === 0x89 &&
        buf.subarray(1, 8).equals(Buffer.from([0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) &&
        buf.toString("ascii", 12, 16) === "IHDR"
      ) {
        return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
      }
      return { width: null, height: null };
    }
    if (ext === ".gif") {
      const buf = readFileHead(absPath, Math.min(fileBytes, 16));
      const sig = buf.length >= 10 ? buf.toString("ascii", 0, 6) : "";
      if (sig === "GIF87a" || sig === "GIF89a") {
        return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
      }
      return { width: null, height: null };
    }
    if (ext === ".webp") {
      const buf = readFileHead(absPath, Math.min(fileBytes, 64));
      if (buf.length < 25 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") {
        return { width: null, height: null };
      }
      const chunk = buf.toString("ascii", 12, 16);
      if (chunk === "VP8X" && buf.length >= 30) {
        const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { width, height };
      }
      if (chunk === "VP8 " && buf.length >= 30 && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      }
      if (chunk === "VP8L" && buf.length >= 25 && buf[20] === 0x2f) {
        const bits = buf.readUInt32LE(21);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
      return { width: null, height: null };
    }
    if (ext === ".jpg" || ext === ".jpeg") {
      const first = parseJpegDimensions(readFileHead(absPath, Math.min(fileBytes, 65_536)));
      if (first) return first;
      if (fileBytes > 65_536) {
        const deeper = parseJpegDimensions(readFileHead(absPath, Math.min(fileBytes, 524_288)));
        if (deeper) return deeper;
      }
      return { width: null, height: null };
    }
  } catch {
    return { width: null, height: null };
  }
  return { width: null, height: null };
}

/** Detect Matroska/WebM video codec ID from the first 4 KB of a `.webm` file. */
function readWebmCodec(absPath: string, fileBytes: number): WebmCodec {
  try {
    const head = readFileHead(absPath, Math.min(fileBytes, 4_096)).toString("latin1");
    if (head.includes("V_VP8")) return "V_VP8";
    if (head.includes("V_VP9")) return "V_VP9";
    if (head.includes("V_AV1")) return "V_AV1";
    return "unknown";
  } catch {
    return "unknown";
  }
}

/** Classify a media artifact path heuristically into one of the seven canonical view tags. */
function classifyMediaView(relPosix: string, ext: string): ViewTag {
  if (ext === ".pdf") return "print";
  const parts = relPosix.split("/");
  const fileLower = (parts[parts.length - 1] ?? "").toLowerCase();
  const afterDate = relPosix.replace(/^.*?\b\d{4}-\d{2}-\d{2}\//u, "").toLowerCase();
  const dirLower = afterDate.includes("/") ? afterDate.slice(0, afterDate.lastIndexOf("/")) : "";

  const explicitRules: Array<[ViewTag, RegExp]> = [
    ["print", /(?:^|[^a-z0-9])(?:print|printed|pdf|poster|sheet-a4|sheet-letter)(?:[^a-z0-9]|$)/u],
    ["history", /(?:^|[^a-z0-9])(?:history|scrubber|timeline|through-time)(?:[^a-z0-9]|$)/u],
    ["world", /(?:^|[^a-z0-9])(?:world-?map|worldmap)(?:[^a-z0-9]|$)/u],
    ["3d", /(?:^|[^a-z0-9])3d(?:[^a-z0-9]|$)/u],
    ["2d", /(?:^|[^a-z0-9])2d(?:[^a-z0-9]|$)/u]
  ];
  const domainRules: Array<[ViewTag, RegExp]> = [
    ["print", /(?:^|[^a-z0-9])(?:arch-?d|monochrome|print-?world|print-?2d|page-?break)(?:[^a-z0-9]|$)/u],
    ["history", /(?:^|[^a-z0-9])(?:commit-?step|change-?over-?time|gource|playback)(?:[^a-z0-9]|$)/u],
    [
      "3d",
      /(?:^|[^a-z0-9])(?:force-?graph|forcegraph|orbit|sphere|spheres|membrane|membranes|imposter|imposters|electron-?density|terrarium|chamber|bounce|dof|peek|embryo|veil|veiled|balloon|marble|marbles|sdf|leiden|webgl|god-?ray|salience|zero-?hop|seeing-?families|switch-?shake|flow-?tunnels|glass|frost|orbit-?pivot|nested-?cell-?bags|contained-?sphere)(?:[^a-z0-9]|$)/u
    ],
    [
      "world",
      /(?:^|[^a-z0-9])(?:world|board|estate|building|buildings|doorway|doorways|crossing|portal|road|roads|district|region|on-?prem|tunnel|exterior|sky|sunlit|moonlit|lod|wall-?capsule|thru|through)(?:[^a-z0-9]|$)/u
    ],
    [
      "2d",
      /(?:^|[^a-z0-9])(?:card|cards|circuit|isolate|wire|wires|pin|pins|hip-?pin|row|rows|mirror|zoom|branch|branches|column|columns|lace|laces|local-?map|fold|unfold|greeking|badge|compare|stepper|tilt|reverse|cells|hip|connections|overview|reading|peel|band|bands|unconnected)(?:[^a-z0-9]|$)/u
    ],
    [
      "shell",
      /(?:^|[^a-z0-9])(?:shell|scanner|knowledge-?center|sidebar|toolbar|header|footer|topbar|dock|key|legend|palette|palettes|theme|moonlit-?ink|graphite|aurora|paper|blank-?copy|empty-?launch|empty-?board|first-?visit|welcome|share|popover|toast|arrival|mobile|narrow|reader|detail-?panel|search|omnisearch|landing|start|chrome|icon|icons|cursor|panel|panels|tray|tuning|leave-?out|save-?copy|copy|unsupported|left-?unlinked|walkthrough|tone|contrast|colour|color|backing|handoff|dialog|modal|menu|banner|frame)(?:[^a-z0-9]|$)/u
    ]
  ];

  for (const [tag, re] of explicitRules) if (re.test(fileLower)) return tag;
  for (const [tag, re] of domainRules) if (re.test(fileLower)) return tag;
  if (dirLower) {
    for (const [tag, re] of explicitRules) if (re.test(dirLower)) return tag;
    for (const [tag, re] of domainRules) if (re.test(dirLower)) return tag;
  }
  return "other";
}

/** Extract dev-day `YYYY-MM-DD` (or `YYYY-MM`) from a POSIX path. */
function extractMediaDate(relPosix: string): string | null {
  const day = /\b(\d{4}-\d{2}-\d{2})\b/u.exec(relPosix);
  if (day) return day[1];
  const ym = /\/(\d{4})\/(\d{2})\//u.exec(`/${relPosix}`);
  if (ym) return `${ym[1]}-${ym[2]}`;
  return null;
}

/** Find the first line referencing `absFile` in the nearest `README.md` (up to 2 parent levels inside `stopDir`). */
function createReadmeCaptionFinder(stopDirAbs: string): (absFile: string) => string | null {
  const readmeCache = new Map<string, string[] | null>();
  const loadLines = (dir: string): string[] | null => {
    if (readmeCache.has(dir)) return readmeCache.get(dir)!;
    const candidate = path.join(dir, "README.md");
    if (!fs.existsSync(candidate)) {
      readmeCache.set(dir, null);
      return null;
    }
    try {
      const lines = fs.readFileSync(candidate, "utf8").split(/\r?\n/u);
      readmeCache.set(dir, lines);
      return lines;
    } catch {
      readmeCache.set(dir, null);
      return null;
    }
  };

  return (absFile: string): string | null => {
    let dir = path.dirname(absFile);
    for (let depth = 0; depth <= 2; depth += 1) {
      const lines = loadLines(dir);
      if (lines) {
        const relFromReadme = path.relative(dir, absFile).replace(/\\/gu, "/");
        const base = path.basename(absFile);
        const needles = Array.from(
          new Set([relFromReadme, encodeURI(relFromReadme), base, encodeURIComponent(base)])
        );
        for (const rawLine of lines) {
          if (!needles.some((n) => rawLine.includes(n))) continue;
          const cleaned = rawLine.replace(/\s+/gu, " ").trim();
          return cleaned.length > 280 ? `${cleaned.slice(0, 277)}...` : cleaned;
        }
      }
      if (path.resolve(dir) === stopDirAbs) break;
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
    return null;
  };
}

/** Recursively collect media file paths sorted lexicographically. */
function walkMediaFiles(rootDir: string): string[] {
  const results: string[] = [];
  const stack = [rootDir];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_MEDIA_DIRS.has(entry.name)) continue;
        stack.push(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (MEDIA_EXTENSIONS.has(ext)) results.push(full);
      }
    }
  }
  return results.sort();
}

function formatMiB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function runMediaIndex(args: string[]): void {
  let targetArg = "";
  let asJson = false;
  let outPath = "";
  let viewFilter: ViewTag | null = null;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--json") {
      asJson = true;
    } else if (arg === "--out") {
      const val = args[i + 1];
      if (!val) {
        console.error("Usage: --out requires a file path.");
        process.exit(2);
      }
      outPath = val;
      i += 1;
    } else if (arg === "--view") {
      const val = args[i + 1] as ViewTag | undefined;
      if (!val || !VIEW_TAGS.includes(val)) {
        console.error(`Usage: --view must be one of: ${VIEW_TAGS.join(", ")}.`);
        process.exit(2);
      }
      viewFilter = val;
      i += 1;
    } else if (arg.startsWith("--")) {
      console.error(`Unknown option for media-index: ${arg}`);
      console.error("Usage: historian-tools.mts media-index [dir] [--view <tag>] [--json] [--out <path>]");
      process.exit(2);
    } else if (!targetArg) {
      targetArg = arg;
    } else {
      console.error(`Unexpected extra positional argument: ${arg}`);
      process.exit(2);
    }
  }

  const resolvedRoot = path.resolve(REPO_ROOT, targetArg || "AI-Agent-Workspace/AgentSessionHistory");
  if (!fs.existsSync(resolvedRoot) || !fs.statSync(resolvedRoot).isDirectory()) {
    console.error(`Directory not found: ${targetArg || "AI-Agent-Workspace/AgentSessionHistory"}`);
    process.exit(1);
  }
  const rootRel = path.relative(REPO_ROOT, resolvedRoot).replace(/\\/gu, "/") || ".";
  const findCaption = createReadmeCaptionFinder(resolvedRoot);
  const files = walkMediaFiles(resolvedRoot);

  const allEntries: MediaEntry[] = [];
  for (const abs of files) {
    const rel = path.relative(REPO_ROOT, abs).replace(/\\/gu, "/");
    const ext = path.extname(abs).toLowerCase();
    const bytes = fs.statSync(abs).size;
    const isImage = ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".webp" || ext === ".gif";
    const { width, height } = isImage ? readImageDimensions(abs, ext, bytes) : { width: null, height: null };
    const webmCodec = ext === ".webm" ? readWebmCodec(abs, bytes) : null;
    allEntries.push({
      path: rel,
      date: extractMediaDate(rel),
      ext,
      bytes,
      width,
      height,
      webmCodec,
      viewTag: classifyMediaView(rel, ext),
      caption: findCaption(abs)
    });
  }

  const entries = viewFilter ? allEntries.filter((e) => e.viewTag === viewFilter) : allEntries;
  const totalBytes = entries.reduce((sum, e) => sum + e.bytes, 0);
  const payload = {
    root: rootRel,
    viewFilter,
    totalFiles: entries.length,
    totalBytes,
    entries
  };

  if (outPath) {
    const absOut = path.resolve(REPO_ROOT, outPath);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, JSON.stringify(payload, null, 2) + "\n", "utf8");
  }

  if (asJson) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const byExt = new Map<string, { count: number; bytes: number }>();
  const byView = new Map<string, { count: number; bytes: number }>();
  const byMonth = new Map<string, { count: number; bytes: number }>();
  const byCodec = new Map<string, { count: number; bytes: number }>();
  const vp9Files: MediaEntry[] = [];
  let unreadableImages = 0;

  const bump = (map: Map<string, { count: number; bytes: number }>, key: string, bytes: number): void => {
    const cur = map.get(key) ?? { count: 0, bytes: 0 };
    cur.count += 1;
    cur.bytes += bytes;
    map.set(key, cur);
  };

  for (const e of entries) {
    bump(byExt, e.ext, e.bytes);
    bump(byView, e.viewTag, e.bytes);
    bump(byMonth, e.date ? e.date.slice(0, 7) : "unknown", e.bytes);
    if (e.webmCodec !== null) {
      bump(byCodec, e.webmCodec, e.bytes);
      if (e.webmCodec === "V_VP9") vp9Files.push(e);
    }
    const isImage = e.ext === ".png" || e.ext === ".jpg" || e.ext === ".jpeg" || e.ext === ".webp" || e.ext === ".gif";
    if (isImage && (e.width === null || e.height === null)) unreadableImages += 1;
  }

  const filterNote = viewFilter ? ` (view=${viewFilter})` : "";
  console.log(`# Media metadata index: ${rootRel}${filterNote}`);
  console.log(`Total: ${entries.length} files · ${totalBytes.toLocaleString("en-US")} B (${formatMiB(totalBytes)}) · unreadable image dimensions: ${unreadableImages}`);
  if (outPath) console.log(`Wrote JSON: ${outPath}`);

  const printGroup = (title: string, map: Map<string, { count: number; bytes: number }>, keys?: string[]): void => {
    console.log(`\n## ${title}`);
    const ordered = keys ?? Array.from(map.keys()).sort();
    for (const k of ordered) {
      const v = map.get(k);
      if (!v) continue;
      console.log(`- ${k}: ${v.count} files (${formatMiB(v.bytes)})`);
    }
  };

  printGroup("By extension", byExt, Array.from(byExt.keys()).sort((a, b) => (byExt.get(b)!.count - byExt.get(a)!.count) || a.localeCompare(b)));
  printGroup("By view tag", byView, [...VIEW_TAGS]);
  printGroup("By month", byMonth);
  if (byCodec.size > 0) printGroup("WebM codecs (first 4 KB)", byCodec);
  if (vp9Files.length > 0) {
    console.log(`\n## Flagged V_VP9 WebM files (${vp9Files.length})`);
    for (const e of vp9Files) console.log(`- ${e.path} (${formatMiB(e.bytes)})`);
  }
}

function trimTrailingBlankLines(lines: string[]): string[] {
  let end = lines.length;
  while (end > 0 && lines[end - 1].trim() === "") end -= 1;
  return lines.slice(0, end);
}

/** Split Markdown into its `## ` sections; a heading inside a code block is not one. */
function topSections(lines: string[]): Array<{ heading: string; start: number; end: number }> {
  const sections: Array<{ heading: string; start: number; end: number }> = [];
  for (let i = 0; i < lines.length; i += 1) {
    const fenced = readFencedBlock(lines, i, lines.length);
    if (fenced) {
      i = fenced.nextIdx - 1;
      continue;
    }
    if (/^##\s+/u.test(lines[i])) {
      if (sections.length > 0) sections[sections.length - 1].end = i;
      sections.push({ heading: lines[i], start: i, end: lines.length });
    }
  }
  return sections;
}

/**
 * Emit a compact post-compaction resume slice of a session record: verbatim
 * `## Turn N` owner blocks, each turn's final non-interim closing reply, and
 * the trailing `## Resumption` block (skipping `**Root ..., interim update`
 * pings, `### Work notes`, and `## Backfilled verbatim root replies` appendices).
 * For a record of notes alone, the turns and replies come from the transcript beside it.
 */
function runResume(args: string[]): void {
  const fileArg = args.find((a) => !a.startsWith("-"));
  if (!fileArg || args.includes("--help") || args.includes("-h")) {
    console.error("Usage: historian-tools.mts resume <record.md>");
    process.exit(2);
  }
  const absPath = path.resolve(REPO_ROOT, fileArg);
  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
    console.error(`resume: file not found: ${fileArg}`);
    process.exit(2);
  }

  const conversation = conversationIn(absPath);
  const rawBuf = fs.readFileSync(absPath);
  const fullBytes = rawBuf.byteLength + (conversation === absPath ? 0 : fs.statSync(conversation).size);
  const lines = rawBuf.toString("utf8").replace(/\r\n/gu, "\n").split("\n");
  const relPath = path.relative(REPO_ROOT, absPath).split(path.sep).join("/");

  const sections = topSections(lines);

  const replyHeaderRe =
    /^(?:###\s+(?:Root(?:'s)?|Claude|Codex|Assistant|Reply)\b|\*\*(?:Root(?:'s)?|Claude|Codex|Assistant|Antigravity root)\b)/iu;
  const ownerHeaderRe = /^(?:###\s+(?:Owner|User)\b|\*\*(?:Owner|User)\b)/iu;
  const stopSubBlockRe = /^(?:###\s+|\*\*Work notes\b|---$)/iu;
  const isInterimHeader = (header: string): boolean =>
    /\binterim\b/iu.test(header) && !/\breply to Turns?\b/iu.test(header);

  const outParts: string[] = [];
  let turnCount = 0;
  let closingReplyCount = 0;
  let interimSkipped = 0;
  let unclassified = 0;
  let lastResumption: string | null = null;

  if (conversation !== absPath) {
    const said = fs.readFileSync(conversation, "utf8").replace(/\r\n/gu, "\n").split("\n");
    let closing: string | null = null;
    const keepClosing = (): void => {
      if (closing === null) return;
      outParts.push(closing);
      closingReplyCount += 1;
      closing = null;
    };
    for (const sec of topSections(said)) {
      const slice = trimTrailingBlankLines(said.slice(sec.start, sec.end)).join("\n");
      if (/^##\s+Owner\b/u.test(sec.heading)) {
        keepClosing();
        outParts.push(slice);
        turnCount += 1;
      } else if (isClosingReply(sec.heading)) {
        closing = slice;
      }
    }
    keepClosing();
  }

  for (const sec of sections) {
    if (/^##\s+Resumption\b/iu.test(sec.heading)) {
      lastResumption = trimTrailingBlankLines(lines.slice(sec.start, sec.end)).join("\n");
      continue;
    }
    // Where the conversation stands in a transcript, the record's own turns hold only notes.
    if (conversation !== absPath || !/^##\s+Turn\s+\d+\b/u.test(sec.heading)) continue;

    turnCount += 1;
    // Locate top-level sub-block boundaries inside the turn (fence-aware).
    const markers: Array<{ kind: "reply" | "owner" | "other"; idx: number; header: string }> = [];
    for (let i = sec.start + 1; i < sec.end; i += 1) {
      const fenced = readFencedBlock(lines, i, sec.end);
      if (fenced) {
        i = fenced.nextIdx - 1;
        continue;
      }
      const trimmed = lines[i].trim();
      if (replyHeaderRe.test(trimmed)) markers.push({ kind: "reply", idx: i, header: trimmed });
      else if (ownerHeaderRe.test(trimmed)) markers.push({ kind: "owner", idx: i, header: trimmed });
      else if (stopSubBlockRe.test(trimmed)) markers.push({ kind: "other", idx: i, header: trimmed });
    }

    const firstNonOwner = markers.find((m) => m.kind !== "owner");
    const ownerEnd = firstNonOwner ? firstNonOwner.idx : sec.end;
    const ownerSlice = trimTrailingBlankLines(lines.slice(sec.start, ownerEnd)).join("\n");
    if (ownerSlice) outParts.push(ownerSlice);

    const nonInterimReplies: string[] = [];
    for (let k = 0; k < markers.length; k += 1) {
      const m = markers[k];
      if (m.kind !== "reply") continue;
      if (/, visible message \([^()]+\)\*\*$/u.test(m.header)) {
        unclassified += 1;
        continue;
      }
      if (isInterimHeader(m.header)) {
        interimSkipped += 1;
        continue;
      }
      const nextIdx = k + 1 < markers.length ? markers[k + 1].idx : sec.end;
      const slice = trimTrailingBlankLines(lines.slice(m.idx, nextIdx)).join("\n");
      if (slice) nonInterimReplies.push(slice);
    }

    if (nonInterimReplies.length > 0) {
      outParts.push(nonInterimReplies[nonInterimReplies.length - 1]);
      closingReplyCount += 1;
    }
  }

  if (lastResumption) outParts.push(lastResumption);

  const body = outParts.join("\n\n");
  const buildHeader = (totalOut: number): string => {
    const pct = fullBytes > 0 ? ((totalOut / fullBytes) * 100).toFixed(1) : "0.0";
    const review = unclassified ? `, ${unclassified} unclassified skipped` : "";
    return `# Resume slice: ${relPath} (${totalOut.toLocaleString("en-US")} B / ${fullBytes.toLocaleString("en-US")} B, ${pct}% kept · ${turnCount} turns, ${closingReplyCount} closing replies, ${interimSkipped} interim skipped${review}, resumption: ${lastResumption ? "yes" : "no"})`;
  };
  let output = "";
  let est = Buffer.byteLength(body, "utf8") + 160;
  for (let pass = 0; pass < 4; pass += 1) {
    output = body ? `${buildHeader(est)}\n\n${body}\n` : `${buildHeader(est)}\n`;
    const actual = Buffer.byteLength(output, "utf8");
    if (actual === est) break;
    est = actual;
  }
  process.stdout.write(output);
}

function backtickFence(body: string, minLen: number): string {
  let maxRun = 0;
  for (const m of body.matchAll(/`+/gu)) {
    if (m[0].length > maxRun) maxRun = m[0].length;
  }
  return "`".repeat(Math.max(minLen, maxRun + 1));
}

function expandInlineQuotes(text: string, quotes: readonly string[]): { text: string; expanded: number } {
  if (quotes.length === 0) return { text, expanded: 0 };
  let idx = 0;
  const out = text.replace(/@\[Quote\]/gu, (match) => {
    if (idx >= quotes.length) return match;
    const body = quotes[idx];
    idx += 1;
    return `@[Quote: ${body}]`;
  });
  return { text: out, expanded: idx };
}

/** Vendor-neutral visible message consumed by the session-record sync engine. */
interface SyncMessage {
  ts: string;
  role: "owner" | "root";
  body: string;
  expandedQuotes?: number;
  phase?: "commentary" | "final_answer";
}

/** Keep public message phases when available. Position in a stream cannot identify a turn's closing reply. */
async function readSyncMessages(absJsonl: string, codexRoot?: string): Promise<{ messages: SyncMessage[]; skipped: number }> {
  const raw = await readVisibleMessages(absJsonl, codexRoot ? { codexRoot } : { antigravityOnly: true, includeQuotes: true }) as Array<{
    at: string;
    who: "owner" | "root";
    text: string;
    quotes?: string[];
    phase?: SyncMessage["phase"];
  }>;
  const messages: SyncMessage[] = [];
  let skipped = 0;
  for (const msg of raw) {
    if (!msg.at || (!codexRoot && msg.who === "owner" && HARNESS_NOTICE_RE.test(msg.text))) {
      skipped += 1;
      continue;
    }
    const body = codexRoot ? msg.text : msg.text.replace(/\n+$/u, "");
    if (msg.who === "owner") {
      const { text, expanded } = expandInlineQuotes(body, msg.quotes ?? []);
      messages.push({ ts: msg.at, role: "owner", body: text, ...(expanded > 0 ? { expandedQuotes: expanded } : {}) });
    } else {
      messages.push({ ts: msg.at, role: "root", body, phase: msg.phase });
    }
  }
  return { messages, skipped };
}

/** Pure, vendor-neutral dedup/fence/splice engine inserting new messages before trailing `## Resumption`. */
function spliceSyncMessages(
  raw: string,
  messages: readonly SyncMessage[],
  options: { label: string; asReply: boolean; replyAt: Set<string> }
):
  | { ok: true; updated: string; addedOwner: number; addedRoot: number; skipped: number; latestRootTs: string; summary: string[] }
  | { ok: false; error: string; exitCode: number } {
  // Scan existing record outside fenced blocks. A reviewer can identify a closing message after an earlier sync.
  const lines = raw.split("\n");
  let resumptionLine = -1;
  const ownerTsToTurn = new Map<string, number>();
  const seenRootTs = new Set<string>();
  const corrected: string[] = [];
  let maxTurn = 0;
  let lastRecordOwnerTs = "";
  let latestSyncedRootTs = "";

  for (let i = 0; i < lines.length; i += 1) {
    const fenced = readFencedBlock(lines, i, lines.length);
    if (fenced) {
      i = fenced.nextIdx - 1;
      continue;
    }
    const line = lines[i];
    if (line === "## Resumption") resumptionLine = i;
    const turnMatch = /^##\s+Turn\s+(\d+)(?:\s*\(([^)]+)\))?/u.exec(line);
    if (turnMatch) {
      const n = Number(turnMatch[1]);
      if (n > maxTurn) maxTurn = n;
      const ts = turnMatch[2]?.trim();
      if (ts) {
        ownerTsToTurn.set(ts, n);
        if (ts > lastRecordOwnerTs) lastRecordOwnerTs = ts;
      }
      continue;
    }
    const commentMatch = /^<!--\s*([^\s>]+)\s*-->$/u.exec(line.trim());
    if (commentMatch) {
      const ts = commentMatch[1];
      seenRootTs.add(ts);
      if (ts > latestSyncedRootTs) latestSyncedRootTs = ts;
      continue;
    }
    const pending = /^\*\*(.+), visible message \(([^()]+)\)\*\*$/u.exec(line);
    if (pending && maxTurn && options.replyAt.has(pending[2])) {
      const kind = `reply to Turn ${maxTurn}`;
      lines[i] = `**${pending[1]}, ${kind} (${pending[2]})**`;
      corrected.push(`= root ${kind} (${pending[2]})`);
    }
  }
  if (resumptionLine < 0) {
    return { ok: false, error: "missing trailing '## Resumption' heading", exitCode: 2 };
  }
  if (options.asReply && messages.filter(m => m.role === "root" && !seenRootTs.has(m.ts)).length > 1) {
    return { ok: false, error: "multiple new root messages, use --reply-at <timestamp> to identify a closing reply", exitCode: 2 };
  }

  const addedBlocks: string[] = [];
  const summary: string[] = [];
  let addedOwner = 0;
  let addedRoot = 0;
  let skipped = 0;
  let nextTurn = maxTurn;
  let activeTurn = 0;

  for (const msg of messages) {
    if (!msg.ts) {
      skipped += 1;
      continue;
    }
    if (msg.role === "owner") {
      const existingTurn = ownerTsToTurn.get(msg.ts);
      if (existingTurn !== undefined) {
        activeTurn = existingTurn;
        skipped += 1;
        continue;
      }
      nextTurn += 1;
      activeTurn = nextTurn;
      ownerTsToTurn.set(msg.ts, activeTurn);
      const body = msg.body;
      const fence = backtickFence(body, 5);
      const expanded = msg.expandedQuotes ?? 0;
      const ownerLine = expanded > 0
        ? "**Owner** *(inline `@[Quote]` expanded verbatim from attached text blocks)*"
        : "**Owner**";
      addedBlocks.push(`## Turn ${activeTurn} (${msg.ts})\n\n${ownerLine}\n\n${fence}text\n${body}\n${fence}`);
      summary.push(`+ owner Turn ${activeTurn} (${msg.ts}, ${body.length} chars${expanded > 0 ? `, ${expanded} quote(s) expanded` : ""})`);
      addedOwner += 1;
    } else {
      if (seenRootTs.has(msg.ts)) {
        if (msg.ts > latestSyncedRootTs) latestSyncedRootTs = msg.ts;
        skipped += 1;
        continue;
      }
      seenRootTs.add(msg.ts);
      if (msg.ts > latestSyncedRootTs) latestSyncedRootTs = msg.ts;
      if (activeTurn === 0 && maxTurn > 0 && lastRecordOwnerTs && msg.ts >= lastRecordOwnerTs) {
        activeTurn = maxTurn;
      }
      const isReply = msg.phase === "final_answer" || options.asReply || options.replyAt.has(msg.ts);
      const kind = isReply ? (activeTurn > 0 ? `reply to Turn ${activeTurn}` : "reply")
        : msg.phase === "commentary" ? "interim update" : "visible message";
      const body = msg.body;
      const fence = backtickFence(body, 4);
      addedBlocks.push(`**${options.label}, ${kind} (${msg.ts})**\n\n<!-- ${msg.ts} -->\n${fence}markdown\n${body}\n${fence}`);
      summary.push(`+ root ${kind} (${msg.ts}, ${body.length} chars)`);
      addedRoot += 1;
    }
  }

  // Verify no newly formatted block leaks forbidden private-reasoning or tool-call markers.
  const forbiddenRe = /<\/?thought>|"thinking"|"tool_calls"/iu;
  for (let i = 0; i < addedBlocks.length; i += 1) {
    const hit = forbiddenRe.exec(addedBlocks[i]);
    if (hit) {
      return { ok: false, error: `newly synced block (${summary[i]}) contains forbidden marker ${JSON.stringify(hit[0])}`, exitCode: 1 };
    }
  }

  const beforeRaw = lines.slice(0, resumptionLine).join("\n");
  const afterRaw = lines.slice(resumptionLine).join("\n");
  let afterUpdated = afterRaw;
  if (latestSyncedRootTs) {
    afterUpdated = afterRaw.replace(/(all visible root replies through `)([^`]+)(` synced)/u, (full, pre: string, cur: string, post: string) =>
      latestSyncedRootTs > cur ? `${pre}${latestSyncedRootTs}${post}` : full
    );
  }

  let updated: string;
  if (addedBlocks.length > 0) {
    const beforeTrimmed = beforeRaw.replace(/\n+$/u, "");
    updated = `${beforeTrimmed}\n\n${addedBlocks.join("\n\n")}\n\n${afterUpdated}`;
  } else if (corrected.length > 0 || afterUpdated !== afterRaw) {
    updated = `${beforeRaw}\n${afterUpdated}`;
  } else {
    updated = raw;
  }

  return { ok: true, updated, addedOwner, addedRoot, skipped, latestRootTs: latestSyncedRootTs, summary: [...corrected, ...summary] };
}

/**
 * Idempotently sync new user-facing session messages into `<record.md>` before its
 * trailing `## Resumption` heading. Uses the visible-message reader and
 * feeds the vendor-neutral `spliceSyncMessages` writer.
 */
async function runSync(args: string[]): Promise<void> {
  const usage = 'Usage: historian-tools.mts sync <session.jsonl> <record.md> [--dry-run] [--codex-root <id> | --reply-at <timestamp> | --as-reply] [--label <name>]';
  let dryRun = false;
  let asReply = false;
  let label: string | undefined;
  let codexRoot: string | undefined;
  const replyAt = new Set<string>();
  const positional: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--dry-run") dryRun = true;
    else if (arg === "--as-reply") asReply = true;
    else if (arg === "--label" || arg === "--codex-root" || arg === "--reply-at") {
      const next = args[i + 1];
      if (!next || next.startsWith("-")) {
        console.error(`sync: ${arg} requires a non-empty value\n${usage}`);
        process.exit(2);
      }
      if (arg === "--codex-root") codexRoot = next;
      else if (arg === "--reply-at") replyAt.add(next);
      else label = next;
      i += 1;
    } else if (arg === "--help" || arg === "-h") {
      console.error(usage);
      process.exit(2);
    } else if (arg.startsWith("-")) {
      console.error(`sync: unknown flag: ${arg}`);
      process.exit(2);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 2 || [Boolean(codexRoot), asReply, replyAt.size > 0].filter(Boolean).length > 1) {
    console.error(usage);
    process.exit(2);
  }

  const [jsonlArg, recordArg] = positional;
  const absJsonl = path.resolve(REPO_ROOT, jsonlArg);
  const absRecord = path.resolve(REPO_ROOT, recordArg);
  if (!fs.existsSync(absJsonl) || !fs.statSync(absJsonl).isFile()) {
    console.error(`sync: transcript not found: ${jsonlArg}`);
    process.exit(2);
  }
  if (!fs.existsSync(absRecord) || !fs.statSync(absRecord).isFile()) {
    console.error(`sync: record not found: ${recordArg}`);
    process.exit(2);
  }

  const origBuf = fs.readFileSync(absRecord);
  const origStr = origBuf.toString("utf8");
  const usesCrlf = origStr.includes("\r\n");
  const raw = usesCrlf ? origStr.replace(/\r\n/gu, "\n") : origStr;

  let adapted;
  try {
    adapted = await readSyncMessages(absJsonl, codexRoot);
  } catch (error) {
    console.error(`sync: ${error instanceof Error ? error.message : "could not read visible messages"}`);
    process.exit(1);
  }
  for (const ts of replyAt) {
    if (!adapted.messages.some(m => m.role === "root" && m.ts === ts)) {
      console.error(`sync: --reply-at did not identify a visible root message at ${ts}`);
      process.exit(2);
    }
  }
  const result = spliceSyncMessages(raw, adapted.messages, { label: label ?? (codexRoot ? "Root (Codex)" : "Root (Antigravity)"), asReply, replyAt });
  if (!result.ok) {
    console.error(`sync: refusing to write — ${result.error} (${recordArg})`);
    process.exit(result.exitCode);
  }

  const finalStr = usesCrlf ? result.updated.replace(/\n/gu, "\r\n") : result.updated;
  const deltaBytes = Buffer.byteLength(finalStr, "utf8") - origBuf.byteLength;
  const relRecord = path.relative(REPO_ROOT, absRecord).split(path.sep).join("/");
  const tag = dryRun ? "Sync (dry-run)" : "Sync";
  const sign = deltaBytes >= 0 ? "+" : "";
  const totalSkipped = adapted.skipped + result.skipped;
  console.log(`# ${tag}: ${relRecord} (+${result.addedOwner} owner, +${result.addedRoot} root, ${sign}${deltaBytes} B, skipped ${totalSkipped}${result.latestRootTs ? `, through ${result.latestRootTs}` : ""})`);
  for (const line of result.summary) console.log(line);

  if (!dryRun && finalStr !== origStr) {
    fs.writeFileSync(absRecord, finalStr, "utf8");
  }
}

const [command, ...rest] = process.argv.slice(2);
if (command === "owner") {
  runOwner(rest);
} else if (command === "backlinks") {
  runBacklinks(rest);
} else if (command === "budget") {
  runBudget();
} else if (command === "media-index") {
  runMediaIndex(rest);
} else if (command === "resume") {
  runResume(rest);
} else if (command === "sync") {
  await runSync(rest);
} else {
  console.error("Usage: historian-tools.mts <owner|backlinks|budget|media-index|resume|sync> [options]");
  process.exit(2);
}
