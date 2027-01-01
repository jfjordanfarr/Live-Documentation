import { describe, expect, it } from "vitest";

import { leaveOut } from "../tooling/leaveOut";
import type { DependencyEntry, SourceAnalysisResult } from "./coreTypes";
import { candidatePaths, factsMightNameLeftOut, LEFT_OUT_LABEL, LEFT_OUT_NOTICE, mightNameLeftOut, modulePathContextOf, withholdLeftOutPaths } from "./leftOutPaths";

/** A list's decider, as the scan asks it: a path is left out when the list does not keep it. */
const rules = (list: string, ignoreCase = false) => {
  const decider = leaveOut({ list, ignoreCase });
  return (relative: string): boolean => !decider.file(relative).kept;
};

const dependency = (specifier: string, extra: Partial<DependencyEntry> = {}): DependencyEntry => ({ specifier, symbols: [], kind: "import", ...extra });

describe("the paths a reference might mean", () => {
  it("reads `~/`, a leading variable, `..` and backslashes as the readers do, from the file's folder and from the top", () => {
    expect(candidatePaths("~/zz/A.master", "App/Default.aspx")).toContain("zz/A.master");
    expect(candidatePaths("$PSScriptRoot\\..\\zz\\B.ps1", "App/Main.ps1")).toContain("zz/B.ps1");
    expect(candidatePaths("\"$PSScriptRoot\\..\\zz\\B.psm1\"", "App/Main.ps1")).toContain("zz/B.psm1");
    expect(candidatePaths("../zz/C.ascx", "App/Default.aspx")).toContain("zz/C.ascx");
    expect(candidatePaths("Default.aspx.cs", "App/Default.aspx")).toContain("App/Default.aspx.cs");
    expect(candidatePaths("Default.aspx.cs", "App/Default.aspx")).toContain("Default.aspx.cs");
  });

  it("tries the extensions a reader would, in place of the one written, and a folder's index", () => {
    const candidates = candidatePaths("./schema.gen", "App/main.ts");
    expect(candidates).toContain("App/schema.gen.ts");
    expect(candidatePaths("./widget.js", "App/main.ts")).toContain("App/widget.ts");
    expect(candidatePaths("../generated", "App/main.ts")).toContain("generated/index.ts");
    // A script's bare specifier is a package or a path from the top, never one from its own folder (DNN's npm imports).
    expect(candidatePaths("@scope/pkg/dist/types", "web/src/a.tsx")).not.toContain("web/src/@scope/pkg/dist/types");
    expect(candidatePaths("@scope/pkg/dist/types", "web/src/a.tsx")).toContain("@scope/pkg/dist/types");
    // No reader puts another extension in place of `.psd1`: `dbatools.psd1` never means `dbatools.ps1`.
    expect(candidatePaths("./dbatools.psd1", "tests/run.ps1")).not.toContain("tests/dbatools.ps1");
    // No code reader appends a document's extension to an extensionless import, while a path written with one still matches.
    const missing = candidatePaths("./missing", "src/entry.ts");
    for (const extension of [".md", ".markdown", ".rst", ".adoc"]) expect(missing).not.toContain(`src/missing${extension}`);
    expect(mightNameLeftOut("./missing", "src/entry.ts", rules("*.md\n*.markdown\n"))).toBe(false);
    expect(candidatePaths("./notes.md", "src/entry.ts")).toContain("src/notes.md");
    expect(candidatePaths("../docs/guide.markdown", "src/entry.ts")).toContain("docs/guide.markdown");
    expect(mightNameLeftOut("./notes.md", "src/entry.ts", rules("*.md\n"))).toBe(true);
    expect(mightNameLeftOut("../docs/guide.markdown", "src/entry.ts", rules("*.markdown\n"))).toBe(true);
  });

  it("means no path of the scan by an address, a drive, or a path above the scan's top", () => {
    expect(candidatePaths("https://example.com/a.js", "App/main.ts")).toEqual([]);
    expect(candidatePaths("C:\\Windows\\a.dll", "App/main.ts")).toEqual([]);
    expect(candidatePaths("../../outside.ts", "App/main.ts")).toEqual([]);
  });
});

