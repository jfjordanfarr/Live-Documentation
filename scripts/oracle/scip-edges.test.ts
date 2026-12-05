import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { cargoProjects, edgesFromIndex, projectReferencesFrom, readProjects, type OracleProject, type ScipIndex } from "./scip-edges";

const DEFINITION = 1;
const REFERENCE  = 0;

function index(documents: ScipIndex["documents"], tool = "scip-dotnet"): ScipIndex {
  return { metadata: { tool_info: { name: tool, version: "test" } }, documents };
}

function occurrence(symbol: string, roles: number) {
  return { symbol, symbol_roles: roles };
}

const SINGLE_PROJECT: OracleProject[] = [{ name: "App", directory: ".", references: [] }];
const APP = { projects: SINGLE_PROJECT, projectFile: "App.csproj" };

describe("edgesFromIndex", () => {
  it("makes an edge from a reference to a definition in another file, carrying the symbol", () => {
    const result = edgesFromIndex(
      index([
        { relative_path: "A.cs", occurrences: [occurrence("scip-dotnet nuget . . App/A#", DEFINITION), occurrence("scip-dotnet nuget . . App/B#Run().", REFERENCE)] },
        { relative_path: "B.cs", occurrences: [occurrence("scip-dotnet nuget . . App/B#", DEFINITION), occurrence("scip-dotnet nuget . . App/B#Run().", DEFINITION)] }
      ]),
      APP
    );

    expect(result.edges).toEqual([{ from: "A.cs", to: "B.cs", symbols: ["App/B#Run()."] }]);
    expect(result.documents).toEqual(["A.cs", "B.cs"]);
    expect(result.outside).toEqual([]);
    expect(result.ambiguous).toEqual([]);
    expect(result.tool).toBe("scip-dotnet test");
    expect(result.projectFile).toBe("App.csproj");
  });

  it("ignores local symbols and references to symbols the same file defines", () => {
    const result = edgesFromIndex(
      index([
        { relative_path: "A.cs", occurrences: [occurrence("scip-dotnet nuget . . App/A#", DEFINITION), occurrence("scip-dotnet nuget . . App/A#", REFERENCE), occurrence("local 0", REFERENCE)] },
        { relative_path: "B.cs", occurrences: [occurrence("local 0", DEFINITION)] }
      ]),
      APP
    );

    expect(result.edges).toEqual([]);
  });

  it("shows a symbol by its descriptors alone, whichever indexer wrote it", () => {
    const java = "semanticdb maven maven/com.rosetta/java-rosetta-fixture 1.0.0 com/rosetta/types/Entry#";
    const rust = "rust-analyzer cargo rust-rosetta-fixture 0.1.0 models/Record#";
    const go   = "scip-go gomod rosetta . `rosetta/src/helpers`/Sum().";
    const result = edgesFromIndex(
      index([
        { relative_path: "use.rs", occurrences: [occurrence(java, REFERENCE), occurrence(rust, REFERENCE), occurrence(go, REFERENCE)] },
        { relative_path: "def.rs", occurrences: [occurrence(java, DEFINITION), occurrence(rust, DEFINITION), occurrence(go, DEFINITION)] }
      ], "rust-analyzer"),
      { projects: SINGLE_PROJECT }
    );

    expect(result.edges).toEqual([{ from: "use.rs", to: "def.rs", symbols: ["`rosetta/src/helpers`/Sum().", "com/rosetta/types/Entry#", "models/Record#"] }]);
    expect(result.tool).toBe("rust-analyzer test");
    expect(result.projectFile).toBeUndefined();
  });

  it("lists documents outside the fixture and takes no edges from or to them", () => {
    const helper   = "scip-go gomod rosetta . `rosetta/src/helpers`/Sum().";
    const testMain = "scip-go gomod rosetta . `rosetta/src/helpers.test`/tests.";
    const result = edgesFromIndex(
      index([
        { relative_path: "src/helpers/helpers.go",                      occurrences: [occurrence(helper, DEFINITION), occurrence(testMain, REFERENCE)] },
        { relative_path: "../../home/node/.cache/go-build/ab/abcd-d", occurrences: [occurrence(testMain, DEFINITION), occurrence(helper, REFERENCE)] }
      ], "scip-go"),
      { projects: SINGLE_PROJECT, projectFile: "go.mod" }
    );

    expect(result.documents).toEqual(["src/helpers/helpers.go"]);
    expect(result.outside).toEqual(["../../home/node/.cache/go-build/ab/abcd-d"]);
    expect(result.edges).toEqual([]);
  });

  it("links a partial class's code-behind to the peer that declares the member it uses", () => {
    const result = edgesFromIndex(
      index([
        { relative_path: "Default.aspx.cs",          occurrences: [occurrence("scip-dotnet nuget . . Pages/Default#", DEFINITION), occurrence("scip-dotnet nuget . . Pages/Default#Field.", REFERENCE)] },
        { relative_path: "Default.aspx.designer.cs", occurrences: [occurrence("scip-dotnet nuget . . Pages/Default#", DEFINITION), occurrence("scip-dotnet nuget . . Pages/Default#Field.", DEFINITION)] }
      ]),
      APP
    );

    expect(result.edges).toEqual([{ from: "Default.aspx.cs", to: "Default.aspx.designer.cs", symbols: ["Pages/Default#Field."] }]);
  });

  it("resolves a symbol two projects both define by what the referencing project can see", () => {
    const projects: OracleProject[] = [
      { name: "Contracts", directory: "Contracts", references: [] },
      { name: "Gateway",   directory: "Gateway",   references: ["Contracts"] },
      { name: "Portal",    directory: "Portal",    references: [] }
    ];
    const controller = "scip-dotnet nuget . . Controllers/PaymentsController#";
    const result = edgesFromIndex(
      index([
        { relative_path: "Portal/Controllers/PaymentsController.cs",  occurrences: [occurrence(controller, DEFINITION)] },
        { relative_path: "Portal/Startup.cs",                         occurrences: [occurrence(controller, REFERENCE)] },
        { relative_path: "Gateway/Controllers/PaymentsController.cs", occurrences: [occurrence(controller, DEFINITION)] }
      ]),
      { projects, projectFile: "Estate.sln" }
    );

    expect(result.edges).toEqual([{ from: "Portal/Startup.cs", to: "Portal/Controllers/PaymentsController.cs", symbols: ["Controllers/PaymentsController#"] }]);
    expect(result.ambiguous).toEqual([]);
  });

  it("sees definitions through transitive project references", () => {
    const projects: OracleProject[] = [
      { name: "Core",    directory: "Core",    references: [] },
      { name: "Middle",  directory: "Middle",  references: ["Core"] },
      { name: "Top",     directory: "Top",     references: ["Middle"] }
    ];
    const result = edgesFromIndex(
      index([
        { relative_path: "Core/Thing.cs", occurrences: [occurrence("scip-dotnet nuget . . Core/Thing#", DEFINITION)] },
        { relative_path: "Top/Use.cs",    occurrences: [occurrence("scip-dotnet nuget . . Core/Thing#", REFERENCE)] }
      ]),
      { projects, projectFile: "All.sln" }
    );

    expect(result.edges).toEqual([{ from: "Top/Use.cs", to: "Core/Thing.cs", symbols: ["Core/Thing#"] }]);
  });

  it("reports an ambiguity, and keeps every candidate, when two visible files define the same symbol", () => {
    const symbol = "scip-dotnet nuget . . Models/Item#";
    const result = edgesFromIndex(
      index([
        { relative_path: "A/Models/Item.cs", occurrences: [occurrence(symbol, DEFINITION)] },
        { relative_path: "B/Models/Item.cs", occurrences: [occurrence(symbol, DEFINITION)] },
        { relative_path: "Use.cs",           occurrences: [occurrence(symbol, REFERENCE)] }
      ]),
      APP
    );

    expect(result.edges.map((edge) => edge.to)).toEqual(["A/Models/Item.cs", "B/Models/Item.cs"]);
    expect(result.ambiguous).toEqual([{ from: "Use.cs", symbol: "Models/Item#", candidates: ["A/Models/Item.cs", "B/Models/Item.cs"] }]);
  });
});

