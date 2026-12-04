import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { solutionIndex } from "./dotnetSolutions";

/** A `.sln` line listing a project, as Visual Studio writes one. */
const listed = (name: string, written: string, type = "FAE04EC0-301F-11D3-BF4B-00C04F79EFBC") => [
  `Project("{${type}}") = "${name}", "${written}", "{00000000-0000-0000-0000-000000000000}"`,
  "EndProject"
];

describe("solutionIndex: one reading of a solution file for every reader", () => {
  let workspaceRoot: string;
  let written: Set<string>;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "solutions-"));
    written = new Set();
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  async function write(relativePath: string, lines: string[] = []): Promise<void> {
    const absolutePath = path.join(workspaceRoot, relativePath);
    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, `${lines.join("\n")}\n`, "utf8");
    written.add(relativePath);
  }

  const names = (solutions: ReadonlyArray<{ file: string }>) => solutions.map((solution) => solution.file);

  it("gives a file the solutions that list its project, two solutions side by side in one folder telling their projects apart", async () => {
    // WebsitePanel's trunk keeps its solutions side by side in `Sources/`, each listing some of the folder's projects.
    await write("Sources/WebsitePanel.EnterpriseServer.sln", [...listed("Server", "WebsitePanel.EnterpriseServer\\WebsitePanel.EnterpriseServer.csproj"), ...listed("Client", "WebsitePanel.EnterpriseServer.Client\\WebsitePanel.EnterpriseServer.Client.csproj")]);
    await write("Sources/WebsitePanel.WebPortal.sln", [...listed("Portal", "WebsitePanel.WebPortal\\WebsitePanel.WebPortal.csproj")]);
    await write("Sources/WebsitePanel.EnterpriseServer/WebsitePanel.EnterpriseServer.csproj");
    await write("Sources/WebsitePanel.EnterpriseServer/esPackages.asmx.cs");
    await write("Sources/WebsitePanel.EnterpriseServer.Client/WebsitePanel.EnterpriseServer.Client.csproj");
    await write("Sources/WebsitePanel.EnterpriseServer.Client/PackagesProxy.cs");
    await write("Sources/WebsitePanel.WebPortal/WebsitePanel.WebPortal.csproj");
    await write("Sources/WebsitePanel.WebPortal/Code/ES.cs");
    const index = await solutionIndex(workspaceRoot, written);

    expect(names(index.solutionsOf("Sources/WebsitePanel.EnterpriseServer.Client/PackagesProxy.cs"))).toEqual(["Sources/WebsitePanel.EnterpriseServer.sln"]);
    expect(index.shareSolution("Sources/WebsitePanel.EnterpriseServer.Client/PackagesProxy.cs", "Sources/WebsitePanel.EnterpriseServer/esPackages.asmx.cs")).toBe(true);
    expect(index.shareSolution("Sources/WebsitePanel.WebPortal/Code/ES.cs", "Sources/WebsitePanel.EnterpriseServer/esPackages.asmx.cs")).toBe(false);
    expect(index.projectOf("Sources/WebsitePanel.WebPortal/Code/ES.cs")).toBe("Sources/WebsitePanel.WebPortal");
  });

  it("reads a project of any kind a solution lists, a Web Site listed by its folder, `.slnx`, and a path in another case", async () => {
    await write("Shop.slnx", ["<Solution>", "  <Folder Name=\"/db/\">", "    <Project Path=\"Database/Shop.Database.sqlproj\" />", "  </Folder>", "  <Project Path=\"web/shop.csproj\" />", "  <!-- <Project Path=\"Old/Old.csproj\" /> -->", "</Solution>"]);
    await write("Database/Shop.Database.sqlproj");
    await write("Database/dbo/Tables/Orders.sql");
    await write("Web/Shop.csproj");
    await write("Web/Orders.asmx.cs");
    await write("Old/Old.csproj");
    await write("Old/Old.cs");
    await write("Site.sln", [...listed("Site", "Site\\", "E24C65DC-7377-472B-9ABA-BC803B73C61A")]);
    await write("Site/App_Code/Generated.cs");
    const index = await solutionIndex(workspaceRoot, written);

    expect(index.solutions.map((solution) => [solution.file, solution.projects])).toEqual([["Shop.slnx", ["Database", "Web"]], ["Site.sln", ["Site"]]]);
    expect(index.shareSolution("Web/Orders.asmx.cs", "Database/dbo/Tables/Orders.sql")).toBe(true);
    expect(names(index.solutionsOf("Site/App_Code/Generated.cs"))).toEqual(["Site.sln"]);
    // A project no solution lists is in no listed project: it belongs to the nearest solution files above it, both at the top.
    expect(names(index.solutionsOf("Old/Old.cs"))).toEqual(["Shop.slnx", "Site.sln"]);
  });

  it("gives a file in no listed project the solution files of the nearest folder above that holds any, and holds every file a solution holds", async () => {
    // The sql builder's case: scripts that stand in no project, beside the solution that holds the caller.
    await write("Billing/Billing.sln", [...listed("App", "App\\App.csproj")]);
    await write("Billing/App/App.csproj");
    await write("Billing/App/Repository.cs");
    await write("Billing/Database/usp_Settle.sql");
    await write("Other/Other.sln", [...listed("Tool", "Tool\\Tool.csproj")]);
    await write("Other/Tool/Tool.csproj");
    await write("Other/Tool/Program.cs");
    await write("loose.sql");
    const index = await solutionIndex(workspaceRoot, written);

    expect(index.shareSolution("Billing/App/Repository.cs", "Billing/Database/usp_Settle.sql")).toBe(true);
    expect(index.shareSolution("Other/Tool/Program.cs", "Billing/Database/usp_Settle.sql")).toBe(false);
    expect(names(index.solutionsOf("loose.sql"))).toEqual([]);
    expect(index.filesOf(index.solutions[0])).toEqual(["Billing/App/App.csproj", "Billing/App/Repository.cs", "Billing/Billing.sln", "Billing/Database/usp_Settle.sql"]);
  });

  it("is empty without a file index or a solution file, and lists no project the scan does not hold", async () => {
    await write("A.sln", [...listed("Gone", "Gone\\Gone.csproj"), ...listed("Tests", "Tests", "2150E333-8FDC-42A3-9474-1A3956D46DE8")]);
    await write("Tests/Readme.md");
    expect((await solutionIndex(workspaceRoot, undefined)).solutions).toEqual([]);
    expect((await solutionIndex(workspaceRoot, written)).solutions).toEqual([{ file: "A.sln", projects: [] }]);
  });
});
