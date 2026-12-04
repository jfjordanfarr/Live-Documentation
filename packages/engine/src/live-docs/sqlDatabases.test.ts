import { describe, expect, it } from "vitest";

import { projectScripts } from "./sqlDatabases";

describe("the scripts a SQL Server database project lists", () => {
  it("lists an SDK project's every script under its folder, but those it removes, and an older project's items", () => {
    const scripts = ["Db/Tables/A.sql", "Db/Scratch/B.sql", "Db/bin/C.sql", "Db/Deploy/Post.sql", "Other/D.sql", "Old/Tables/E.sql", "Old/Tables/F.sql"];
    const sdk = "<Project><Sdk Name=\"Microsoft.Build.Sql\" /><ItemGroup><Build Remove=\"Scratch\\**\" /><None Include=\"Deploy\\Post.sql\" /><PostDeploy Include=\"Deploy\\Post.sql\" /></ItemGroup></Project>";
    expect([...projectScripts("Db/Db.sqlproj", sdk, scripts)].sort()).toEqual(["Db/Deploy/Post.sql", "Db/Tables/A.sql"]);
    const old = "<Project ToolsVersion=\"4.0\"><ItemGroup><Build Include=\"Tables\\E.sql\" /></ItemGroup></Project>";
    expect([...projectScripts("Old/Old.sqlproj", old, scripts)]).toEqual(["Old/Tables/E.sql"]);
  });
});
