import { describe, expect, it, vi } from "vitest";

import path from "./enginePath";
import {
  actingLineCount,
  asWalkedWhole,
  blocksOf,
  byKind,
  CONFIGURATION_EXCLUDE,
  createFileHostLeaveOutSource,
  createLeaveOutSession,
  createMemoryLeaveOutSource,
  filePattern,
  folderPattern,
  formatLeaveOutSummary,
  GIT_IGNORE,
  kindOf,
  leftOutRecord,
  lockFilesRecord,
  NOT_LOOKED_INSIDE,
  OWN_OUTPUT,
  walkLeftOutRecord,
  type LeaveOutEntry,
  type LeaveOutEvaluation,
  type LeaveOutGroup,
  type LeaveOutSession,
  type LeaveOutSource
} from "./leaveOutModel";
import type { FileHost } from "./workspaceFiles";

/** A seeded random number in [0, 1) (mulberry32), so that a failing sequence of edits can be run again. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(random: () => number, items: readonly T[]): T => items[Math.floor(random() * items.length)];

/** Folder names of a .NET and a web workspace, in more than one case, so that folding case matters. */
const MADE_FOLDERS = ["src", "lib", "packages", "Packages", "bin", "Bin", "obj", "OBJ", "node_modules", "Debug", "tools", "docs", "App", "Contoso.Core.1.0.0"];
const MADE_FILES = ["a.cs", "b.ts", "c.dll", "d.png", "e.json", "packages.config", "repositories.config", "f.nupkg", "App.csproj", "g.xml", "README.md", "build"];

/** A made tree of folders nested up to four deep, each with a few files. */
function madeTree(random: () => number): string[] {
  const files: string[] = [];
  const fill = (folder: string, depth: number): void => {
    const count = 1 + Math.floor(random() * 5);
    for (let i = 0; i < count; i += 1) {
      const name = pick(random, MADE_FILES);
      const file = `${folder}${folder ? "/" : ""}${i}-${name}`;
      files.push(name === "packages.config" || name === "repositories.config" || name === "App.csproj" ? `${folder}${folder ? "/" : ""}${name}` : file);
    }
    if (depth >= 4) return;
    const subfolders = Math.floor(random() * (depth === 0 ? 5 : 4));
    const used = new Set<string>();
    for (let i = 0; i < subfolders; i += 1) {
      const name = pick(random, MADE_FOLDERS);
      if (used.has(name)) continue;
      used.add(name);
      fill(`${folder}${folder ? "/" : ""}${name}`, depth + 1);
    }
  };
  fill("", 0);
  return [...new Set(files)];
}

/** Every folder's file count and kinds beneath it, from the made tree itself: the count a known folder must give. */
function treeTruth(files: readonly string[]): Map<string, { files: number; kinds: Map<string, number> }> {
  const truth = new Map<string, { files: number; kinds: Map<string, number> }>();
  for (const file of files) {
    const kind = kindOf(file);
    for (let at = file.lastIndexOf("/"); at > 0; at = file.lastIndexOf("/", at - 1)) {
      const folder = file.slice(0, at);
      const entry = truth.get(folder) ?? { files: 0, kinds: new Map<string, number>() };
      entry.files += 1;
      entry.kinds.set(kind, (entry.kinds.get(kind) ?? 0) + 1);
      truth.set(folder, entry);
    }
  }
  return truth;
}

const MADE_LINES = ["packages/", "bin/", "obj/", "node_modules/", "*.dll", "*.png", "Debug/", "/src/", "!README.md", "docs/", "**/lib/", "Bin/", "*.cs", "!*.ts", "tools/"];

/** One edit a person could make on the leave-out screen: a line added or removed, an undo or a redo, case folded or not. */
function editAtRandom(session: LeaveOutSession, random: () => number): void {
  const { list, ignoreCase } = session.getState();
  const choice = random();
  if (choice < 0.4) session.setList(`${list}${pick(random, MADE_LINES)}\n`);
  else if (choice < 0.6) {
    const lines = list.split("\n");
    if (lines.length > 1) session.removeLines(1 + Math.floor(random() * (lines.length - 1)));
  } else if (choice < 0.75) session.undo();
  else if (choice < 0.85) session.redo();
  else session.setIgnoreCase(!ignoreCase);
}

const sortedCounts = (kinds: ReadonlyMap<string, number>): Array<[string, number]> => [...kinds].filter(([, n]) => n > 0).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

/**
 * The edited walk's end against the whole walk's: equal in everything, but for folders left out whole that the edited
 * walk had listed all of before they were left out, which it counts, by the made tree's own count, where the whole walk
 * says it did not look inside. Returns how many such folders it met.
 */