describe("edgesFromIndex on C++ namespaces", () => {
  it("makes no edge and no ambiguity from a namespace that several files reopen, and keeps the edge a member makes", () => {
    const namespace = "cxx . . $ rosetta/";
    const member    = "cxx . . $ rosetta/run().";
    const result = edgesFromIndex(
      index([
        { relative_path: "src/a.cpp", occurrences: [occurrence(namespace, DEFINITION), occurrence(member, DEFINITION)] },
        { relative_path: "src/b.cpp", occurrences: [occurrence(namespace, DEFINITION), occurrence(namespace, REFERENCE), occurrence(member, REFERENCE)] }
      ], "scip-clang"),
      { projects: [{ name: "rosetta", directory: ".", references: [] }] }
    );

    expect(result.edges).toEqual([{ from: "src/b.cpp", to: "src/a.cpp", symbols: ["rosetta/run()."] }]);
    expect(result.ambiguous).toEqual([]);
  });

  it("keeps a file's own symbol, which ends with a slash too, as the edge an include makes", () => {
    const file = "cxx . . $ `<file>/src/models.h`/";
    const result = edgesFromIndex(
      index([
        { relative_path: "src/models.h", occurrences: [occurrence(file, DEFINITION)] },
        { relative_path: "src/main.c",   occurrences: [occurrence(file, REFERENCE)] }
      ], "scip-clang"),
      { projects: [{ name: "rosetta", directory: ".", references: [] }] }
    );

    expect(result.edges).toEqual([{ from: "src/main.c", to: "src/models.h", symbols: ["`<file>/src/models.h`/"] }]);
  });
});

