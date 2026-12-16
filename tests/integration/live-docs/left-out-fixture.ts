/**
 * A made folder, shaped like the code the tool is shown on, in which every file and folder the leave-out list leaves out
 * bears a name found nowhere else, and the kept files name them in every way their languages can: the oracle that no
 * path a person left out of a scan is written or shown anywhere the scan writes (the owner, 2026-12-03: "if it was
 * deliberately excluded, we shouldn't even include its name").
 *
 * @remarks
 * Shared by the command line's case (`left-out-names.test.ts`) and the scanning page's, so that both search one
 * folder's output for one set of names. It does not grow: a new way of naming a path is a new kept line here and a
 * new planted name below, never a second fixture.
 *
 * - **Planted path names** ({@link PLANTED_PATH_NAMES}): the names of the folders and files the list leaves out. None
 *   may appear in any byte the scan writes or prints, in any case.
 * - **Declared names** ({@link DECLARED_NAMES}): the names a left-out file declares (a class, a procedure), which kept
 *   code still names in its own signatures and calls. The promise is about paths; these are expected to be found, each
 *   where it stands, so that a later reader takes them for the limit they are and not for a leak.
 * - **A broken reference the list cannot match** ({@link STILL_NAMED}) is named as written, as before.
 * - **Known faults** ({@link KNOWN_FAULTS}): the ways of naming a left-out path that a part of the scan does not yet
 *   withhold, each a few files scanned apart, so that the folder above stays one whose every byte is clean.
 *
 * @module
 */
import * as fs from "node:fs";
import * as path from "node:path";

/**
 * The leave-out list, one line of each kind: a folder left out whole; two file patterns; a pattern with a `!` line
 * beneath it; and a folder named in another case than the disk's, for a list that matches without regard to case.
 */
export const LEAVE_OUT_LIST = [
  "# a folder left out whole",
  "zzleftout/",
  "# file patterns",
  "*.gen.ts",
  "*.designer.cs",
  "# a pattern, and a ! line beneath it",
  "zzsecret/*",
  "!zzsecret/Kept.ts",
  "# a folder named in another case than the disk's",
  "zzcasefold/",
  ""
].join("\n");

/** The names of what the list leaves out: none may appear, in any case, in anything the scan writes or prints. */
export const PLANTED_PATH_NAMES: readonly string[] = [
  "zzleftout",
  "zzcasefold",
  "CanaryAlpha",
  "CanaryBeta",
  "CanaryGamma",
  "CanaryDelta",
  "CanaryEpsilon",
  "CanaryZeta",
  "CanaryEta",
  "CanaryTheta",
  "CanaryIota",
  "CanaryKappa",
  "CanaryLambda",
  "CanaryMu",
  "CanaryNu",
  "CanaryXi",
  "CanaryOmicron",
  "CanaryPi",
  "CanaryRho",
  "CanarySigma",
  "CanaryUpsilon",
  "CanaryChi"
];

/**
 * The names left-out files declare, which kept code names in its own words: each is expected in the kept file's doc,
 * at the place given, as the limit of the promise (a type in a signature, a procedure called by name).
 */
export const DECLARED_NAMES: ReadonlyArray<{ name: string; doc: string; where: string }> = [
  { name: "DeclaredAlpha", doc: "App/Default.aspx.cs", where: "the return type of a kept method" },
  { name: "DeclaredIota", doc: "App/schema.sql", where: "a procedure a kept script calls" },
  { name: "DeclaredLambda", doc: "App/main.ts", where: "the return type of a kept function" },
  { name: "DeclaredSigma", doc: "App/main.ts", where: "the parameter type that tells one kept overload from another" },
  // The per-reader canaries of 2026-12-16: a type written with the names in front of it. What is kept is the last name,
  // which kept code itself writes; the names in front never are.
  { name: "DeclaredUpsilon", doc: "App/members.cpp", where: "the parameter type of one of several kept C++ functions of a name, written with its namespace, and the class a kept member is defined for" }
];

/** One row of a kept file as the scan keeps it: its name as written, what holds it, its reduced parameter list. */
export interface RowFact { name: string; holder: string | null; parameters: string | null }

/**
 * What each reader keeps of the canary files' rows that share a name: the reduced parameter list and the holder, by
 * file and then by row in the file's order (`null` where a row has none). Exact, so that a reader which began to keep
 * anything written in front of a name would fail here even where that is no planted name.
 */