function expectSameEnd(ended: LeaveOutEvaluation, whole: LeaveOutEvaluation, truth: ReturnType<typeof treeTruth>, said: string): number {
  expect(ended.superseded, said).toBe(false);
  expect(ended.kept, `${said}: kept files`).toEqual(whole.kept);
  expect(ended.root, `${said}: the kept folders and their counts`).toEqual(whole.root);
  expect(ended.notes, `${said}: notes`).toEqual(whole.notes);
  expect(ended.found, `${said}: ignore files found`).toEqual(whole.found);
  let knownLate = 0;
  const groupsOf = (result: LeaveOutEvaluation): Array<[string, LeaveOutGroup]> => [
    ...result.lines.map((group): [string, LeaveOutGroup] => [`line ${group.line.number} ${group.line.text}`, group]),
    ...result.fixed.map((group): [string, LeaveOutGroup] => [`fixed ${group.fixed}`, group])
  ];
  const endedGroups = groupsOf(ended);
  const wholeGroups = groupsOf(whole);
  expect(endedGroups.map(([name]) => name), `${said}: the lines and rules that left something out`).toEqual(wholeGroups.map(([name]) => name));
  endedGroups.forEach(([name, group], index) => {
    const other = wholeGroups[index][1];
    expect(group.files, `${said}, ${name}: files left out one by one`).toEqual(other.files);
    expect(group.restCodeFiles, `${said}, ${name}: own code left out one by one`).toEqual(other.restCodeFiles);
    expect(group.folders.map((folder) => folder.path), `${said}, ${name}: folders left out whole`).toEqual(other.folders.map((folder) => folder.path));
    const kinds = new Map(group.kinds);
    let leftOut = group.files.length;
    group.folders.forEach((folder, at) => {
      const otherFolder = other.folders[at];
      if (folder.files === otherFolder.files) {
        expect(folder, `${said}, ${name}: ${folder.path}`).toEqual(otherFolder);
        if (folder.files !== null) leftOut += folder.files;
        return;
      }
      // Known to the edited walk only: by the made tree's own count, never another.
      expect(otherFolder.files, `${said}, ${name}: ${folder.path} counted by the whole walk only`).toBeNull();
      const real = truth.get(folder.path) ?? { files: 0, kinds: new Map<string, number>() };
      expect(folder.files, `${said}, ${name}: ${folder.path}'s count`).toBe(real.files);
      leftOut += folder.files!;
      for (const [kind, n] of real.kinds) kinds.set(kind, (kinds.get(kind) ?? 0) - n);
      knownLate += 1;
    });
    expect(group.leftOut, `${said}, ${name}: files left out`).toBe(leftOut);
    // What a scan saves of it: the whole walk's counts, with no difference allowed (root, 2026-12-03).
    expect(asWalkedWhole(group), `${said}, ${name}: what a scan saves`).toEqual(asWalkedWhole(other));
    expect(sortedCounts(kinds), `${said}, ${name}: kinds, but for the folders known late`).toEqual(sortedCounts(other.kinds));
  });
  expect(ended.totals.read, `${said}: read`).toBe(whole.totals.read);
  expect(ended.totals.notLookedInside + knownLate, `${said}: not looked inside`).toBe(whole.totals.notLookedInside);
  return knownLate;
}

describe("leaveOutModel helpers", () => {
  it("escapes gitignore specials in folderPattern and filePattern", () => {
    expect(folderPattern("src/app[1]/#draft/!keep/*?\\")).toBe("/src/app\\[1\\]/\\#draft/\\!keep/\\*\\?\\\\/");
    expect(filePattern("docs/note[1].md")).toBe("/docs/note\\[1\\].md");
  });

  it("classifies file kinds and counts acting lines and heading blocks", () => {
    expect(kindOf("src/App.CS")).toBe(".cs");
    expect(kindOf(".gitignore")).toBe("(no extension)");
    expect(kindOf("Makefile")).toBe("(no extension)");
    expect(byKind(["a.ts", "b.ts", "c.cs"])).toEqual([[".ts", 2], [".cs", 1]]);

    const list = [
      "*.log",
      "",
      "### Build",
      "# comment",
      "bin/",
      "obj/",
      "### Packages",
      "node_modules/"
    ].join("\n");
    expect(actingLineCount(list)).toBe(4);
    expect(blocksOf(list)).toEqual([
      { title: "", first: 1, last: 2 },
      { title: "Build", first: 3, last: 6 },
      { title: "Packages", first: 7, last: 8 }
    ]);
  });
});