describe("whether a reference might name a left-out path", () => {
  it("answers by every kind of line: a folder whole, a file pattern, a pattern with a ! beneath it, and case folded", () => {
    const isLeftOut = rules("zzleftout/\n*.gen.ts\nzzsecret/*\n!zzsecret/Kept.ts\nzzcasefold/\n", true);
    expect(mightNameLeftOut("~/zzleftout/A.master", "App/Default.aspx", isLeftOut)).toBe(true);
    expect(mightNameLeftOut("./CanaryMu.gen", "App/main.ts", isLeftOut)).toBe(true);
    expect(mightNameLeftOut("../zzsecret/Pi", "App/main.ts", isLeftOut)).toBe(true);
    expect(mightNameLeftOut("$PSScriptRoot\\..\\ZZCASEFOLD\\K.ps1", "App/Main.ps1", isLeftOut)).toBe(true);
    expect(mightNameLeftOut("./nowhere/StillNamed", "App/main.ts", isLeftOut)).toBe(false);
    expect(mightNameLeftOut("react", "App/main.ts", isLeftOut)).toBe(false);
  });

  it("fails safe: a missing file whose path a line matches is not named, the cost accepted", () => {
    // `./missing` is no file, but `./missing.js` is a path the list's `*.js` leaves out: it might mean that file.
    expect(mightNameLeftOut("./missing", "src/entry.ts", rules("*.js\n"))).toBe(true);
    // A bare package name is never given an extension, so `*.js` cannot match it.
    expect(mightNameLeftOut("external-pkg", "src/entry.ts", rules("*.js\n"))).toBe(false);
  });
});