describe("edgesFromIndex on Cargo crates", () => {
  it("narrows a crate-root reference to the referencing file's own crate", () => {
    const projects: OracleProject[] = [
      { name: "stockroom",              directory: "src",   references: [],            members: ["src/lib.rs", "src/report.rs"] },
      { name: "stockroom src/main.rs",  directory: "src",   references: ["stockroom"], members: ["src/main.rs"] },
      { name: "stockroom tests/api.rs", directory: "tests", references: ["stockroom"], members: ["tests/api.rs"] }
    ];
    const crateRoot = "rust-analyzer cargo stockroom 0.1.0 crate/";
    const item      = "rust-analyzer cargo stockroom 0.1.0 report/write().";
    const result = edgesFromIndex(
      index([
        { relative_path: "src/lib.rs",    occurrences: [occurrence(crateRoot, DEFINITION)] },
        { relative_path: "src/main.rs",   occurrences: [occurrence(crateRoot, DEFINITION), occurrence(item, REFERENCE)] },
        { relative_path: "tests/api.rs",  occurrences: [occurrence(crateRoot, DEFINITION), occurrence(item, REFERENCE)] },
        { relative_path: "src/report.rs", occurrences: [occurrence(crateRoot, REFERENCE), occurrence(item, DEFINITION)] }
      ], "rust-analyzer"),
      { projects, projectFile: "Cargo.toml" }
    );

    expect(result.edges).toEqual([
      { from: "src/main.rs",   to: "src/report.rs", symbols: ["report/write()."] },
      { from: "src/report.rs", to: "src/lib.rs",    symbols: ["crate/"] },
      { from: "tests/api.rs",  to: "src/report.rs", symbols: ["report/write()."] }
    ]);
    expect(result.ambiguous).toEqual([]);
  });
});