describe("createLeaveOutSession", () => {
  it("supports list edits, block helpers, undo, and redo", () => {
    const source = createMemoryLeaveOutSource(["src/app.ts", "README.md"]);
    const session = createLeaveOutSession({ source, list: "" });

    expect(session.getState().canUndo).toBe(false);
    expect(session.getState().canRedo).toBe(false);
    expect(session.undo()).toBe(false);

    session.addYours(["*.log"], "logs");
    expect(session.getState().list).toBe("### Yours\n# logs\n*.log\n");
    expect(session.getState().canUndo).toBe(true);

    // Subsequent addYours appends under the existing trailing Yours heading.
    session.addYours(["dist/"]);
    expect(session.getState().list).toBe("### Yours\n# logs\n*.log\ndist/\n");

    session.addBlock("Extra", ["*.tmp"]);
    expect(session.getState().list).toContain("### Extra\n*.tmp\n");

    session.removeLines(3, 3);
    expect(session.getState().list).not.toContain("*.log");

    expect(session.undo()).toBe(true);
    expect(session.getState().list).toContain("*.log");
    expect(session.getState().canRedo).toBe(true);

    expect(session.redo()).toBe(true);
    expect(session.getState().list).not.toContain("*.log");

    // A new edit clears the redo stack.
    expect(session.undo()).toBe(true);
    session.clear();
    expect(session.getState().list).toBe("");
    expect(session.getState().canRedo).toBe(false);

    session.setIgnoreCase(false);
    expect(session.getState().ignoreCase).toBe(false);
    expect(session.undo()).toBe(true);
    expect(session.getState().ignoreCase).toBe(true);
  });

  it("discovers ignore files and handles use, add, ignore, and undo cleanly", async () => {
    const source = createMemoryLeaveOutSource(
      [
        ".gitignore",
        ".git/config",
        "src/app.ts",
        "src/app.log",
        "sub/.gitignore",
        "sub/temp.tmp",
        "legacy/.tfignore",
        "legacy/out.dll",
        "legacy/keep.cs"
      ],
      {
        label: "SampleRepo",
        texts: {
          ".git/config": "[core]\n\tignorecase = true\n",
          ".gitignore": "*.log\n",
          "sub/.gitignore": "*.tmp\n",
          "legacy/.tfignore": "*.dll\n"
        }
      }
    );

    const session = createLeaveOutSession({ source, list: "*.bak\n", ignoreCase: false });
    const initial = await session.evaluate();

    expect(initial.superseded).toBe(false);
    expect(initial.gitIgnoreCase).toBe(true);
    expect(initial.found.map((f) => f.path)).toEqual([".gitignore", "legacy/.tfignore", "sub/.gitignore"]);

    // Use replaces the existing list and enables ignoreCase because of .tfignore.
    const used = session.applyIgnoreFiles("use");
    expect(used.choice).toBe("use");
    expect(used.ignoreCase).toBe(true);
    expect(used.list).toContain("### The folder's own ignore files");
    expect(used.list).not.toContain("*.bak");
    expect(used.differences.some((d) => d.includes(".tfignore"))).toBe(true);

    const afterUse = await session.evaluate();
    expect(afterUse.kept).not.toContain("src/app.log");
    expect(afterUse.kept).not.toContain("sub/temp.tmp");
    expect(afterUse.kept).not.toContain("legacy/out.dll");
    expect(afterUse.kept).toContain("src/app.ts");
    expect(afterUse.kept).toContain("legacy/keep.cs");

    // Switching from use -> add works from the original pre-choice list (*.bak).
    const added = session.applyIgnoreFiles("add", { paths: [".gitignore"] });
    expect(added.choice).toBe("add");
    expect(added.list).toContain("*.bak");
    expect(added.list).toContain("*.log");
    expect(added.list).not.toContain("*.dll");
    expect(added.takenFiles.map((f) => f.path)).toEqual([".gitignore"]);

    // Switching to ignore restores the pre-choice list.
    const ignored = session.applyIgnoreFiles("ignore");
    expect(ignored.choice).toBe("ignore");
    expect(ignored.list).toBe("*.bak\n");

    // Undo walks back through ignore -> add -> use -> initial.
    expect(session.undo()).toBe(true);
    expect(session.getState().foundChoice).toBe("add");
    expect(session.undo()).toBe(true);
    expect(session.getState().foundChoice).toBe("use");
    expect(session.undo()).toBe(true);
    expect(session.getState().foundChoice).toBeUndefined();
    expect(session.getState().ignoreCase).toBe(false);
  });

  it("proposes evidence-based starting lines and previews their impact", async () => {
    const source = createMemoryLeaveOutSource([
      "App.csproj",
      "bin/App.dll",
      "obj/Gen.cs",
      "packages/Newtonsoft.Json.13.0.3/lib/Json.dll",
      "packages/repositories.config",
      "web/node_modules/left-pad/package.json",
      "web/node_modules/left-pad/index.js",
      "src/packages/PackageController.cs",
      "src/Program.cs"
    ]);
    const session = createLeaveOutSession({ source, ignoreCase: true });
    await session.evaluate();

    const starting = session.proposeStartingLines();
    expect(starting.proposals.map((p) => p.line)).toEqual([
      "bin/",
      "obj/",
      "/packages/",
      "node_modules/"
    ]);

    const preview = session.previewList(starting.text);
    expect(preview.actingLines).toBe(4);
    expect(preview.leftOutFiles).toBe(6);

    const applied = session.applyProposals();
    expect(applied).toHaveLength(4);
    const after = await session.evaluate();
    expect(after.kept).toEqual(["App.csproj", "src/Program.cs", "src/packages/PackageController.cs"]);
    expect(after.totals.leftOutFiles).toBe(6);
    expect(after.totals.restCode).toBe(0);
  });

  it("distinguishes own code left out (restCode) from evidence folders, including nested evidence folders", async () => {
    const source = createMemoryLeaveOutSource([
      "App/App.csproj",
      "App/Program.cs",
      "App/bin/Generated.cs",
      "App/bin/App.dll",
      "packages/Pkg.1.0.0/Downloaded.cs",
      "packages/repositories.config",
      "Installer/Packages/OwnInstaller.cs",
      "Installer/Packages/Helper.cs",
      "src/loose.cs",
      ".git/HEAD",
      `${OWN_OUTPUT}/source/App/Program.cs.md`
    ]);

    // Case 1: `[Pp]ackages/` takes both NuGet's `packages/` (evidence -> 0 restCode) and `Installer/Packages/` (2 restCode).
    const session = createLeaveOutSession({ source, list: "[Pp]ackages/\n", ignoreCase: true });
    const res1 = await session.evaluate();
    const pkgLine = res1.lines.find((g) => g.line.text === "[Pp]ackages/");
    expect(pkgLine).toBeDefined();
    expect(pkgLine!.leftOut).toBe(4);
    expect(pkgLine!.restCode).toBe(2);
    expect(pkgLine!.folders.find((f) => f.path === "packages")?.restCode).toBe(0);
    expect(pkgLine!.folders.find((f) => f.path === "Installer/Packages")?.restCode).toBe(2);
    // Fixed exclusions (.git, .live-documentation) never count as user's own code left out.
    expect(res1.fixed.map((g) => g.fixed).sort()).toEqual(["own output", "version control"]);
    expect(res1.totals.restCode).toBe(2);

    // Case 2: Pruning `App/` whole takes `App/Program.cs` (own code -> 1 restCode) AND nested evidence `App/bin/Generated.cs` (0 restCode).
    session.setList("App/\nsrc/loose.cs\n");
    const res2 = await session.evaluate();
    const appGroup = res2.lines.find((g) => g.line.text === "App/");
    expect(appGroup).toBeDefined();
    expect(appGroup!.leftOut).toBe(4);
    expect(appGroup!.folders[0].codeCount).toBe(3); // App.csproj, Program.cs, bin/Generated.cs
    expect(appGroup!.folders[0].restCode).toBe(2); // App.csproj + Program.cs (bin/Generated.cs excluded as evidence!)
    const looseGroup = res2.lines.find((g) => g.line.text === "src/loose.cs");
    expect(looseGroup!.restCode).toBe(1);
    expect(looseGroup!.restCodeFiles).toEqual(["src/loose.cs"]);
    expect(res2.totals.restCode).toBe(3);
  });

  it("explains kept, negated, direct-excluded, ancestor-pruned, and fixed paths", async () => {
    const source = createMemoryLeaveOutSource([
      "src/app.ts",
      "src/debug.log",
      "src/keep.log",
      "node_modules/pkg/index.js"
    ]);
    const list = [
      "node_modules/",
      "*.log",
      "!keep.log",
      "!node_modules/pkg/index.js"
    ].join("\n");
    const session = createLeaveOutSession({ source, list, ignoreCase: false });
    await session.evaluate();

    const kept = session.explain("src/app.ts");
    expect(kept.kept).toBe(true);
    expect(kept.summary).toContain("Kept");

    const negated = session.explain("src/keep.log");
    expect(negated.kept).toBe(true);
    expect(negated.line).toEqual({ number: 3, text: "!keep.log" });
    expect(negated.summary).toContain("line 3");

    const excludedDirect = session.explain("src/debug.log");
    expect(excludedDirect.kept).toBe(false);
    expect(excludedDirect.line).toEqual({ number: 2, text: "*.log" });
    expect(excludedDirect.prunedAncestor).toBeUndefined();

    const excludedViaParent = session.explain("node_modules/pkg/index.js");
    expect(excludedViaParent.kept).toBe(false);
    expect(excludedViaParent.prunedAncestor).toBe("node_modules");
    expect(excludedViaParent.line).toEqual({ number: 1, text: "node_modules/" });
    expect(excludedViaParent.summary).toContain("node_modules/");

    const folderWithNote = session.explain("node_modules/");
    expect(folderWithNote.kind).toBe("folder");
    expect(folderWithNote.kept).toBe(false);
    expect(folderWithNote.notes.length).toBeGreaterThan(0);

    const vc = session.explain(".git/HEAD");
    expect(vc.kept).toBe(false);
    expect(vc.fixed).toBe("version control");

    const own = session.explain(`${OWN_OUTPUT}/source/a.ts.md`);
    expect(own.kept).toBe(false);
    expect(own.fixed).toBe("own output");
  });

  it("supersedes stale in-flight evaluations on newer edits, abort signals, and dispose", async () => {
    let releaseSub!: () => void;
    const subGate = new Promise<void>((resolve) => {
      releaseSub = resolve;
    });
    const slowSource: LeaveOutSource = {
      label: "slow",
      lazy: true,
      async list(folder: string): Promise<LeaveOutEntry[]> {
        if (folder === "") return [{ name: "sub", kind: "folder" }, { name: "a.ts", kind: "file" }];
        if (folder === "sub") {
          await subGate;
          return [{ name: "b.ts", kind: "file" }];
        }
        return [];
      },
      text: () => undefined
    };

    const session = createLeaveOutSession({ source: slowSource, list: "" });
    const firstPromise = session.evaluate();

    // Update list and launch a second evaluation before the first resolves.
    session.setList("sub/\n");
    const second = await session.evaluate();
    expect(second.superseded).toBe(false);
    expect(second.kept).toEqual(["a.ts"]);
    // In lazy mode when `sub/` was never listed, `files` is null -> counted in notLookedInside.
    expect(second.totals.notLookedInside).toBe(1);

    releaseSub();
    const first = await firstPromise;
    expect(first.superseded).toBe(true);
    expect(session.getState().lastResult?.kept).toEqual(["a.ts"]);

    // AbortController cancels cleanly.
    const ac = new AbortController();
    ac.abort();
    const aborted = await session.evaluate({ signal: ac.signal });
    expect(aborted.superseded).toBe(true);

    // dispose() marks disposed and cancels subsequent evaluations.
    session.dispose();
    expect(session.getState().disposed).toBe(true);
    const afterDispose = await session.evaluate();
    expect(afterDispose.superseded).toBe(true);
  });

  it("adapts a FileHost cleanly via createFileHostLeaveOutSource", async () => {
    const encoder = new TextEncoder();
    const files = new Map<string, Uint8Array>([
      ["/ws/.gitignore", encoder.encode("dist/\n")],
      ["/ws/src/index.ts", encoder.encode("export const x = 1;\n")],
      ["/ws/dist/index.js", encoder.encode("var x = 1;\n")]
    ]);
    const host: Pick<FileHost, "entries" | "read"> = {
      async entries(folder: string) {
        const resolved = path.resolve(folder);
        if (resolved === "/ws") return { files: [".gitignore"], folders: ["dist", "src"] };
        if (resolved === "/ws/src") return { files: ["index.ts"], folders: [] };
        if (resolved === "/ws/dist") return { files: ["index.js"], folders: [] };
        return { files: [], folders: [] };
      },
      async read(file: string) {
        const bytes = files.get(path.resolve(file));
        if (!bytes) throw new Error(`ENOENT: ${file}`);
        return bytes;
      }
    };

    const source = createFileHostLeaveOutSource(host, "/ws");
    const session = createLeaveOutSession({ source });
    const first = await session.evaluate();
    expect(first.label).toBe("ws");
    expect(first.found.map((f) => f.path)).toEqual([".gitignore"]);
    session.applyIgnoreFiles("use");
    const second = await session.evaluate();
    expect(second.kept).toEqual([".gitignore", "src/index.ts"]);
    // Because `dist` was completely listed during the first walk, its O(1) rollup is preserved!
    expect(second.totals.leftOutFiles).toBe(1);
    expect(second.totals.notLookedInside).toBe(0);
  });

  it("formats the plain-text summary matching the page's view", async () => {
    const source = createMemoryLeaveOutSource(
      [
        ".gitignore",
        "src/app.ts",
        "src/logo.png",
        "legacy/old.cs",
        ".git/HEAD"
      ],
      { label: "DemoApp", texts: { ".gitignore": "*.png\n" } }
    );
    const list = "### Generated\n*.png\n### Legacy\nlegacy/\n";
    const session = createLeaveOutSession({ source, list, ignoreCase: true });
    const result = await session.evaluate();
    const summary = formatLeaveOutSummary(result);

    expect(summary).toContain("Found 1 .gitignore file");
    expect(summary).toContain("DemoApp: 2 files will be read · 3 files left out, 1 of which look like your own code");
    expect(summary).toContain("Version control's own folder");
    expect(summary).toContain("Legacy");
    expect(summary).toContain(".cs 1 [read]");
    expect(summary).toContain("Will be read, by kind:");
    expect(summary).toContain("Will be read, by top folder:");
  });

  it("says what a rule left out as a scan says it, whatever the walk knew and however the folder was listed", async () => {
    const files = ["src/a.cs", "src/b.dll", "bin/Debug/c.dll", "bin/Debug/d.pdb", "bin/e.dll"];
    const list = "bin/\n*.dll\n";
    const lazySession = createLeaveOutSession({ source: createMemoryLeaveOutSource(files, { lazy: true }), list: "", yieldEveryMs: 0 });
    // Walked whole first, then `bin/` left out: the walk knows bin's three files, the whole walk would not look inside.
    await lazySession.evaluate();
    lazySession.setList(list);
    const late = await lazySession.evaluate();
    const binLine = late.lines.find((group) => group.line.text === "bin/")!;
    expect(binLine.folders).toEqual([expect.objectContaining({ path: "bin", files: 3 })]);
    expect(asWalkedWhole(binLine)).toEqual({ files: 0, notLookedInside: 1 });
    const dllLine = late.lines.find((group) => group.line.text === "*.dll")!;
    expect(asWalkedWhole(dllLine)).toEqual({ files: 1, notLookedInside: 0 });
    // Listed ahead, as the browser lists a folder chosen through its input, the walk knows bin's count; a scan says the
    // same as over the folder listed on demand (the road, 2026-12-04: chosen and dropped gave two saved scans).
    const ahead = await createLeaveOutSession({ source: createMemoryLeaveOutSource(files, { lazy: false }), list, yieldEveryMs: 0 }).evaluate();
    const aheadBin = ahead.lines.find((group) => group.line.text === "bin/")!;
    expect(aheadBin.folders).toEqual([expect.objectContaining({ path: "bin", files: 3 })]);
    expect(asWalkedWhole(aheadBin)).toEqual(asWalkedWhole(binLine));
    expect(asWalkedWhole(ahead.lines.find((group) => group.line.text === "*.dll")!)).toEqual(asWalkedWhole(dllLine));
  });

  it("words a scan's record of what it left out: counts by rule, never a path or a pattern, the same by either road", async () => {
    const files = ["src/a.cs", "src/b.dll", "bin/Debug/c.dll", "bin/Debug/d.pdb", "bin/e.dll", ".git/config", ".git/objects/00/ab", `${OWN_OUTPUT}/scan.fpk`];
    const list = "# built\nbin/\n\n*.dll\n";
    const evaluated = async (lazy: boolean): Promise<LeaveOutEvaluation> =>
      createLeaveOutSession({ source: createMemoryLeaveOutSource(files, { lazy }), list, ignoreCase: true, yieldEveryMs: 0 }).evaluate();
    const record = leftOutRecord(await evaluated(true));
    expect(NOT_LOOKED_INSIDE).toBe("folders not looked inside");
    expect(record).toEqual([
      { reason: "version control, folders not looked inside", count: 1, detail: "1 folder" },
      { reason: "own output, folders not looked inside", count: 1, detail: "1 folder" },
      { reason: "leave-out list", count: 1, detail: "2 patterns (case-insensitive)" },
      { reason: "leave-out list, folders not looked inside", count: 1, detail: "1 folder" }
    ]);
    // Listed ahead, as a browser lists a chosen folder, the walk knows more and the record says the same.
    expect(leftOutRecord(await evaluated(false))).toEqual(record);
    // The command line leaves the tool's own output out of the record: it makes that folder itself.
    expect(leftOutRecord(await evaluated(true), { ownOutput: false })).toEqual(record.filter((entry) => !entry.reason.startsWith("own output")));
    // Nothing of a path or a pattern is in it.
    const written = JSON.stringify(record);
    for (const named of ["bin", "dll", "src", ".git", OWN_OUTPUT, "Debug"]) expect(written, named).not.toContain(named);
    // With regard to case the detail says so; and no evaluation gives no record.
    const sensitive = await createLeaveOutSession({ source: createMemoryLeaveOutSource(files), list, ignoreCase: false, yieldEveryMs: 0 }).evaluate();
    expect(leftOutRecord(sensitive).find((entry) => entry.reason === "leave-out list")?.detail).toBe("2 patterns (case-sensitive)");
    expect(leftOutRecord(undefined)).toEqual([]);
  });

  it("writes a record's counts one way whatever language the machine counts in", async () => {
    const files = ["src/a.cs", ...Array.from({ length: 1234 }, (_unused, at) => `out${at}/built.bin`)];
    const evaluation = await createLeaveOutSession({ source: createMemoryLeaveOutSource(files), list: "out*/\n", yieldEveryMs: 0 }).evaluate();
    const plain = Number.prototype.toLocaleString;
    // A machine whose own language groups a thousand with a point: a count worded with no language named would follow it.
    const spy = vi.spyOn(Number.prototype, "toLocaleString").mockImplementation(function (this: number, locales?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions) {
      return plain.call(this, locales ?? "de-DE", options);
    });
    try {
      expect((1234).toLocaleString()).toBe("1.234");
      expect(leftOutRecord(evaluation)).toEqual([{ reason: "leave-out list, folders not looked inside", count: 1234, detail: "1,234 folders" }]);
    } finally {
      spy.mockRestore();
    }
    expect(leftOutRecord(evaluation)).toEqual([{ reason: "leave-out list, folders not looked inside", count: 1234, detail: "1,234 folders" }]);
  });

  it("words a no-list scan's record from the walk's counts: git ignore and configuration exclude, zero counts omitted", () => {
    expect(GIT_IGNORE).toBe("git ignore");
    expect(CONFIGURATION_EXCLUDE).toBe("configuration exclude");
    expect(walkLeftOutRecord({
      gitIgnore: { files: 0, folders: 0 },
      configurationExclude: { files: 0, folders: 0, patterns: 3 }
    })).toEqual([]);
    expect(walkLeftOutRecord({
      gitIgnore: { files: 1, folders: 1 },
      configurationExclude: { files: 1, folders: 1, patterns: 1 }
    })).toEqual([
      { reason: "git ignore", count: 1, detail: "" },
      { reason: "git ignore, folders not looked inside", count: 1, detail: "1 folder" },
      { reason: "configuration exclude", count: 1, detail: "1 pattern" },
      { reason: "configuration exclude, folders not looked inside", count: 1, detail: "1 folder" }
    ]);
    expect(walkLeftOutRecord({
      gitIgnore: { files: 0, folders: 2 },
      configurationExclude: { files: 5, folders: 0, patterns: 2 }
    })).toEqual([
      { reason: "git ignore, folders not looked inside", count: 2, detail: "2 folders" },
      { reason: "configuration exclude", count: 5, detail: "2 patterns" }
    ]);
  });

  it("words the lock files a scan met as an entry of their own, and nothing where it met none", () => {
    expect(lockFilesRecord(3)).toEqual([{ reason: "lock files", count: 3, detail: "" }]);
    expect(lockFilesRecord(0)).toEqual([]);
  });

  it("writes walkLeftOutRecord counts with English grouping whatever language the machine counts in", () => {
    const walk = {
      gitIgnore: { files: 1234, folders: 1234 },
      configurationExclude: { files: 1234, folders: 1234, patterns: 1234 }
    };
    const plain = Number.prototype.toLocaleString;
    const spy = vi.spyOn(Number.prototype, "toLocaleString").mockImplementation(function (this: number, locales?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions) {
      return plain.call(this, locales ?? "de-DE", options);
    });
    try {
      expect((1234).toLocaleString()).toBe("1.234");
      expect(walkLeftOutRecord(walk)).toEqual([
        { reason: "git ignore", count: 1234, detail: "" },
        { reason: "git ignore, folders not looked inside", count: 1234, detail: "1,234 folders" },
        { reason: "configuration exclude", count: 1234, detail: "1,234 patterns" },
        { reason: "configuration exclude, folders not looked inside", count: 1234, detail: "1,234 folders" }
      ]);
    } finally {
      spy.mockRestore();
    }
  });

  it("ends a walk edited while it goes as the whole walk run with the list as it then stands", async () => {
    // The equivalence that holds the leave-out screen used before its walk ends (root, 2026-12-03): whatever edits, at
    // whatever moments of the walk (lines added and removed, undone and redone, case folded and not), the walk's end
    // equals a walk run whole, on a fresh session, with the list as it stands at the end. One thing may differ, and only
    // one way: a folder the list left out after the edited walk had listed all of it is counted, where the whole walk,
    // which never entered it, says it was not looked inside; its count is then the made tree's own.
    let runs = 0;
    let knownLate = 0;
    let partsSeen = 0;
    for (let seed = 1; seed <= 150; seed += 1) {
      const random = seeded(seed);
      const files = madeTree(random);
      const truth = treeTruth(files);
      const edits = 1 + Math.floor(random() * 6);
      let editsLeft = edits;
      const held: { session?: LeaveOutSession } = {};
      let latest!: Promise<LeaveOutEvaluation>;
      // Every walk's parts, as the screen is handed them while the walk goes.
      const partsOf = new Map<Promise<LeaveOutEvaluation>, LeaveOutEvaluation[]>();
      const walk = (): Promise<LeaveOutEvaluation> => {
        const parts: LeaveOutEvaluation[] = [];
        const going = held.session!.evaluate({ yieldEveryMs: 0, partialEveryMs: 0, onPartial: (part) => parts.push(part) });
        partsOf.set(going, parts);
        return going;
      };
      const memory = createMemoryLeaveOutSource(files, { label: "made", lazy: true });
      const source: LeaveOutSource = {
        label: "made",
        lazy: true,
        async list(folder: string): Promise<readonly LeaveOutEntry[]> {
          await null;
          const entries = memory.list(folder) as readonly LeaveOutEntry[];
          // An edit at this moment of the walk, as a person's press would come, and the screen's walk started anew.
          if (editsLeft > 0 && random() < 0.15) {
            editsLeft -= 1;
            editAtRandom(held.session!, random);
            latest = walk();
          }
          return entries;
        },
        text: () => undefined
      };
      const session = createLeaveOutSession({ source, list: random() < 0.5 ? "" : "bin/\n", ignoreCase: random() < 0.5, yieldEveryMs: 0 });
      held.session = session;
      latest = walk();
      let ended: LeaveOutEvaluation;
      let endedWalk: Promise<LeaveOutEvaluation>;
      for (;;) {
        endedWalk = latest;
        ended = await endedWalk;
        if (endedWalk === latest && !ended.superseded) break;
      }
      expect(ended.ended).toBe(true);
      // The parts of every walk: each says it has not ended, is of that walk's list, and holds what the part before it
      // held and more; those of the walk that ended are each the start of its end.
      for (const [going, parts] of partsOf) {
        const end = going === endedWalk ? ended : undefined;
        partsSeen += parts.length;
        parts.forEach((part, at) => {
          expect(part.ended).toBe(false);
          expect(part.superseded).toBe(false);
          const next = parts[at + 1] ?? end;
          if (next === undefined) return;
          expect(part.list).toBe(next.list);
          expect(next.kept.slice(0, part.kept.length), `seed ${seed}: a part is the start of what follows it`).toEqual(part.kept);
          expect(next.totals.leftOutFiles).toBeGreaterThanOrEqual(part.totals.leftOutFiles);
          expect(next.root.filesKept).toBeGreaterThanOrEqual(part.root.filesKept);
          expect(part.root.filesKept).toBe(part.kept.length);
        });
      }
      const { list, ignoreCase } = session.getState();
      expect(ended.list).toBe(list);
      expect(ended.ignoreCase).toBe(ignoreCase);
      const whole = await createLeaveOutSession({
        source: createMemoryLeaveOutSource(files, { label: "made", lazy: true }),
        list,
        ignoreCase,
        yieldEveryMs: 0
      }).evaluate({ yieldEveryMs: 0 });
      knownLate += expectSameEnd(ended, whole, truth, `seed ${seed}, list ${JSON.stringify(list)}, ignoreCase ${ignoreCase}`);
      runs += 1;
    }
    expect(runs).toBe(150);
    // Not a part after every folder even at `partialEveryMs: 0`: a part waits four times its own cost (646 parts seen
    // over the 150 walks, 2026-12-03); enough that the case is not empty.
    expect(partsSeen, "the walks answered in parts").toBeGreaterThan(300);
    // The one difference allowed was met and checked, not merely allowed.
    expect(knownLate).toBeGreaterThan(0);
  });

  it("evaluates and re-evaluates a 100,000-file tree accurately in well under 250 ms", async () => {
    const allFiles: string[] = [];

    // 60,000 files across 600 nested packages under node_modules/ (600 * 100 = 60,000)
    for (let pkg = 0; pkg < 600; pkg += 1) {
      const dir = `node_modules/pkg-${String(pkg).padStart(4, "0")}`;
      allFiles.push(`${dir}/package.json`);
      for (let f = 1; f < 100; f += 1) {
        const ext = f % 3 === 0 ? ".d.ts" : f % 3 === 1 ? ".js" : ".map";
        allFiles.push(`${dir}/mod-${f}${ext}`);
      }
    }

    // 15,000 files across 200 folders under app/bin/ (200 * 75 = 15,000)
    for (let d = 0; d < 200; d += 1) {
      const dir = `app/bin/d-${String(d).padStart(3, "0")}`;
      for (let f = 0; f < 75; f += 1) {
        const ext = f % 3 === 0 ? ".dll" : f % 3 === 1 ? ".pdb" : ".xml";
        allFiles.push(`${dir}/art-${f}${ext}`);
      }
    }

    // 15,000 files across 200 folders under app/obj/ (200 * 75 = 15,000)
    for (let d = 0; d < 200; d += 1) {
      const dir = `app/obj/d-${String(d).padStart(3, "0")}`;
      for (let f = 0; f < 75; f += 1) {
        const ext = f % 2 === 0 ? ".cs" : ".cache";
        allFiles.push(`${dir}/gen-${f}${ext}`);
      }
    }

    // 10,000 source files across 200 folders (including app/App.csproj so app/bin & app/obj are evidence folders)
    allFiles.push("app/App.csproj");
    for (let d = 0; d < 200; d += 1) {
      const dir = `src/mod-${String(d).padStart(3, "0")}`;
      const count = d === 199 ? 49 : 50;
      for (let f = 0; f < count; f += 1) {
        const ext = f % 5 === 0 ? ".png" : f % 5 === 1 ? ".json" : f % 2 === 0 ? ".ts" : ".cs";
        allFiles.push(`${dir}/file-${f}${ext}`);
      }
    }

    expect(allFiles).toHaveLength(100_000);

    const source = createMemoryLeaveOutSource(allFiles, { label: "MegaRepo", lazy: false });
    const session = createLeaveOutSession({
      source,
      list: "node_modules/\nbin/\nobj/\n",
      ignoreCase: true,
      yieldEveryMs: 20
    });

    const initial = await session.evaluate();
    expect(initial.superseded).toBe(false);
    expect(initial.totals.read).toBe(10_000);
    expect(initial.totals.leftOutFiles).toBe(90_000);
    expect(initial.totals.notLookedInside).toBe(0);
    expect(initial.totals.restCode).toBe(0);

    // Toggle a line in the list (`*.png`) and time re-evaluation.
    const pngCount = allFiles.filter((f) => f.startsWith("src/") && f.endsWith(".png")).length;
    session.setList("node_modules/\nbin/\nobj/\n*.png\n");
    const t0 = performance.now();
    const reEvaluated = await session.evaluate();
    const reEvalMs = performance.now() - t0;

    expect(reEvaluated.superseded).toBe(false);
    expect(reEvaluated.totals.read).toBe(10_000 - pngCount);
    expect(reEvaluated.totals.leftOutFiles).toBe(90_000 + pngCount);
    expect(reEvaluated.totals.restCode).toBe(0);
    expect(reEvalMs).toBeLessThan(250);

    // Toggle a source folder line (`src/mod-000/`) and verify own-code count + speed.
    session.setList("node_modules/\nbin/\nobj/\nsrc/mod-000/\n");
    const t1 = performance.now();
    const prunedSource = await session.evaluate();
    const prunedSourceMs = performance.now() - t1;

    expect(prunedSource.totals.read).toBe(9_950);
    expect(prunedSource.totals.leftOutFiles).toBe(90_050);
    // In src/mod-000 (50 files): 10 .png (not read), 40 reader-read (.ts/.cs/.json) -> restCode === 40.
    expect(prunedSource.totals.restCode).toBe(40);
    expect(prunedSourceMs).toBeLessThan(250);
  });
});
