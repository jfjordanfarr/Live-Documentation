import { describe, expect, it } from "vitest";

import { projectScripts, sqlcmdIncludes } from "./sqlDatabases";

describe("the scripts SQLCMD's :r runs", () => {
  it("reads each `:r` path from the running script's folder, quoted or not, and none in a block comment or built from a variable", () => {
    // BugNET's post-deployment script runs its seed scripts so (src/BugNET.Database/Scripts/Script.PostDeployment.sql).
    const text = [":r .\\Data.Roles.sql", "  :r \"..\\Seed Data\\Users.sql\"", "/* :r .\\Old.sql */", ":r $(Folder)\\Built.sql", "-- :r .\\Commented.sql", ":r ..\\..\\..\\Outside.sql"].join("\n");
    expect(sqlcmdIncludes("Db/Scripts/Post.sql", text)).toEqual(["Db/Scripts/Data.Roles.sql", "Db/Seed Data/Users.sql"]);
  });
});

describe("the scripts a SQL Server database project lists", () => {
  it("lists an SDK project's every script under its folder, but those it removes, and an older project's items", () => {
    const scripts = ["Db/Tables/A.sql", "Db/Scratch/B.sql", "Db/bin/C.sql", "Db/Deploy/Post.sql", "Other/D.sql", "Old/Tables/E.sql", "Old/Tables/F.sql"];
    const sdk = "<Project><Sdk Name=\"Microsoft.Build.Sql\" /><ItemGroup><Build Remove=\"Scratch\\**\" /><None Include=\"Deploy\\Post.sql\" /><PostDeploy Include=\"Deploy\\Post.sql\" /></ItemGroup></Project>";
    expect([...projectScripts("Db/Db.sqlproj", sdk, scripts)].sort()).toEqual(["Db/Deploy/Post.sql", "Db/Tables/A.sql"]);
    const old = "<Project ToolsVersion=\"4.0\"><ItemGroup><Build Include=\"Tables\\E.sql\" /></ItemGroup></Project>";
    expect([...projectScripts("Old/Old.sqlproj", old, scripts)]).toEqual(["Old/Tables/E.sql"]);
  });

  it("finds an item linked from outside the project's folder, and an attribute in single quotes", () => {
    // The independent review of the joining rule, 2026-12-04: both were read as listed by no project.
    const scripts = ["Shared/Orders.sql", "Db/Procs/List.sql", "Db/Procs/Other.sql"];
    const text = "<Project ToolsVersion=\"4.0\"><ItemGroup><Build Include=\"..\\Shared\\Orders.sql\"><Link>Tables\\Orders.sql</Link></Build><Build Include='Procs\\List.sql' /></ItemGroup></Project>";
    expect([...projectScripts("Db/Db.sqlproj", text, scripts)].sort()).toEqual(["Db/Procs/List.sql", "Shared/Orders.sql"]);
    // An item that climbs above the workspace's root names a script outside the scan, never one inside it.
    expect([...projectScripts("Db/Db.sqlproj", "<Project><ItemGroup><Build Include=\"..\\..\\Shared\\Orders.sql\" /></ItemGroup></Project>", scripts)]).toEqual([]);
  });
});
