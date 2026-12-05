import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { WorkspaceSymbolIndex } from "../coreTypes";
import { projectAdapter, projectKind } from "./project";

describe("projectAdapter", () => {
  let workspaceRoot: string;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "project-adapter-"));
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  it("publishes the project, links its project references, keeps the ones it cannot find by name, and lists package and assembly references", async () => {
    await fs.mkdir(path.join(workspaceRoot, "Gateway"), { recursive: true });
    await fs.mkdir(path.join(workspaceRoot, "Contracts"), { recursive: true });
    await fs.writeFile(path.join(workspaceRoot, "Contracts", "Contracts.csproj"), "<Project Sdk=\"Microsoft.NET.Sdk\"></Project>\n", "utf8");
    const projectPath = path.join(workspaceRoot, "Gateway", "Gateway.csproj");
    await fs.writeFile(projectPath, [
      "<Project Sdk=\"Microsoft.NET.Sdk\">",
      "  <PropertyGroup><TargetFramework>net48</TargetFramework></PropertyGroup>",
      "  <ItemGroup>",
      "    <Reference Include=\"System.Configuration\" />",
      "    <Reference Include=\"System.ServiceModel, Version=4.0.0.0, Culture=neutral\" />",
      "  </ItemGroup>",
      "  <ItemGroup>",
      "    <PackageReference Include=\"Microsoft.AspNet.WebApi.Core\" Version=\"5.3.0\" />",
      "    <PackageReference Include=\"Newtonsoft.Json\"><Version>13.0.3</Version></PackageReference>",
      "    <PackageReference Update=\"EntityFramework\" />",
      "  </ItemGroup>",
      "  <ItemGroup>",
      "    <ProjectReference Include=\"..\\Contracts\\Contracts.csproj\" />",
      "    <ProjectReference Include=\"../Missing/Missing.csproj\" />",
      "    <ProjectReference Include=\"..\\..\\Elsewhere\\Elsewhere.csproj\" />",
      "    <ProjectReference Include=\"../../Elsewhere/Elsewhere.csproj\" />",
      "  </ItemGroup>",
      "</Project>"
    ].join("\n"), "utf8");
    const symbolIndex: WorkspaceSymbolIndex = new Map([
      ["Estate.Contracts", [{ liveDocPath: "d", sourcePath: "Contracts/Contracts.csproj", anchor: "symbol-estatecontracts", kind: "library" }]]
    ]);

    const result = await projectAdapter.analyze({ absolutePath: projectPath, workspaceRoot, fileIndex: new Set(["Contracts/Contracts.csproj", "Gateway/Gateway.csproj"]), symbolIndex });

    expect(result?.symbols).toEqual([{ name: "Gateway", kind: "library", location: { line: 1, character: 1 } }]);
    expect(result?.dependencies).toEqual([
      { specifier: "Contracts/Contracts.csproj", resolvedPath: "Contracts/Contracts.csproj", symbols: ["Estate.Contracts"], kind: "import" },
      { specifier: "Elsewhere",                          symbols: [], kind: "import" },
      { specifier: "Missing",                            symbols: [], kind: "import" },
      { specifier: "EntityFramework",                    symbols: [], kind: "import" },
      { specifier: "Microsoft.AspNet.WebApi.Core@5.3.0", symbols: [], kind: "import" },
      { specifier: "Newtonsoft.Json@13.0.3",             symbols: [], kind: "import" },
      { specifier: "System.Configuration",               symbols: [], kind: "import" },
      { specifier: "System.ServiceModel",                symbols: [], kind: "import" }
    ]);
  });

  it("finds a project referenced in another case, as Windows does, links it in its own spelling, and keeps by name one of two that differ by case alone", async () => {
    await fs.mkdir(path.join(workspaceRoot, "Web"), { recursive: true });
    const projectPath = path.join(workspaceRoot, "Web", "Web.csproj");
    await fs.writeFile(projectPath, [
      "<Project>",
      "  <ItemGroup>",
      "    <ProjectReference Include=\"..\\mojoPortal.Data.pgSQL\\mojoPortal.Data.pgSQL.csproj\" />",
      "    <ProjectReference Include=\"..\\Twins\\Twins.csproj\" />",
      "  </ItemGroup>",
      "</Project>"
    ].join("\n"), "utf8");
    // The index stands for a Windows checkout; it is never asked of the disk, which on Linux tells case apart.
    const fileIndex = new Set(["Web/Web.csproj", "mojoPortal.Data.pgsql/mojoPortal.Data.pgSQL.csproj", "Twins/twins.csproj", "Twins/TWINS.csproj"]);

    const result = await projectAdapter.analyze({ absolutePath: projectPath, workspaceRoot, fileIndex });

    expect(result?.dependencies).toEqual([
      { specifier: "mojoPortal.Data.pgsql/mojoPortal.Data.pgSQL.csproj", resolvedPath: "mojoPortal.Data.pgsql/mojoPortal.Data.pgSQL.csproj", symbols: ["mojoPortal.Data.pgSQL"], kind: "import" },
      { specifier: "Twins", symbols: [], kind: "import" }
    ]);
  });

  // WebsitePanel's portal and its copies (Probes/shared-bin): the path names the file one project builds, or it does not.
  it("links an assembly reference whose HintPath names the file one project of the scan builds to that project, and says one whose path settles on none", async () => {
    const files: Record<string, string> = {
      "Trunk/Sources/Client/Client.csproj": "<Project><PropertyGroup><AssemblyName>WebsitePanel.EnterpriseServer.Client</AssemblyName><OutputPath>..\\..\\Bin\\</OutputPath></PropertyGroup></Project>",
      "Trunk/Sources/Base/Base.csproj": "<Project><PropertyGroup><AssemblyName>WebsitePanel.Providers.Base</AssemblyName><OutputPath>..\\..\\Bin\\</OutputPath></PropertyGroup></Project>",
      "Release/Sources/Client/Client.csproj": "<Project><PropertyGroup><AssemblyName>WebsitePanel.EnterpriseServer.Client</AssemblyName><OutputPath>..\\..\\Bin\\</OutputPath></PropertyGroup></Project>",
      "Trunk/Sources/Portal/Portal.csproj": [
        "<Project>",
        "  <ItemGroup>",
        "    <Reference Include=\"AjaxControlToolkit, Version=3.5.40412.0\"><HintPath>..\\..\\Lib\\AjaxControlToolkit.dll</HintPath></Reference>",
        "    <Reference Include=\"System.Web\" />",
        "    <Reference Include=\"WebsitePanel.EnterpriseServer.Client, Version=1.0.1.0\"><SpecificVersion>False</SpecificVersion><HintPath>..\\..\\Bin\\WebsitePanel.EnterpriseServer.Client.dll</HintPath></Reference>",
        "    <Reference Include=\"WebsitePanel.Providers.Base\"><HintPath>..\\Server\\bin\\WebsitePanel.Providers.Base.dll</HintPath></Reference>",
        "  </ItemGroup>",
        "</Project>"
      ].join("\n")
    };
    for (const [relative, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, relative)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, relative), content, "utf8");
    }
    const symbolIndex: WorkspaceSymbolIndex = new Map([
      ["WebsitePanel.EnterpriseServer.Client", [
        { liveDocPath: "d", sourcePath: "Trunk/Sources/Client/Client.csproj", anchor: "a", kind: "library" },
        { liveDocPath: "e", sourcePath: "Release/Sources/Client/Client.csproj", anchor: "a", kind: "library" }
      ]]
    ]);

    const result = await projectAdapter.analyze({ absolutePath: path.join(workspaceRoot, "Trunk/Sources/Portal/Portal.csproj"), workspaceRoot, fileIndex: new Set(Object.keys(files)), symbolIndex });

    expect(result?.dependencies).toEqual([
      { specifier: "Trunk/Sources/Client/Client.csproj", resolvedPath: "Trunk/Sources/Client/Client.csproj", symbols: ["WebsitePanel.EnterpriseServer.Client"], kind: "import" },
      { specifier: "AjaxControlToolkit",          symbols: [], kind: "import" },
      { specifier: "System.Web",                  symbols: [], kind: "import" },
      { specifier: "WebsitePanel.Providers.Base", symbols: [], kind: "import" }
    ]);
    expect(result?.notices).toEqual([{
      reason: "assembly references whose HintPath names no one project's build, of an assembly a project of the scan builds, left unlinked",
      subject: "WebsitePanel.Providers.Base (..\\Server\\bin\\WebsitePanel.Providers.Base.dll)",
      // The HintPath as written, for the rule that never names a path the scan left out (2026-12-04).
      path: "..\\Server\\bin\\WebsitePanel.Providers.Base.dll"
    }]);
  });

  // The review of 2026-12-04: a project whose output the text does not place still builds a file of its name.
  it("says a reference to an assembly a project of the scan builds where it cannot place that project's output, and does not take it for a vendor's", async () => {
    const files: Record<string, string> = {
      "Dir/Dir.csproj": "<Project><PropertyGroup><OutputPath>$(SolutionDir)Bin\\</OutputPath></PropertyGroup></Project>",
      "Sdk/Sdk.csproj": "<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><TargetFramework>net48</TargetFramework></PropertyGroup></Project>",
      "App/App.csproj": "<Project><ItemGroup><Reference Include=\"Dir\"><HintPath>..\\Bin\\Dir.dll</HintPath></Reference><Reference Include=\"Sdk\"><HintPath>..\\Sdk\\bin\\Debug\\net48\\Sdk.dll</HintPath></Reference></ItemGroup></Project>"
    };
    for (const [relative, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, relative)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, relative), content, "utf8");
    }
    const result = await projectAdapter.analyze({ absolutePath: path.join(workspaceRoot, "App/App.csproj"), workspaceRoot, fileIndex: new Set(Object.keys(files)) });
    expect(result?.notices?.map((notice) => notice.subject)).toEqual(["Dir (..\\Bin\\Dir.dll)", "Sdk (..\\Sdk\\bin\\Debug\\net48\\Sdk.dll)"]);
  });

  it("says a reference into a folder where a project with an unread AssemblyName builds, without blaming unrelated vendor folders", async () => {
    const files: Record<string, string> = {
      "Dynamic/Dynamic.csproj": "<Project><PropertyGroup><AssemblyName>$(RootNamespace)</AssemblyName><OutputPath>..\\Bin\\</OutputPath></PropertyGroup></Project>",
      "App/App.csproj": "<Project><ItemGroup><Reference Include=\"Core\"><HintPath>..\\Bin\\Core.dll</HintPath></Reference><Reference Include=\"Vendor\"><HintPath>..\\Lib\\Vendor.dll</HintPath></Reference></ItemGroup></Project>"
    };
    for (const [relative, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, relative)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, relative), content, "utf8");
    }
    const result = await projectAdapter.analyze({ absolutePath: path.join(workspaceRoot, "App/App.csproj"), workspaceRoot, fileIndex: new Set(Object.keys(files)) });
    expect(result?.notices?.map((notice) => notice.subject)).toEqual(["Core (..\\Bin\\Core.dll)"]);
  });

  // Independent adversarial review (2026-12-05): `<Reference Update="Lib">` has no Include and must not emit a malformed empty-name notice.
  it("ignores Reference Update items without Include rather than emitting an empty-name notice", async () => {
    const files: Record<string, string> = {
      "Lib/Lib.csproj": "<Project><PropertyGroup><OutputPath>..\\Bin\\</OutputPath></PropertyGroup></Project>",
      "App/App.csproj": "<Project><ItemGroup><Reference Update=\"Lib\"><HintPath>..\\Bin\\Lib.dll</HintPath></Reference></ItemGroup></Project>"
    };
    for (const [relative, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot, relative)), { recursive: true });
      await fs.writeFile(path.join(workspaceRoot, relative), content, "utf8");
    }
    const result = await projectAdapter.analyze({ absolutePath: path.join(workspaceRoot, "App/App.csproj"), workspaceRoot, fileIndex: new Set(Object.keys(files)) });
    expect(result?.notices).toBeUndefined();
  });

  it("names a project by the last AssemblyName it writes, as MSBuild takes it, attributes and all", async () => {
    const projectPath = path.join(workspaceRoot, "Lib.csproj");
    await fs.writeFile(projectPath, "<Project><PropertyGroup><AssemblyName>Old</AssemblyName></PropertyGroup><PropertyGroup><AssemblyName Condition=\" '$(X)' == '' \">Lib.Core</AssemblyName><OutputType>Exe</OutputType></PropertyGroup></Project>\n", "utf8");
    const result = await projectAdapter.analyze({ absolutePath: projectPath, workspaceRoot });
    expect(result?.symbols).toEqual([{ name: "Lib.Core", kind: "program", location: { line: 1, character: 1 } }]);
  });

  // An XML comment is no element: MSBuild (`dotnet msbuild -getItem`) reads none of these, and until 2026-11-21 the
  // reader read every one of them as real (the review of the readers' joining).
  it("reads nothing a comment holds: no project, package or assembly reference, and no kind, name or output type", async () => {
    await fs.mkdir(path.join(workspaceRoot, "A"), { recursive: true });
    await fs.mkdir(path.join(workspaceRoot, "B"), { recursive: true });
    await fs.writeFile(path.join(workspaceRoot, "B", "B.csproj"), "<Project Sdk=\"Microsoft.NET.Sdk\"></Project>\n", "utf8");
    const projectPath = path.join(workspaceRoot, "A", "A.csproj");
    await fs.writeFile(projectPath, [
      "<Project Sdk=\"Microsoft.NET.Sdk\">",
      "  <!-- <PropertyGroup><OutputType>Exe</OutputType><AssemblyName>Old.Name</AssemblyName></PropertyGroup> -->",
      "  <ItemGroup>",
      "    <!-- <ProjectReference Include=\"../B/B.csproj\" /> -->",
      "    <!--",
      "    <PackageReference Include=\"Newtonsoft.Json\" Version=\"13.0.3\" />",
      "    <Reference Include=\"System.Web\" />",
      "    -->",
      "  </ItemGroup>",
      "</Project>"
    ].join("\n"), "utf8");
    const result = await projectAdapter.analyze({ absolutePath: projectPath, workspaceRoot, fileIndex: new Set(["A/A.csproj", "B/B.csproj"]) });
    expect(result?.symbols).toEqual([{ name: "A", kind: "library", location: { line: 1, character: 1 } }]);
    expect(result?.dependencies).toEqual([]);
    expect(projectKind("<Project><!-- <PropertyGroup><ProjectTypeGuids>{349C5851-65DF-11DA-9384-00065B846F21}</ProjectTypeGuids></PropertyGroup> --></Project>")).toBe("library");
  });

  it("tells a web application and a program from a library, and takes the assembly name when given", async () => {
    expect(projectKind("<Project Sdk=\"Microsoft.NET.Sdk.Web\"></Project>")).toBe("web");
    expect(projectKind("<Project><PropertyGroup><ProjectTypeGuids>{349C5851-65DF-11DA-9384-00065B846F21};{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}</ProjectTypeGuids></PropertyGroup></Project>")).toBe("web");
    expect(projectKind("<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><OutputType>Exe</OutputType></PropertyGroup></Project>")).toBe("program");
    expect(projectKind("<Project Sdk=\"Microsoft.NET.Sdk\"></Project>")).toBe("library");

    const projectPath = path.join(workspaceRoot, "Tool.csproj");
    await fs.writeFile(projectPath, "<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><OutputType>WinExe</OutputType><AssemblyName>Estate.Tool</AssemblyName></PropertyGroup></Project>\n", "utf8");
    const result = await projectAdapter.analyze({ absolutePath: projectPath, workspaceRoot });
    expect(result?.symbols).toEqual([{ name: "Estate.Tool", kind: "program", location: { line: 1, character: 1 } }]);
  });
});
