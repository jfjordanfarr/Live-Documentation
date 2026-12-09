/**
 * Whether what this process derived could depend on the process's own past, and why.
 *
 * @remarks
 * A process that lives across many generations, as the history's worker does, may derive from a file what a fresh
 * process would not in three ways, each of which marks the process here: a file nested beyond {@link READING_DEPTH}
 * or deeper than {@link TREE_DEPTH}, which a warm process with more stack to spare reads and a fresh one may not, or
 * the other way round (`deep`); a file the generator could not map, whatever was thrown, a stack overflow among them
 * (`unmapped`); and anything thrown while a tree-sitter tree was taken, read or released, after which the runtime's
 * one WebAssembly module is in a state no one knows (`runtime`, `readTree` in `adapters/treeSitter.ts`). A mark too
 * many costs a change summarized again in a fresh process; a mark too few lets a process of unknown state make a
 * summary. A mark is kept for the process's life: the history ends a worker after a marked change (`regenerate.ts`).
 * Since a later ruling of 2026-11-20 the history ends every worker after one change unless asked to keep them
 * (`--keep-workers`), since three reviews of the count below each found valid code it called shallow that a warm
 * worker reads and a fresh one cannot: the marks and the bounds serve kept workers alone, and with one change a worker
 * no summary depends on them.
 *
 * Two things use the stack, and each has its bound. TypeScript's parser recurses for true nesting (brackets, types, a
 * call inside an argument), with large frames: its cold limits lie between 453 and about 1,000 levels. A chain such as
 * `a + b + c` or `a.b().c()` it reads by a loop, so only the generator's own walks recurse over it, with small frames,
 * as they do over every tree-sitter tree, whose parser does not use JavaScript's stack: every such construct probed
 * was read cold at 800. One number for both had to sit at the parser's level and so marked the commonest deep shape in
 * real code, a long concatenation, nowhere near any limit (`htmlEntities.ts`, 255 deep, in 174 changes).
 *
 * What the bounds promise holds for the constructs `tests/integration/live-docs/reading-depth.test.ts` reads, each cold
 * at twice its bound, and the places the audit of 2026-11-20 lists; a construct outside them is outside the promise.
 * The measure counts what TypeScript's parser built, JSDoc comments among it, and what it reads and throws away. The
 * audit of every such place in TypeScript 5.9.3 (each `tryParse`, `lookAhead` and `speculationHelper`, and each parse
 * whose result is dropped) is the fourth round of `Probes/history-rebuild-speed/depth-probe.md`. `processMark.test.ts`
 * fails on any other version of TypeScript until the audit is made again.
 *
 * Until 2026-11-20 only the runtime's fault marked the process; the review of that day showed a warm worker reading a
 * file nested between a fresh process's limit and its own, which nothing marked. The tree's depth and the nesting were
 * one count, under one bound, until later that day; and until later still the measure never reached a JSDoc comment,
 * which the parser reads as deep as the code (a JSDoc tuple 650 deep was counted 5, read warm and not fresh).
 *
 * The measure of a TypeScript tree is in `typeScriptDepth.ts`, apart since 2026-12-04, so that this module, which every
 * read of a file asks whether a failure was the machine's (`sourceText.ts`), brings no TypeScript with it: the scanning
 * page's own thread compiled and started TypeScript before its first screen for that import alone
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/the-page.md`).
 *
 * @module
 */

import { NAME_FAILURES } from "../tooling/pathUtils";

/**
 * How many levels of a TypeScript tree its parser may reach by recursion before the process is marked: at most half
 * the smallest depth at which a fresh process on node's default stack fails a nesting construct the margin's test
 * holds, so that below it no process fails for want of stack on such a construct, whatever it has run before. The
 * probe of 2026-11-20 (node 26, a worker as the pool starts one, under tsx or built) found the smallest in nested tuple
 * types (`[[[number]]]`), which a fresh process fails at 453 levels, in code or in a JSDoc comment; type arguments
 * (`Array<Array<…>>`) at 506, nested calls at 598, nested arrays at about 660. Counted by `typeScriptExtent` (`typeScriptDepth.ts`),
 * where a step of a chain adds nothing. `tests/integration/live-docs/reading-depth.test.ts` reads each nesting
 * construct it lists cold at twice this bound, and goes red on the day a later TypeScript or node lowers a limit below
 * it; a construct it does not list is outside this claim.
 */