describe("the rule every reader's answer passes", () => {
  const isLeftOut = rules("generated/\n");

  it("puts a line that names nothing in place of each left-out path, keeps the count, and takes the paths from the notices", () => {
    const analysis: SourceAnalysisResult = {
      symbols: [],
      dependencies: [
        dependency("../generated/types", { symbols: ["A"], isTypeOnly: true }),
        dependency("../generated/types", { symbols: ["b"] }),
        dependency("../generated/api", { kind: "export", reExportAll: true }),
        dependency("./missing", { symbols: ["c"] }),
        dependency("./kept", { resolvedPath: "src/kept.ts", symbols: ["d"] }),
        dependency("dbo.Procedure", { basis: "contract" })
      ],
      notices: [
        { reason: "imports of a path where the scan finds no file, left unread and labelled as written", subject: "../generated/types" },
        { reason: "imports of a path where the scan finds no file, left unread and labelled as written", subject: "./missing" }
      ]
    };
    const result = withholdLeftOutPaths(analysis, "src/entry.ts", isLeftOut);
    expect(JSON.stringify(result)).not.toContain("generated");
    expect(result.dependencies.map((entry) => entry.specifier)).toEqual(["./missing", "./kept", "dbo.Procedure", LEFT_OUT_LABEL, LEFT_OUT_LABEL]);
    expect(result.dependencies.slice(3)).toEqual([
      { specifier: LEFT_OUT_LABEL, symbols: [], kind: "import", leftOut: true },
      { specifier: LEFT_OUT_LABEL, symbols: [], kind: "export", reExportAll: true, leftOut: true }
    ]);
    // The lines say what was left out, and the run counts them from the doc; no notice says it twice (2026-12-04).
    expect(result.notices).toEqual([
      { reason: "imports of a path where the scan finds no file, left unread and labelled as written", subject: "./missing" }
    ]);
    expect(JSON.stringify(result.notices)).not.toContain(LEFT_OUT_NOTICE);
  });

  // The independent review of 2026-12-04: once a notice is written into the doc, a load that names no file and a
  // reference's HintPath, each a notice with no dependency, named a folder the scan left out.
  it("takes a notice whose path might be left out, though no dependency carries it, and counts it as a line that names nothing", () => {
    const leftOut = rules("scripts/secret/\nBin/\n");
    const analysis: SourceAnalysisResult = {
      symbols: [],
      dependencies: [],
      notices: [
        { reason: "loads whose path the text fixes but no file of the workspace holds, left unlinked", subject: "$PSScriptRoot/secret\\helpers.ps1", path: "$PSScriptRoot/secret\\helpers.ps1" },
        { reason: "dot-sources and imports whose path the text does not fix, left unlinked", subject: "line 3: . \"$PSScriptRoot\\secret\\$name.ps1\"", path: ". \"$PSScriptRoot\\secret\\$name.ps1\"" },
        { reason: "assembly references whose HintPath names no one project's build, left unlinked", subject: "Foo (..\\Bin\\Foo.dll)", path: "..\\Bin\\Foo.dll" },
        { reason: "loads whose path the text fixes but no file of the workspace holds, left unlinked", subject: "$PSScriptRoot/kept\\gone.ps1", path: "$PSScriptRoot/kept\\gone.ps1" },
        { reason: "type names declared only outside the project's reach, left unlinked", subject: "secret" }
      ]
    };
    const result = withholdLeftOutPaths(analysis, "scripts/run.ps1", leftOut);
    // The two notices of the left-out folder are gone, and so is the HintPath's; a path the rules do not match, and a
    // notice that names no path, stay.
    expect(result.notices?.map((notice) => notice.subject)).toEqual(["$PSScriptRoot/kept\\gone.ps1", "secret"]);
    expect(result.dependencies).toEqual([1, 2, 3].map(() => ({ specifier: LEFT_OUT_LABEL, symbols: [], kind: "import", leftOut: true })));
  });

  it("takes a notice of several places that were looked at, of which one is left out, though its name holds a space", () => {
    const notice = { reason: "paths no file in the workspace holds", subject: "Project Falcon.rst", path: "Project Falcon.rst\nProject Falcon.md\nProject Falcon.txt" };
    const ask = (rule: string) => withholdLeftOutPaths({ symbols: [], dependencies: [], notices: [notice] }, "docs/index.rst", rules(rule));
    expect(ask("docs/Project Falcon.md\n").notices ?? []).toEqual([]);
    expect(ask("docs/Project Eagle.md\n").notices).toEqual([notice]);
  });

  it("changes nothing where nothing might be left out, or where the scan has no rules to ask", () => {
    const analysis: SourceAnalysisResult = { symbols: [], dependencies: [dependency("./missing")] };
    expect(withholdLeftOutPaths(analysis, "src/entry.ts", isLeftOut)).toBe(analysis);
    expect(withholdLeftOutPaths({ symbols: [], dependencies: [dependency("../generated/x")] }, "src/entry.ts", undefined).dependencies[0].specifier).toBe("../generated/x");
  });

  it("matches dotted and colon-separated module references without stripping legitimate external packages", () => {
    const csRules = rules("/zzleftout/\n*.json\n/Plugins/*/\n[Tt]ools/*\n", true);
    const csContext = modulePathContextOf([
      { name: "Usings", kind: "class", qualifiedName: "Site.Web.Usings", owner: "" }
    ], "App/Web/Usings.cs");
    expect(csContext).toEqual({ ownNamespaces: ["Site", "Site.Web"] });
    expect(mightNameLeftOut("Site.zzleftout", "App/Web/Usings.cs", csRules, csContext)).toBe(true);
    expect(mightNameLeftOut("global::Site.zzleftout.Helper", "App/Web/Usings.cs", csRules, csContext)).toBe(true);
    // Legitimate external namespaces never trip `*.json`, arbitrary suffixes (`[Tt]ools/*`), or sourceFolder (`/Plugins/*/`).
    expect(mightNameLeftOut("Newtonsoft.Json", "App/Web/Usings.cs", csRules, csContext)).toBe(false);
    expect(mightNameLeftOut("Cake.Common.Tools.NuGet", "App/Web/Usings.cs", csRules, csContext)).toBe(false);
    expect(mightNameLeftOut("log4net", "Plugins/PluginInfo.cs", csRules)).toBe(false);
    // Never emits bare `License` / `Notice` that would be taken for a left-out document of that name.
    const neverDoc = (relative: string): boolean => /^(?:.*\/)?(?:license|notice)$/iu.test(relative);
    expect(mightNameLeftOut("Site.License", "App/Usings.cs", neverDoc, csContext)).toBe(false);
    expect(mightNameLeftOut("notice", "App/imports.py", neverDoc)).toBe(false);

    // Java packages anchored via `packageRoots` (e.g. Maven `src/main/java`).
    const javaContext = modulePathContextOf([
      { name: "Loader", kind: "class", qualifiedName: "com.acme.app.Loader", owner: "" }
    ], "src/main/java/com/acme/app/Loader.java");
    expect(javaContext).toEqual({ packageRoots: ["src/main/java"] });
    const javaRules = rules("/src/main/java/com/acme/zzleftout/\n");
    expect(mightNameLeftOut("com.acme.zzleftout.DeclaredTau", "src/main/java/com/acme/app/Loader.java", javaRules, javaContext)).toBe(true);
    expect(mightNameLeftOut("com.acme.zzleftout.*", "src/main/java/com/acme/app/Loader.java", javaRules, javaContext)).toBe(true);
    expect(mightNameLeftOut("org.slf4j.Logger", "src/main/java/com/acme/app/Loader.java", javaRules, javaContext)).toBe(false);

    // Python absolute and relative imports, including `from . import canary` via `dependency.symbols`.
    const pyRules = rules("zzleftout/\nApp/canary.py\n");
    expect(mightNameLeftOut("zzleftout.canary_omega", "App/imports.py", pyRules)).toBe(true);
    expect(mightNameLeftOut("..zzleftout.mod", "App/sub/imports.py", pyRules)).toBe(true);
    expect(mightNameLeftOut("pathlib", "App/imports.py", pyRules)).toBe(false);
    const pyResult = withholdLeftOutPaths({
      symbols: [],
      dependencies: [
        dependency(".", { symbols: ["canary"] }),
        dependency(".", { symbols: ["helper"] })
      ]
    }, "App/imports.py", pyRules);
    expect(pyResult.dependencies.map((entry) => entry.specifier)).toEqual([".", LEFT_OUT_LABEL]);

    // Rust `crate::`/`super::` and Ruby `::` scope separator (not a URI scheme), plus Ruby `typeReferences` scrubbing.
    const colonRules = rules("zzleftout/\n", true);
    expect(mightNameLeftOut("crate::zzleftout::canary_psi::DeclaredPsi", "src/lib.rs", colonRules)).toBe(true);
    expect(mightNameLeftOut("super::zzleftout::Item", "src/sub/mod.rs", colonRules)).toBe(true);
    expect(mightNameLeftOut("std::collections::HashMap", "src/lib.rs", colonRules)).toBe(false);
    const rbResult = withholdLeftOutPaths({
      symbols: [
        {
          name: "Child",
          kind: "class",
          owner: "",
          typeReferences: [
            { name: "Zzleftout::Base", role: "extends" },
            { name: "ApplicationController::Base", role: "extends" }
          ]
        }
      ],
      dependencies: []
    }, "app/child.rb", colonRules);
    expect(rbResult.symbols[0].typeReferences).toEqual([
      { name: "Base", role: "extends" },
      { name: "ApplicationController::Base", role: "extends" }
    ]);
  });

  it("detects left-out dotted/colon references in packed cache facts while skipping prose and unrelated identifier lists", () => {
    const leftOut = rules("/zzleftout/\n", true);
    expect(factsMightNameLeftOut({
      csharp: { value: { blocks: [{ namespace: "Site", usings: [] }], parameterTypes: ["global::Site.zzleftout.DeclaredPhi[]"] } }
    }, "App/Loaders.cs", leftOut)).toBe(true);
    expect(factsMightNameLeftOut({
      rust: { value: { paths: [["crate", "zzleftout", "canary_psi", "DeclaredPsi"]] } }
    }, "App/holders.rs", leftOut)).toBe(true);
    expect(factsMightNameLeftOut({
      c: { value: { declarations: [{ name: "run", qualifiedName: "zzleftout.DeclaredKoppa.run" }] } }
    }, "App/qualified.cpp", leftOut)).toBe(true);
    expect(factsMightNameLeftOut({
      python: { value: { imports: [{ level: 1, module: [], names: [{ name: "zzleftout", alias: "zzleftout" }] }] } }
    }, "imports.py", leftOut)).toBe(true);
    // Prose fields and unrelated identifier sets must not be joined into fake module paths.
    expect(factsMightNameLeftOut({
      c: { value: { documentation: { summary: "zzleftout::Foo" }, identifiers: ["zzleftout", "Foo"] } }
    }, "App/clean.cpp", leftOut)).toBe(false);
    // C# external references stay clean.
    expect(factsMightNameLeftOut({
      csharp: { value: { blocks: [{ namespace: "Site", usings: ["System.Collections.Generic"] }], nameUses: [{ chain: ["System", "Text", "Encoding"] }] } }
    }, "App/Clean.cs", leftOut)).toBe(false);
    // An extensionless TS import or Markdown link resolving to a kept `.ts` file is not evicted when sibling `*.js` is ignored.
    const jsIgnored = rules("packages/**/src/**/*.js\n");
    const kept = new Set(["packages/engine/src/core.ts"]);
    expect(factsMightNameLeftOut({
      ts: { value: { imports: ["./core"] } }
    }, "packages/engine/src/index.ts", jsIgnored, undefined, (p) => kept.has(p))).toBe(false);
    expect(factsMightNameLeftOut({
      ts: { value: { imports: ["./missing"] } }
    }, "packages/engine/src/index.ts", jsIgnored, undefined, (p) => kept.has(p))).toBe(true);
  });
});
