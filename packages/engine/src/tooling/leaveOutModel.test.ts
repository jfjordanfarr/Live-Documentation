import { describe, expect, it } from "vitest";

import path from "./enginePath";
import {
  actingLineCount,
  blocksOf,
  byKind,
  createFileHostLeaveOutSource,
  createLeaveOutSession,
  createMemoryLeaveOutSource,
  filePattern,
  folderPattern,
  formatLeaveOutSummary,
  kindOf,
  OWN_OUTPUT,
  type LeaveOutEntry,
  type LeaveOutSource
} from "./leaveOutModel";
import type { FileHost } from "./workspaceFiles";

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