export const READING_DEPTH = 200;

/**
 * How deep any syntax tree, TypeScript's or tree-sitter's, may be before the process is marked, every level counted:
 * the bound of the generator's own walks, which recurse over every level. Every chain and every tree-sitter construct
 * the probe of 2026-11-20 tried was read cold at 800, twice this bound, which `reading-depth.test.ts` holds.
 */
export const TREE_DEPTH = 400;

/** Why a process is marked: a file beyond {@link READING_DEPTH} or {@link TREE_DEPTH}, a file the generator could not map, or a fault of the tree-sitter runtime. */
export type ProcessMark = "deep" | "unmapped" | "runtime";

const marks = new Set<ProcessMark>();
const markCounts: Record<ProcessMark, number> = { deep: 0, unmapped: 0, runtime: 0 };

/** Marks the process: what it derives from now on may depend on its past. */
export function markProcess(reason: ProcessMark): void {
  marks.add(reason);
  markCounts[reason] += 1;
}

/** How many times `markProcess(reason)` has been called in this process (used to detect per-file triggers even after an earlier file marked the process). */
export function processMarkCount(reason: ProcessMark): number {
  return markCounts[reason];
}

/** Every reason the process was marked for, in a fixed order; none when it was not. */
export function processMarks(): ProcessMark[] {
  return (["deep", "unmapped", "runtime"] as const).filter((reason) => marks.has(reason));
}

/**
 * Whether a failure is the machine's rather than the file's: a system call that failed ({@link failedCall}) for a cause
 * other than the name's or the path's (`NAME_FAILURES`), which the history's tree writer leaves out and names
 * (`unwritten`) for the same codes. Such a failure (too many open files, a full disk, a file Windows holds) would make
 * a summary a later run would not, so the history never writes one made with it (`summarizeChange.ts`), and a reader
 * that swallows a failure to read a file lets this kind through (`throwIfMachineFailure`, `tooling/sourceText.ts`).
 */
export function machineFailure(error: unknown): boolean {
  const code = failedCall(error);
  return code !== undefined && !NAME_FAILURES.has(code);
}

/**
 * The code of the failed system call an error is, or wraps: the first error along its chain of causes (`cause`, as a
 * library that wraps a failure in an error of its own keeps it) that names its `syscall` and its `code`. Until
 * 2026-11-20 only the error itself was read, so a failed call a library wrapped sorted as the file's.
 */
export function failedCall(error: unknown): string | undefined {
  const seen = new Set<unknown>();
  for (let link = error; typeof link === "object" && link !== null && !seen.has(link); link = (link as { cause?: unknown }).cause) {
    seen.add(link);
    const { syscall, code } = link as { syscall?: unknown; code?: unknown };
    if (typeof syscall === "string" && typeof code === "string") return code;
  }
  return undefined;
}

/**
 * Whether a tree a reader built of a file's content is deeper than `bound`, by an explicit stack over `children`, so
 * that the measure itself never runs short of stack: a parsed JSON value (`jsonChildren`), an XML document's elements.
 * A tree deeper marks the process (`deep`). The bound is the one of the mechanism that recursed over the value. A
 * value built without the stack, by `JSON.parse` (a fresh node read an array nested 1,000,000 deep, by the probe of
 * 2026-11-20) or by the POM reader's explicit stack, is recursed over only by our own walks, as a chain is:
 * {@link TREE_DEPTH}. A value TypeScript's reader of JSON built recurses as its parser does: {@link READING_DEPTH}.
 */
export function nestingBeyondDepth<T>(root: T, children: (node: T) => readonly T[], bound: typeof READING_DEPTH | typeof TREE_DEPTH): boolean {
  const nodes: T[] = [root];
  const depths: number[] = [1];
  while (nodes.length > 0) {
    const node = nodes.pop()!;
    const depth = depths.pop()!;
    if (depth > bound) {
      markProcess("deep");
      return true;
    }
    for (const child of children(node)) {
      nodes.push(child);
      depths.push(depth + 1);
    }
  }
  return false;
}

/** The values a parsed JSON value holds: an array's items, an object's values, nothing of a scalar. */
export function jsonChildren(value: unknown): readonly unknown[] {
  if (Array.isArray(value)) return value;
  return typeof value === "object" && value !== null ? Object.values(value) : [];
}
