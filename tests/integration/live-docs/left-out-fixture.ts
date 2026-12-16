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
  "CanarySigma"
];

/**
 * The names left-out files declare, which kept code names in its own words: each is expected in the kept file's doc,
 * at the place given, as the limit of the promise (a type in a signature, a procedure called by name).
 */
export const DECLARED_NAMES: ReadonlyArray<{ name: string; doc: string; where: string }> = [
  { name: "DeclaredAlpha", doc: "App/Default.aspx.cs", where: "the return type of a kept method" },
  { name: "DeclaredIota", doc: "App/schema.sql", where: "a procedure a kept script calls" },
  { name: "DeclaredLambda", doc: "App/main.ts", where: "the return type of a kept function" },
  { name: "DeclaredSigma", doc: "App/main.ts", where: "the parameter type that tells one kept overload from another" }
];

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
  "App/CanaryMu.gen.ts": "export const mu = 1;\n",
  "App/CanaryOmicron.designer.cs": "namespace Site\r\n{\r\n    public partial class Default { }\r\n}\r\n",
  "zzsecret/CanaryPi.ts": "export const pi = 3;\n",
  "ZZCaseFold/CanaryKappa.ps1": "function Get-Kappa { 'kappa' }\r\n",
  "ZZCaseFold/CanaryXi.txt": "xi\r\n",
  "ZZCaseFold/CanaryRho.config": "<connectionStrings />\r\n"
};

/** Writes the fixture into `folder` (made if absent): the kept files and the left-out ones. */
export function writeLeftOutFixture(folder: string): void {
  for (const [relative, text] of Object.entries({ ...KEPT_FILES, ...LEFT_OUT_FILES })) {
    const at = path.join(folder, ...relative.split("/"));
    fs.mkdirSync(path.dirname(at), { recursive: true });
    fs.writeFileSync(at, text, "utf8");
  }
}