export const ROW_FACTS: Readonly<Record<string, readonly RowFact[]>> = {
  "App/members.cpp": [
    { name: "load", holder: null, parameters: "(DeclaredUpsilon)" },
    { name: "load", holder: null, parameters: "(const DeclaredUpsilon*,int)" },
    { name: "load", holder: null, parameters: "(int)" },
    { name: "run", holder: "DeclaredUpsilon", parameters: "()" },
    { name: "run", holder: "Other", parameters: "()" }
  ],
  "App/main.ts": [
    { name: "load", holder: null, parameters: "(DeclaredSigma)" },
    { name: "load", holder: null, parameters: "(string,number)" },
    { name: "load", holder: null, parameters: "(unknown,_?)" }
  ]
};

/** A reference to a path where no file is and no line of the list could match: named as written, as before. */
export const STILL_NAMED = "nowhere/StillNamed";

/** The kept files, by path; every one names left-out paths in the ways its language can. */
export const KEPT_FILES: Readonly<Record<string, string>> = {
  "App/Site.csproj": [
    "<Project ToolsVersion=\"15.0\" xmlns=\"http://schemas.microsoft.com/developer/msbuild/2003\">",
    "  <PropertyGroup>",
    "    <OutputType>Library</OutputType>",
    "    <AssemblyName>Site</AssemblyName>",
    "  </PropertyGroup>",
    "  <ItemGroup>",
    "    <Compile Include=\"Default.aspx.cs\">",
    "      <DependentUpon>Default.aspx</DependentUpon>",
    "    </Compile>",
    "    <Compile Include=\"..\\zzleftout\\CanaryAlpha.cs\" />",
    "    <Compile Include=\"CanaryOmicron.designer.cs\">",
    "      <DependentUpon>Default.aspx</DependentUpon>",
    "    </Compile>",
    "    <Content Include=\"Default.aspx\" />",
    "    <Content Include=\"..\\zzleftout\\CanaryBeta.aspx\" />",
    "    <Content Include=\"Web.config\" />",
    "    <None Include=\"..\\ZZCASEFOLD\\CanaryXi.txt\" />",
    "  </ItemGroup>",
    "</Project>",
    ""
  ].join("\r\n"),
  "App/Default.aspx": [
    "<%@ Page Language=\"C#\" AutoEventWireup=\"true\" CodeBehind=\"Default.aspx.cs\" Inherits=\"Site.Default\" MasterPageFile=\"~/zzleftout/CanaryDelta.master\" %>",
    "<%@ Register Src=\"~/zzleftout/CanaryEpsilon.ascx\" TagPrefix=\"uc\" TagName=\"Eps\" %>",
    "<%@ Register Src=\"../zzleftout/CanaryNu.ascx\" TagPrefix=\"uc\" TagName=\"Nu\" %>",
    "<asp:Content ID=\"Body\" ContentPlaceHolderID=\"Main\" runat=\"server\">",
    "  <uc:Eps runat=\"server\" />",
    "  <uc:Nu runat=\"server\" />",
    "</asp:Content>",
    ""
  ].join("\r\n"),
  "App/Default.aspx.cs": [
    "namespace Site",
    "{",
    "    public partial class Default : System.Web.UI.Page",
    "    {",
    "        public DeclaredAlpha Make()",
    "        {",
    "            return new DeclaredAlpha();",
    "        }",
    "    }",
    "}",
    ""
  ].join("\r\n"),
  "App/Other.aspx": [
    "<%@ Page Language=\"C#\" CodeBehind=\"../zzleftout/CanaryGamma.aspx.cs\" Inherits=\"Site.Other\" %>",
    "<p>Other</p>",
    ""
  ].join("\r\n"),
  "App/Web.config": [
    "<?xml version=\"1.0\" encoding=\"utf-8\"?>",
    "<configuration>",
    "  <appSettings file=\"..\\zzleftout\\CanaryTheta.config\" />",
    "  <connectionStrings configSource=\"zzcasefold\\CanaryRho.config\" />",
    "</configuration>",
    ""
  ].join("\r\n"),
  "App/Main.ps1": [
    ". \"$PSScriptRoot\\..\\zzleftout\\CanaryZeta.ps1\"",
    ". $PSScriptRoot\\..\\zzCASEfold\\CanaryKappa.ps1",
    "Import-Module \"$PSScriptRoot\\..\\zzleftout\\CanaryEta.psm1\"",
    "function Invoke-Main {",
    "    Write-Output 'main'",
    "}",
    ""
  ].join("\r\n"),
  "App/schema.sql": [
    ":r ..\\zzleftout\\CanaryIota.sql",
    "GO",
    "CREATE PROCEDURE dbo.KeptCaller",
    "AS",
    "BEGIN",
    "    EXEC dbo.DeclaredIota;",
    "END",
    "GO",
    ""
  ].join("\r\n"),
  "App/main.ts": [
    "import { key } from \"../zzleftout/CanaryLambda\";",
    "import type { DeclaredLambda } from \"../zzleftout/CanaryLambda\";",
    "import \"./CanaryMu.gen\";",
    "import { pi } from \"../zzsecret/CanaryPi\";",
    "import { kept } from \"../zzsecret/Kept\";",
    "import { lost } from \"./nowhere/StillNamed\";",
    "export * from \"../zzleftout/CanaryLambda.js\";",
    "",
    "export function make(): DeclaredLambda {",
    "  return { key, pi, kept, lost } as unknown as DeclaredLambda;",
    "}",
    "",
    // Two overloads told apart by a type written with its module's path (added 2026-12-16, when a row that shares a
    // name began to keep its parameter types): the type's name is kept, the path it is written with never is.
    "export function load(source: import(\"../zzleftout/CanarySigma\").DeclaredSigma): void;",
    "export function load(source: string, retries: number): void;",
    "export function load(source: unknown, retries = 3): void {",
    "  void source;",
    "  void retries;",
    "}",
    ""
  ].join("\n"),
  "App/settings.json": [
    "{",
    "  \"template\": \"../zzleftout/CanaryLambda.ts\",",
    "  \"$schema\": \"./CanaryMu.gen.ts\"",
    "}",
    ""
  ].join("\n"),
  // The per-reader canaries of 2026-12-16, beside the TypeScript overloads above: rows of one name told apart by a
  // parameter list or by what holds them, each written with the names that lead to it, and those names spell the
  // left-out folder. The readers whose canary is not clean are in {@link KNOWN_FAULTS}.
  "App/members.cpp": [
    "#include \"../zzleftout/CanaryUpsilon.hpp\"",
    "",
    "void load(zzleftout::DeclaredUpsilon source);",
    "void load(const zzleftout::DeclaredUpsilon* sources, int retries);",
    "void load(int source);",
    "",
    "void DeclaredUpsilon::run() {}",
    "void Other::run() {}",
    ""
  ].join("\n"),
  // A TypeScript function inside a namespace is no row today, so nothing of it is kept; the file stands here for the
  // day its reader reads one, when the import its parameter is written with must still not be kept.
  "App/holders.ts": [
    "export namespace First {",
    "  export function run(source: import(\"../zzleftout/CanaryChi\").DeclaredChi): void { void source; }",
    "}",
    "export namespace Second {",
    "  export function run(source: string): void { void source; }",
    "}",
    ""
  ].join("\n"),
  "zzsecret/Kept.ts": "export const kept = 1;\n"
};