describe("cargoProjects", () => {
  it("reads the library and every binary, test, example and bench as crates that see the library", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-cargo-"));
    try {
      fs.writeFileSync(path.join(root, "Cargo.toml"), "[package]\nname = \"stock-room\"\nversion = \"0.1.0\"\n");
      const files = ["Cargo.toml", "src/lib.rs", "src/main.rs", "src/report.rs", "src/stock/item.rs", "src/bin/tool.rs", "tests/api.rs", "examples/demo.rs"];
      expect(cargoProjects(root, files)).toEqual([
        { name: "stock_room",                  directory: "src",      references: [],             members: ["src/lib.rs", "src/report.rs", "src/stock/item.rs"] },
        { name: "stock_room examples/demo.rs", directory: "examples", references: ["stock_room"], members: ["examples/demo.rs"] },
        { name: "stock_room src/bin/tool.rs",  directory: "src/bin",  references: ["stock_room"], members: ["src/bin/tool.rs"] },
        { name: "stock_room src/main.rs",      directory: "src",      references: ["stock_room"], members: ["src/main.rs"] },
        { name: "stock_room tests/api.rs",     directory: "tests",    references: ["stock_room"], members: ["tests/api.rs"] }
      ]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("gives a package without a library its binary and all of src", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-cargo-"));
    try {
      fs.writeFileSync(path.join(root, "Cargo.toml"), "[package]\nname = \"tool\"\n");
      expect(cargoProjects(root, ["Cargo.toml", "src/main.rs", "src/util.rs"])).toEqual([
        { name: "tool src/main.rs", directory: "src", references: [], members: ["src/main.rs", "src/util.rs"] }
      ]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

/**
 * MSBuild's own answers, kept as text so that the reading of them is held without `dotnet` (the repository's tests run
 * without the languages' toolchains): `dotnet msbuild Gateway/Gateway.csproj -getItem:ProjectReference -nologo` over
 * the estate sample (status 0), and the same over DNN Platform's `Dnn.Modules.Console.csproj`, an old-style web
 * project whose Visual Studio targets the .NET SDK on Linux does not ship (status 1), each written on 2026-11-21 by
 * MSBuild 18 of the .NET SDK 10.0.404, their folders shortened to `/repo` and `/corpus`.
 */
const MSBUILD_EVALUATED = `{
  "Items": {
    "ProjectReference": [
      {
        "Identity": "../Contracts/Contracts.csproj",
        "Targets": "",
        "OutputItemType": "",
        "ReferenceSourceTarget": "ProjectReference",
        "FullPath": "/repo/estate/Contracts/Contracts.csproj",
        "RootDir": "/",
        "Filename": "Contracts",
        "Extension": ".csproj",
        "RelativeDir": "../Contracts/",
        "Directory": "repo/estate/Contracts/",
        "RecursiveDir": "",
        "ModifiedTime": "",
        "CreatedTime": "",
        "AccessedTime": "",
        "DefiningProjectFullPath": "/repo/estate/Gateway/Gateway.csproj",
        "DefiningProjectDirectory": "/repo/estate/Gateway/",
        "DefiningProjectName": "Gateway",
        "DefiningProjectExtension": ".csproj"
      }
    ]
  }
}
`;
const MSBUILD_REFUSED = "/corpus/DNN Platform/Admin Modules/Dnn.Modules.Console/Dnn.Modules.Console.csproj(153,3): error MSB4019: The imported project \"/usr/share/dotnet/sdk/10.0.404/Microsoft/VisualStudio/v18.0/WebApplications/Microsoft.WebApplication.targets\" was not found. Confirm that the expression in the Import declaration \"$(VSToolsPath)/WebApplications/Microsoft.WebApplication.targets\", which evaluated to \"/usr/share/dotnet/sdk/10.0.404/Microsoft/VisualStudio/v18.0/WebApplications/Microsoft.WebApplication.targets\", is correct, and that the file exists on disk.\n";

describe("MSBuild's answer for a project's references", () => {
  it("is read for the full path of every project it names", () => {
    expect(projectReferencesFrom("/repo/estate/Gateway/Gateway.csproj", { status: 0, stdout: MSBUILD_EVALUATED, stderr: "" })).toEqual([path.resolve("/repo/estate/Contracts/Contracts.csproj")]);
    expect(projectReferencesFrom("/repo/A.csproj", { status: 0, stdout: "{\n  \"Items\": {\n    \"ProjectReference\": []\n  }\n}\n", stderr: "" })).toEqual([]);
  });

  it("stops the oracle where MSBuild could not evaluate the project, naming it and MSBuild's reason, and never reads the file by a pattern instead", () => {
    expect(() => projectReferencesFrom("/corpus/Dnn.Modules.Console.csproj", { status: 1, stdout: "", stderr: MSBUILD_REFUSED })).toThrow(/^MSBuild could not evaluate \/corpus\/Dnn\.Modules\.Console\.csproj: .*error MSB4019: The imported project/u);
    expect(() => projectReferencesFrom("/repo/A.csproj", { status: 0, stdout: "not JSON", stderr: "" })).toThrow(/MSBuild could not evaluate \/repo\/A\.csproj: exit 0/u);
  });
});

describe("readProjects", () => {
  /** A stand-in for MSBuild's evaluation: the references each project file holds, by its full path. */
  const evaluation = (root: string, references: Record<string, string[]>) => (projectPath: string): string[] =>
    (references[path.relative(root, projectPath).split(path.sep).join("/")] ?? []).map((reference) => path.join(root, reference));

  it("reads a solution's projects and their project references", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-sln-"));
    try {
      fs.mkdirSync(path.join(root, "Contracts"));
      fs.mkdirSync(path.join(root, "Gateway"));
      fs.writeFileSync(path.join(root, "Contracts", "Contracts.csproj"), "<Project Sdk=\"Microsoft.NET.Sdk\"></Project>\n");
      fs.writeFileSync(path.join(root, "Gateway", "Gateway.csproj"), "<Project Sdk=\"Microsoft.NET.Sdk\"><ItemGroup><ProjectReference Include=\"../Contracts/Contracts.csproj\" /></ItemGroup></Project>\n");
      fs.writeFileSync(
        path.join(root, "Estate.sln"),
        [
          "Microsoft Visual Studio Solution File, Format Version 12.00",
          "Project(\"{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}\") = \"Gateway\", \"Gateway\\Gateway.csproj\", \"{11111111-1111-1111-1111-111111111111}\"",
          "EndProject",
          "Project(\"{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}\") = \"Contracts\", \"Contracts\\Contracts.csproj\", \"{22222222-2222-2222-2222-222222222222}\"",
          "EndProject",
          ""
        ].join("\n")
      );

      expect(readProjects(path.join(root, "Estate.sln"), evaluation(root, { "Gateway/Gateway.csproj": ["Contracts/Contracts.csproj"] }))).toEqual([
        { name: "Contracts", directory: "Contracts", references: [] },
        { name: "Gateway",   directory: "Gateway",   references: ["Contracts"] }
      ]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  // MSBuild's evaluation is the truth for a project's references since 2026-11-21: until then a pattern over the file's
  // text read a commented-out reference as real, agreeing with the reader it was meant to grade. The project file is
  // never read for its references here: a reference only its text holds is no reference.
  it("takes a project's references from the evaluation alone, not from the file's text", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-evaluation-"));
    try {
      fs.mkdirSync(path.join(root, "A"));
      fs.mkdirSync(path.join(root, "B"));
      fs.writeFileSync(path.join(root, "A", "A.csproj"), "<Project Sdk=\"Microsoft.NET.Sdk\"><ItemGroup><!-- <ProjectReference Include=\"../B/B.csproj\" /> --></ItemGroup></Project>\n");
      fs.writeFileSync(path.join(root, "B", "B.csproj"), "<Project Sdk=\"Microsoft.NET.Sdk\"></Project>\n");
      fs.writeFileSync(
        path.join(root, "Pair.sln"),
        [
          "Microsoft Visual Studio Solution File, Format Version 12.00",
          "Project(\"{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}\") = \"A\", \"A\\A.csproj\", \"{11111111-1111-1111-1111-111111111111}\"",
          "EndProject",
          "Project(\"{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}\") = \"B\", \"B\\B.csproj\", \"{22222222-2222-2222-2222-222222222222}\"",
          "EndProject",
          ""
        ].join("\n")
      );
      expect(readProjects(path.join(root, "Pair.sln"), evaluation(root, {}))).toEqual([
        { name: "A", directory: "A", references: [] },
        { name: "B", directory: "B", references: [] }
      ]);
      const refused = (projectPath: string): string[] => projectReferencesFrom(projectPath, { status: 1, stdout: "", stderr: MSBUILD_REFUSED });
      expect(() => readProjects(path.join(root, "Pair.sln"), refused)).toThrow(/MSBuild could not evaluate .*A\.csproj/u);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("treats a lone project file as one project at the root", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "oracle-csproj-"));
    try {
      fs.writeFileSync(path.join(root, "WebForms.csproj"), "<Project Sdk=\"Microsoft.NET.Sdk\"></Project>\n");
      expect(readProjects(path.join(root, "WebForms.csproj"), evaluation(root, {}))).toEqual([{ name: "WebForms", directory: ".", references: [] }]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