/** The files the list leaves out, by path: each declares something, so that a scan that read one would show it. */
export const LEFT_OUT_FILES: Readonly<Record<string, string>> = {
  "zzleftout/CanaryAlpha.cs": "namespace Site\r\n{\r\n    public class DeclaredAlpha { }\r\n}\r\n",
  "zzleftout/CanaryBeta.aspx": "<%@ Page Language=\"C#\" %>\r\n",
  "zzleftout/CanaryGamma.aspx.cs": "namespace Site\r\n{\r\n    public partial class Other { }\r\n}\r\n",
  "zzleftout/CanaryDelta.master": "<%@ Master Language=\"C#\" %>\r\n<asp:ContentPlaceHolder ID=\"Main\" runat=\"server\" />\r\n",
  "zzleftout/CanaryEpsilon.ascx": "<%@ Control Language=\"C#\" %>\r\n",
  "zzleftout/CanaryNu.ascx": "<%@ Control Language=\"C#\" %>\r\n",
  "zzleftout/CanaryZeta.ps1": "function Get-Zeta { 'zeta' }\r\n",
  "zzleftout/CanaryEta.psm1": "function Get-Eta { 'eta' }\r\nExport-ModuleMember -Function Get-Eta\r\n",
  "zzleftout/CanaryTheta.config": "<appSettings />\r\n",
  "zzleftout/CanaryIota.sql": "CREATE PROCEDURE dbo.DeclaredIota\r\nAS\r\nSELECT 1;\r\nGO\r\n",
  "zzleftout/CanaryLambda.ts": "export const key = 1;\nexport interface DeclaredLambda { key: number }\n",
  "zzleftout/CanarySigma.ts": "export interface DeclaredSigma { key: number }\n",
  "zzleftout/CanaryUpsilon.hpp": "namespace zzleftout {\nclass DeclaredUpsilon { public: void run(); };\n}\n",
  "zzleftout/CanaryChi.ts": "export interface DeclaredChi { key: number }\n",
  "App/CanaryMu.gen.ts": "export const mu = 1;\n",
  "App/CanaryOmicron.designer.cs": "namespace Site\r\n{\r\n    public partial class Default { }\r\n}\r\n",
  "zzsecret/CanaryPi.ts": "export const pi = 3;\n",
  "ZZCaseFold/CanaryKappa.ps1": "function Get-Kappa { 'kappa' }\r\n",
  "ZZCaseFold/CanaryXi.txt": "xi\r\n",
  "ZZCaseFold/CanaryRho.config": "<connectionStrings />\r\n"
};

/**
 * Known faults, found on 2026-12-16 by the per-reader canaries: a part of the scan that today writes a name spelling a
 * left-out path. In these languages a package, a module or a namespace is a folder or a file by rule (Java, Python,
 * Rust) or by habit (C#, C++, Ruby), and its name is the path with other marks between the parts. The scan withholds a
 * path written as a path (an import of `../zzleftout/x`); it does not resolve one written with dots or colons to the
 * file, so it cannot know to withhold it. Each fault is a few files of its own, scanned apart with the same list, and
 * held by a test expected to fail until the part is mended (`left-out-names.test.ts`): the day it is mended that test
 * fails, and the case moves into {@link KEPT_FILES}.
 */
export const KNOWN_FAULTS: ReadonlyArray<{
  /** The part at fault, as the test's title names it. */
  part: string;
  fault: string;
  /** Where the name is found: in the scan and what is made from it, or only in the cache the scan keeps beside itself. */
  shows: "the scan" | "the cache";
  /** The names of the fault's own left-out files, searched for beside {@link PLANTED_PATH_NAMES}. */
  planted: readonly string[];
  kept: Readonly<Record<string, string>>;
  leftOut: Readonly<Record<string, string>>;
  /** The rows sharing a name that the scan keeps rightly even so, by kept file. */
  rows?: Readonly<Record<string, readonly RowFact[]>>;
}> = [
  {
    part: "the scan's local cache of what each file reads as",
    fault: "keeps the names a kept C# or Rust file writes in front of a type, though the scan itself keeps none of them",
    shows: "the cache",
    planted: ["CanaryPhi", "canary_psi"],
    kept: {
      "App/Loaders.cs": [
        "namespace Site",
        "{",
        "    public class Loaders",
        "    {",
        "        public void Load(Site.zzleftout.DeclaredPhi source) { }",
        "        public void Load(global::Site.zzleftout.DeclaredPhi[] sources, int retries) { }",
        "        public void Load(string source) { }",
        "        public class First { public void Run() { } }",
        "        public class Second { public void Run() { } }",
        "    }",
        "}",
        ""
      ].join("\r\n"),
      "App/holders.rs": [
        "pub struct Other;",
        "",
        "impl crate::zzleftout::canary_psi::DeclaredPsi {",
        "    pub fn load(&self) {}",
        "}",
        "",
        "impl Other {",
        "    pub fn load(&self) {}",
        "}",
        ""
      ].join("\n")
    },
    leftOut: {
      "zzleftout/CanaryPhi.cs": "namespace Site.zzleftout\r\n{\r\n    public class DeclaredPhi { }\r\n}\r\n",
      "zzleftout/canary_psi.rs": "pub struct DeclaredPsi;\n"
    },
    rows: {
      "App/Loaders.cs": [
        { name: "Load", holder: "Loaders", parameters: "(DeclaredPhi)" },
        { name: "Load", holder: "Loaders", parameters: "(DeclaredPhi[],int)" },
        { name: "Load", holder: "Loaders", parameters: "(string)" },
        { name: "Run", holder: "Loaders.First", parameters: "()" },
        { name: "Run", holder: "Loaders.Second", parameters: "()" }
      ],
      "App/holders.rs": [
        { name: "load", holder: "DeclaredPsi", parameters: null },
        { name: "load", holder: "Other", parameters: null }
      ]
    }
  },
  {
    part: "the C# reader",
    fault: "keeps the namespace a `using` line names as a connection's name",
    shows: "the scan",
    planted: ["CanaryDigamma"],
    kept: {
      "App/Usings.cs": [
        "using Site.zzleftout;",
        "",
        "namespace Site",
        "{",
        "    public class Usings { public DeclaredDigamma Make() { return new DeclaredDigamma(); } }",
        "}",
        ""
      ].join("\r\n")
    },
    leftOut: { "zzleftout/CanaryDigamma.cs": "namespace Site.zzleftout\r\n{\r\n    public class DeclaredDigamma { }\r\n}\r\n" }
  },
  {
    part: "the Java reader",
    fault: "keeps a package's name where kept code writes it: in an import, and in a type written in full in a signature (Parameters, Returns, Extends)",
    shows: "the scan",
    planted: ["CanaryTau"],
    kept: {
      "com/acme/app/Loader.java": [
        "package com.acme.app;",
        "",
        "import com.acme.zzleftout.DeclaredTau;",
        "",
        "public class Loader extends com.acme.zzleftout.DeclaredTau {",
        "    public void load(com.acme.zzleftout.DeclaredTau source) { }",
        "    public void load(java.util.List<com.acme.zzleftout.DeclaredTau> sources, int retries) { }",
        "    public void load(String source) { }",
        "    public static class First { public void run() { } }",
        "    public static class Second { public void run() { } }",
        "}",
        ""
      ].join("\n")
    },
    leftOut: { "com/acme/zzleftout/CanaryTau.java": "package com.acme.zzleftout;\n\nclass DeclaredTau { }\n" },
    // The two facts a row of a shared name keeps are right even so: the fault is in the lines beside them.
    rows: {
      "com/acme/app/Loader.java": [
        { name: "load", holder: "Loader", parameters: "(DeclaredTau)" },
        { name: "load", holder: "Loader", parameters: "(List<DeclaredTau>,int)" },
        { name: "load", holder: "Loader", parameters: "(String)" },
        { name: "run", holder: "Loader.First", parameters: "()" },
        { name: "run", holder: "Loader.Second", parameters: "()" }
      ]
    }
  },
  {
    part: "the Python reader",
    fault: "keeps a module's dotted path, its folder and its file, in an import's line and in a type written as text",
    shows: "the scan",
    planted: ["canary_omega"],
    kept: {
      "App/imports.py": [
        "from zzleftout.canary_omega import DeclaredOmega",
        "",
        "",
        "def make() -> \"zzleftout.canary_omega.DeclaredOmega\":",
        "    return DeclaredOmega()",
        ""
      ].join("\n")
    },
    leftOut: { "zzleftout/canary_omega.py": "class DeclaredOmega:\n    pass\n" }
  },
  {
    part: "the C++ reader",
    fault: "keeps the namespace written in front of the class a member is defined for, as part of what holds the row",
    shows: "the scan",
    planted: ["CanaryKoppa"],
    kept: {
      "App/qualified.cpp": [
        "void zzleftout::DeclaredKoppa::run() {}",
        "void Other::run() {}",
        ""
      ].join("\n")
    },
    leftOut: { "zzleftout/CanaryKoppa.hpp": "namespace zzleftout {\nclass DeclaredKoppa { public: void run(); };\n}\n" }
  },
  {
    part: "the Ruby reader",
    fault: "keeps the module written in front of a class's name, in the class's own row and as what holds its methods",
    shows: "the scan",
    planted: ["canary_sampi"],
    kept: {
      "App/holders.rb": [
        "class Zzleftout::DeclaredSampi",
        "  def load; end",
        "end",
        "",
        "class Other",
        "  def load; end",
        "end",
        ""
      ].join("\n")
    },
    leftOut: { "zzleftout/canary_sampi.rb": "module Zzleftout\n  class DeclaredSampi; end\nend\n" }
  }
];

function write(folder: string, files: Readonly<Record<string, string>>): void {
  for (const [relative, text] of Object.entries(files)) {
    const at = path.join(folder, ...relative.split("/"));
    fs.mkdirSync(path.dirname(at), { recursive: true });
    fs.writeFileSync(at, text, "utf8");
  }
}

/** Writes the fixture into `folder` (made if absent): the kept files and the left-out ones. */
export function writeLeftOutFixture(folder: string): void {
  write(folder, { ...KEPT_FILES, ...LEFT_OUT_FILES });
}

/** Writes one known fault's files into `folder` (made if absent), and nothing else: it is scanned apart. */
export function writeKnownFault(folder: string, fault: (typeof KNOWN_FAULTS)[number]): void {
  write(folder, { ...fault.kept, ...fault.leftOut });
}
