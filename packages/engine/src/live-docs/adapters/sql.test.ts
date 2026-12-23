import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { WorkspaceSymbolIndex } from "../coreTypes";
import { sqlAdapter } from "./sql";

describe("sqlAdapter", () => {
  let workspaceRoot: string;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sql-adapter-"));
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  it("publishes what a script creates and links what it names to the scripts that create it, a linked server being a contract", async () => {
    const scriptPath = path.join(workspaceRoot, "Database", "SqlServer", "dbo.usp_PostPayment.sql");
    await fs.mkdir(path.dirname(scriptPath), { recursive: true });
    await fs.writeFile(scriptPath, [
      "-- Posts a payment; the balance comes from Oracle through the ORACLE_CENTRAL linked server.",
      "CREATE PROCEDURE dbo.usp_PostPayment @AccountNumber NVARCHAR(32), @Amount DECIMAL(18, 2)",
      "AS",
      "BEGIN",
      "    INSERT INTO dbo.Payment (PaymentId, AccountNumber, Amount) VALUES (NEWID(), @AccountNumber, @Amount);",
      "    SELECT a.BALANCE FROM ORACLE_CENTRAL..CENTRAL.ACCOUNT AS a WHERE a.ACCOUNT_NO = @AccountNumber;",
      "    SELECT 'FROM nowhere' AS Note;",
      "END;"
    ].join("\n"), "utf8");
    const symbolIndex: WorkspaceSymbolIndex = new Map([
      ["dbo.Payment",         [{ sourcePath: "Database/SqlServer/dbo.Payment.sql",         anchor: "symbol-dbopayment",         kind: "table" }]],
      ["dbo.usp_PostPayment", [{ sourcePath: "Database/SqlServer/dbo.usp_PostPayment.sql", anchor: "symbol-dbousp_postpayment", kind: "procedure" }]],
      ["CENTRAL.ACCOUNT",     [{ sourcePath: "Database/Oracle/CENTRAL.ACCOUNT.sql",        anchor: "symbol-centralaccount",     kind: "table" }]]
    ]);

    const result = await sqlAdapter.analyze({ absolutePath: scriptPath, workspaceRoot, symbolIndex });

    expect(result?.symbols).toEqual([{
      name: "dbo.usp_PostPayment", kind: "procedure", location: { line: 2, character: 1 },
      parts: [
        { name: "@AccountNumber", role: "takes", type: "NVARCHAR(32)" },
        { name: "@Amount", role: "takes", type: "DECIMAL(18,2)" }
      ]
    }]);
    expect(result?.dependencies).toEqual([
      { specifier: "Database/SqlServer/dbo.Payment.sql",  resolvedPath: "Database/SqlServer/dbo.Payment.sql",  symbols: ["dbo.Payment"],     kind: "import" },
      { specifier: "Database/Oracle/CENTRAL.ACCOUNT.sql", resolvedPath: "Database/Oracle/CENTRAL.ACCOUNT.sql", symbols: ["CENTRAL.ACCOUNT"], kind: "import", basis: "contract" }
    ]);
  });

  it("keeps a name nothing in the scan creates, as a contract by name, and never a name the script creates itself", async () => {
    const scriptPath = path.join(workspaceRoot, "Database", "dbo.usp_Report.sql");
    await fs.mkdir(path.dirname(scriptPath), { recursive: true });
    await fs.writeFile(scriptPath, [
      "CREATE PROCEDURE dbo.usp_Report AS",
      "BEGIN",
      "    INSERT INTO dbo.Report (Note) SELECT c.Name FROM dbo.Customer AS c JOIN [Billing].[dbo].[Invoice] AS i ON i.CustomerId = c.Id;",
      "    SELECT * FROM ORACLE_CENTRAL..CENTRAL.ACCOUNT;",
      "    EXEC dbo.usp_Report;",
      "    DELETE FROM dbo.Customer WHERE Id = 0;",
      "END;"
    ].join("\n"), "utf8");
    const symbolIndex: WorkspaceSymbolIndex = new Map([
      ["dbo.usp_Report", [{ sourcePath: "Database/dbo.usp_Report.sql", anchor: "symbol-dbousp_report", kind: "procedure" }]]
    ]);

    const result = await sqlAdapter.analyze({ absolutePath: scriptPath, workspaceRoot, symbolIndex });

    expect(result?.dependencies).toEqual([
      { specifier: "Billing.dbo.Invoice",             symbols: [], kind: "import", basis: "contract", opening: "database-object" },
      { specifier: "ORACLE_CENTRAL..CENTRAL.ACCOUNT", symbols: [], kind: "import", basis: "contract", opening: "database-object" },
      { specifier: "dbo.Customer",                    symbols: [], kind: "import", basis: "contract", opening: "database-object" },
      { specifier: "dbo.Report",                      symbols: [], kind: "import", basis: "contract", opening: "database-object" }
    ]);
  });

  it("says the kind each name kept as written names, by its verb, and any of a database's objects where two verbs disagree", async () => {
    const scriptPath = path.join(workspaceRoot, "Kept.sql");
    await fs.writeFile(scriptPath, "EXEC dbo.Run;\nSELECT dbo.Total(1);\nSELECT NEXT VALUE FOR dbo.Numbers;\nSELECT * FROM dbo.Orders;\nEXEC dbo.Both;\nSELECT * FROM dbo.Both;", "utf8");
    const result = await sqlAdapter.analyze({ absolutePath: scriptPath, workspaceRoot, symbolIndex: new Map() });
    expect(result?.dependencies.map((entry) => `${entry.specifier} ${entry.opening}`)).toEqual([
      "dbo.Both database-object", "dbo.Numbers sequence", "dbo.Orders database-object", "dbo.Run procedure", "dbo.Total sql-function"
    ]);
  });

  it("publishes what the script creates, not a table a procedure's body creates when it runs, and keeps the name of neither", async () => {
    const scriptPath = path.join(workspaceRoot, "Tests", "TotalsTests.class.sql");
    await fs.mkdir(path.dirname(scriptPath), { recursive: true });
    await fs.writeFile(scriptPath, [
      "CREATE PROCEDURE TotalsTests.[test it totals] AS",
      "BEGIN",
      "    CREATE TABLE TotalsTests.Expected (Total INT);",
      "    INSERT INTO TotalsTests.Expected VALUES (1);",
      "    EXEC tSQLt.AssertEqualsTable 'TotalsTests.Expected', 'TotalsTests.Actual';",
      "END;"
    ].join("\n"), "utf8");

    const result = await sqlAdapter.analyze({ absolutePath: scriptPath, workspaceRoot, symbolIndex: new Map() });

    expect(result?.symbols).toEqual([{ name: "TotalsTests.test it totals", kind: "procedure", location: { line: 1, character: 1 } }]);
    expect(result?.dependencies).toEqual([{ specifier: "tSQLt.AssertEqualsTable", symbols: [], kind: "import", basis: "contract", opening: "procedure" }]);
  });

  /** Reads every script as the generator does: a pass for the symbols, then one with the index they make. */
  async function readScripts(files: Record<string, string>): Promise<Map<string, Awaited<ReturnType<typeof sqlAdapter.analyze>>>> {
    for (const [file, text] of Object.entries(files)) await fs.writeFile(path.join(workspaceRoot, file), text, "utf8");
    const symbolIndex: WorkspaceSymbolIndex = new Map();
    for (const file of Object.keys(files)) {
      const result = await sqlAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot });
      for (const symbol of result?.symbols ?? []) {
        symbolIndex.set(symbol.name, [...(symbolIndex.get(symbol.name) ?? []), { sourcePath: file, anchor: "", kind: symbol.kind, ...(result?.sqlEngine ? { sqlEngine: result.sqlEngine } : {}) }]);
      }
    }
    const results = new Map<string, Awaited<ReturnType<typeof sqlAdapter.analyze>>>();
    for (const file of Object.keys(files)) results.set(file, await sqlAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, symbolIndex }));
    return results;
  }

  it("binds a one-part name as T-SQL does, by its module's schema and then dbo, and keeps explicit 3-part cross-database names as contracts", async () => {
    // `Orders` stands in dbo.ListOrders and binds to local dbo.Orders (never archive.Orders); `SisterDb..Orders` and
    // `SisterDb.dbo.Orders` explicitly name another database and stay kept contracts rather than binding locally.
    const results = await readScripts({
      "tables.sql":  "CREATE TABLE dbo.Orders (Id INT NOT NULL PRIMARY KEY);",
      "archive.sql": "CREATE TABLE archive.Orders (Id INT NOT NULL PRIMARY KEY);",
      "procs.sql":   [
        "CREATE PROCEDURE dbo.ListOrders AS SELECT Id FROM Orders;",
        "GO",
        "CREATE PROCEDURE dbo.ListSisterOrders AS",
        "BEGIN",
        "    SELECT Id FROM SisterDb..Orders;",
        "    SELECT Id FROM SisterDb.dbo.Orders;",
        "END;"
      ].join("\n")
    });

    expect(results.get("procs.sql")?.dependencies).toEqual([
      { specifier: "tables.sql", resolvedPath: "tables.sql", symbols: ["dbo.Orders"], kind: "import" },
      { specifier: "SisterDb..Orders", symbols: [], kind: "import", basis: "contract", opening: "database-object" },
      { specifier: "SisterDb.dbo.Orders", symbols: [], kind: "import", basis: "contract", opening: "database-object" }
    ]);
  });

  it("binds a module's DDL and the strings it executes by the caller's default schema, and a name neither schema holds to nothing", async () => {
    const results = await readScripts({
      "tables.sql":  "CREATE TABLE dbo.Orders (Id INT NOT NULL PRIMARY KEY);",
      "archive.sql": "CREATE TABLE archive.Orders (Id INT NOT NULL PRIMARY KEY);\nGO\nCREATE TABLE archive.Notes (Id INT NOT NULL PRIMARY KEY);",
      "list.sql":    "CREATE PROCEDURE archive.ListOrders AS SELECT Id FROM Orders;",
      "purge.sql":   "CREATE PROCEDURE archive.PurgeOrders AS TRUNCATE TABLE Orders;",
      "count.sql":   "CREATE PROCEDURE archive.CountOrders AS EXEC ('SELECT COUNT(*) FROM Orders');",
      "kept.sql":    "CREATE TRIGGER OrdersKept ON archive.Orders AFTER DELETE AS INSERT INTO Orders (Id) VALUES (0);",
      "notes.sql":   "CREATE PROCEDURE dbo.ListNotes AS SELECT Id FROM Notes;",
      "report.sql":  "SELECT Id FROM Orders;",
      "legacy.sql":  "CREATE PROCEDURE ListLegacy AS SELECT 1 AS Id;",
      "caller.sql":  "EXEC dbo.ListLegacy;"
    });
    const lines = (file: string) => (results.get(file)?.dependencies ?? []).map((dependency) => `${dependency.specifier} ${dependency.symbols.join(",")}`);

    expect(lines("list.sql")).toEqual(["archive.sql archive.Orders"]);
    expect(lines("purge.sql")).toEqual(["tables.sql dbo.Orders"]);
    expect(lines("count.sql")).toEqual(["tables.sql dbo.Orders"]);
    expect(lines("kept.sql")).toEqual(["archive.sql archive.Orders"]);
    expect(lines("notes.sql")).toEqual(["Notes "]);
    expect(lines("report.sql")).toEqual(["tables.sql dbo.Orders"]);
    expect(lines("caller.sql")).toEqual(["legacy.sql ListLegacy"]);
  });

  it("binds a name the script creates to the script itself, a name one other script creates to it, and a name several create to none, said", async () => {
    // The shapes of BlogEngine's and mojoPortal's setups (one engine a folder, every version kept), of a migration that
    // creates if missing, of a script that drops and recreates, and of a migration that alters what one other script
    // creates: read by hand on 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/
    // sql-own-creations/README.md).
    await fs.mkdir(path.join(workspaceRoot, "SqlServer"), { recursive: true });
    await fs.mkdir(path.join(workspaceRoot, "MySql"), { recursive: true });
    const results = await readScripts({
      "SqlServer/Setup.sql":   "CREATE TABLE dbo.be_Posts (Id INT);\nGO\nCREATE TABLE dbo.Orders (Id INT);\nGO\nINSERT INTO dbo.be_Posts (Id) VALUES (1);",
      "MySql/Setup.sql":       "CREATE TABLE be_Posts (Id INT);\nINSERT INTO be_Posts (Id) VALUES (1);",
      "SqlServer/Upgrade.sql": "ALTER TABLE dbo.be_Posts ADD Title NVARCHAR(100);\nGO\nALTER TABLE dbo.Orders ADD Total INT;",
      "Audit.sql":             "IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'Audit') CREATE TABLE dbo.Audit (Id INT);\nGO\nINSERT INTO dbo.Audit (Id) VALUES (1);",
      "Report.sql":            "IF OBJECT_ID('dbo.Report') IS NOT NULL DROP PROCEDURE dbo.Report;\nGO\nCREATE PROCEDURE dbo.Report AS SELECT Id FROM dbo.Audit;",
      "Caller.sql":            "EXEC dbo.Report;"
    });
    const lines = (file: string) => (results.get(file)?.dependencies ?? []).map((dependency) => `${dependency.specifier} ${dependency.symbols.join(",")}`);

    expect(lines("SqlServer/Setup.sql")).toEqual([]);
    expect(lines("MySql/Setup.sql")).toEqual([]);
    expect(lines("SqlServer/Upgrade.sql")).toEqual(["SqlServer/Setup.sql dbo.Orders"]);
    expect(results.get("SqlServer/Upgrade.sql")?.notices).toEqual([{ reason: "names several scripts create, left unlinked", subject: "dbo.be_Posts" }]);
    expect(lines("Audit.sql")).toEqual([]);
    expect(lines("Report.sql")).toEqual(["Audit.sql dbo.Audit"]);
    expect(lines("Caller.sql")).toEqual(["Report.sql dbo.Report"]);
    for (const file of ["SqlServer/Setup.sql", "MySql/Setup.sql", "Audit.sql", "Report.sql", "Caller.sql"]) expect(results.get(file)?.notices).toBeUndefined();
  });

  /** Writes the files, then reads every script as the generator does, with a file index so that projects are found. */
  async function readWorkspace(files: Record<string, string>): Promise<(file: string) => Promise<string[]>> {
    for (const file of Object.keys(files)) await fs.mkdir(path.dirname(path.join(workspaceRoot, file)), { recursive: true });
    for (const [file, text] of Object.entries(files)) await fs.writeFile(path.join(workspaceRoot, file), text, "utf8");
    const fileIndex = new Set(Object.keys(files));
    const symbolIndex: WorkspaceSymbolIndex = new Map();
    for (const file of Object.keys(files).filter((name) => name.endsWith(".sql"))) {
      const result = await sqlAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex });
      for (const symbol of result?.symbols ?? []) {
        symbolIndex.set(symbol.name, [...(symbolIndex.get(symbol.name) ?? []), { sourcePath: file, anchor: "", kind: symbol.kind, ...(result?.sqlEngine ? { sqlEngine: result.sqlEngine } : {}) }]);
      }
    }
    return async (file) => ((await sqlAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex, symbolIndex }))?.dependencies ?? [])
      .map((dependency) => `${dependency.specifier} ${dependency.symbols.join(",")}`);
  }

  it("draws a name several scripts create, from a script a database project lists, to the one its own project lists", async () => {
    // The whole Bitwarden repository's shape, a SQL Server database project beside its migrations and another engine's
    // scripts, read by hand on 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/
    // sql-database-bounds/README.md).
    const lines = await readWorkspace({
      "Db/Db.sqlproj":              "<Project DefaultTargets=\"Build\">\n  <Sdk Name=\"Microsoft.Build.Sql\" />\n  <ItemGroup><Build Remove=\"Scratch/**\" /></ItemGroup>\n</Project>",
      "Db/Tables/Orders.sql":       "CREATE TABLE [dbo].[Orders] ([Id] INT NOT NULL);\nGO",
      "Db/Scratch/Orders.sql":      "CREATE TABLE [dbo].[Orders] ([Id] INT NOT NULL, [Old] INT);\nGO",
      "Db/Procs/ListOrders.sql":    "CREATE PROCEDURE [dbo].[ListOrders] AS SELECT [Id] FROM [dbo].[Orders];\nGO",
      "Migrations/2020_Orders.sql": "CREATE TABLE [dbo].[Orders] ([Id] INT NOT NULL);\nGO",
      "Migrations/2021_Totals.sql": "ALTER TABLE [dbo].[Orders] ADD [Total] INT;\nGO",
      "MySql/Init.sql":             "CREATE TABLE `Orders` (`Id` INT NOT NULL) ENGINE=InnoDB;",
      "MySql/Helper.sql":           "UPDATE `Orders` SET `Id` = `Id`;"
    });
    // The project lists its table and not the scratch copy it removes: its procedure uses the table it holds.
    expect(await lines("Db/Procs/ListOrders.sql")).toEqual(["Db/Tables/Orders.sql dbo.Orders"]);
    // A script no project lists may run on another database, or another engine's: the text does not say.
    expect(await lines("Migrations/2021_Totals.sql")).toEqual([]);
    expect(await lines("MySql/Helper.sql")).toEqual([]);
  });

  it("takes a script two projects list for each one's, so that its own project is either", async () => {
    // The independent review of the joining rule, 2026-12-04: the script was taken for the first project's alone.
    const lines = await readWorkspace({
      "Db/A.sqlproj":          "<Project ToolsVersion=\"4.0\"><ItemGroup><Build Include=\"Procs\\List.sql\" /></ItemGroup></Project>",
      "Db/B.sqlproj":          "<Project ToolsVersion=\"4.0\"><ItemGroup><Build Include=\"Procs\\List.sql\" /><Build Include=\"Tables\\Orders.sql\" /></ItemGroup></Project>",
      "Db/Procs/List.sql":     "CREATE PROCEDURE dbo.List AS SELECT Id FROM dbo.Orders;\nGO",
      "Db/Tables/Orders.sql":  "CREATE TABLE dbo.Orders (Id INT);\nGO",
      "Migrations/001.sql":    "CREATE TABLE dbo.Orders (Id INT);\nGO"
    });
    expect(await lines("Db/Procs/List.sql")).toEqual(["Db/Tables/Orders.sql dbo.Orders"]);
  });

  it("draws nothing from a project's script when another project lists a creator too, or its own lists none", async () => {
    // The independent review's case of two projects, and tSQLt's projects, one a folder each, where the tests' folder
    // holds a stray copy of a procedure the source's project creates.
    const lines = await readWorkspace({
      "App/App.sqlproj":             "<Project><Sdk Name=\"Microsoft.Build.Sql\" /><ItemGroup><Build Remove=\"Migrations/**\" /></ItemGroup></Project>",
      "App/Procs/ListOrders.sql":    "CREATE PROCEDURE dbo.ListOrders AS SELECT Id FROM dbo.Orders;\nGO",
      "App/Migrations/001.sql":      "CREATE TABLE dbo.Orders (Id INT NOT NULL);\nGO",
      "Reporting/Reporting.sqlproj": "<Project><Sdk Name=\"Microsoft.Build.Sql\" /></Project>",
      "Reporting/Tables/Orders.sql": "CREATE TABLE dbo.Orders (Id INT NOT NULL, Total MONEY);\nGO",
      "Source/Source.sqlproj":       "<Project><Sdk Name=\"Microsoft.Build.Sql\" /></Project>",
      "Source/AssertNotEquals.sql":  "CREATE PROCEDURE tSQLt.AssertNotEquals AS RETURN 0;\nGO",
      "Tests/Tests.sqlproj":         "<Project><Sdk Name=\"Microsoft.Build.Sql\" /></Project>",
      "Tests/AssertNotEquals.sql":   "CREATE PROCEDURE tSQLt.AssertNotEquals AS RETURN 0;\nGO",
      "Tests/SomeTests.class.sql":   "CREATE PROCEDURE SomeTests.[test it] AS EXEC tSQLt.AssertNotEquals;\nGO"
    });
    expect(await lines("App/Procs/ListOrders.sql")).toEqual([]);
    expect(await lines("Tests/SomeTests.class.sql")).toEqual([]);
  });

  it("publishes types and sequences, and draws a parameter's or a variable's type to its type and a next value to its sequence", async () => {
    // Bitwarden's table types, as a procedure takes one and as a variable is declared with one, and eShop's sequences.
    const results = await readScripts({
      "GuidIdArray.sql":  "CREATE TYPE [dbo].[GuidIdArray] AS TABLE ([Id] UNIQUEIDENTIFIER NOT NULL);",
      "Phone.sql":        "CREATE TYPE dbo.Phone FROM NVARCHAR(20) NOT NULL;",
      "GuidIdArrayTable.sql": "CREATE TABLE dbo.GuidIdArray (Id INT);",
      "catalog_hilo.sql": "CREATE SEQUENCE [dbo].[catalog_hilo] AS [bigint] START WITH 1 INCREMENT BY 10;",
      "ReadMany.sql":     [
        "CREATE PROCEDURE [dbo].[Cipher_ReadManyByIds]",
        "    @Ids AS [dbo].[GuidIdArray] READONLY,",
        "    @Owner dbo.Phone = NULL,",
        "    @Count INT OUTPUT",
        "AS",
        "BEGIN",
        "    DECLARE @More AS [dbo].[GuidIdArray], @Name sysname;",
        "    SELECT NEXT VALUE FOR dbo.catalog_hilo;",
        "    SELECT @Count = COUNT(*) FROM @Ids;",
        "END"
      ].join("\n"),
      "Seed.sql":         "DECLARE @Ids dbo.GuidIdArray;\nINSERT INTO @Ids VALUES (NEWID());\nSELECT * FROM dbo.GuidIdArray;"
    });
    const symbols = (file: string) => (results.get(file)?.symbols ?? []).map((symbol) => `${symbol.kind} ${symbol.name} @${symbol.location?.line}`);
    const lines   = (file: string) => (results.get(file)?.dependencies ?? []).map((dependency) => `${dependency.specifier} ${dependency.symbols.join(",")}`);

    expect(symbols("GuidIdArray.sql")).toEqual(["sql-type dbo.GuidIdArray @1"]);
    expect(symbols("Phone.sql")).toEqual(["sql-type dbo.Phone @1"]);
    expect(symbols("catalog_hilo.sql")).toEqual(["sequence dbo.catalog_hilo @1"]);
    expect(lines("ReadMany.sql")).toEqual(["catalog_hilo.sql dbo.catalog_hilo", "GuidIdArray.sql dbo.GuidIdArray", "Phone.sql dbo.Phone"]);
    // The table of the type's name is another object: a variable's type is the type, a FROM the table.
    expect(lines("Seed.sql")).toEqual(["GuidIdArray.sql dbo.GuidIdArray", "GuidIdArrayTable.sql dbo.GuidIdArray"]);
    expect(results.get("Seed.sql")?.dependencies.map((dependency) => dependency.resolvedPath)).toEqual(["GuidIdArray.sql", "GuidIdArrayTable.sql"]);
  });

  it("reads no column alias after an unended DECLARE as a type, and binds a type written without its schema by dbo, not by the procedure's schema", async () => {
    // Two of the independent review's cases of 2026-12-04, each a line drawn that the code does not make. A type written
    // without its schema is looked up as "the default schema of the current user in the current database. The dbo
    // schema." (Microsoft Learn, CREATE TABLE, type_schema_name): the module's schema plays no part.
    const results = await readScripts({
      "flag.sql":          "CREATE TYPE dbo.Flag FROM BIT;",
      "report.sql":        "CREATE PROCEDURE dbo.Report @Count INT, @Done BIT AS\nDECLARE @n INT = @Count\nSELECT @n AS Total, @Done AS Flag;",
      "phone-archive.sql": "CREATE TYPE archive.Phone FROM VARCHAR(20);",
      "phone-dbo.sql":     "CREATE TYPE dbo.Phone FROM VARCHAR(20);",
      "proc.sql":          "CREATE PROCEDURE archive.SavePhone @p Phone AS SELECT @p;"
    });
    const lines = (file: string) => (results.get(file)?.dependencies ?? []).map((dependency) => `${dependency.specifier} ${dependency.symbols.join(",")}`);
    expect(lines("report.sql")).toEqual([]);
    expect(lines("proc.sql")).toEqual(["phone-dbo.sql dbo.Phone"]);
  });

  it("reads the table an UPDATE, a DELETE or an INSERT with TOP (n) writes", async () => {
    // The independent review's case, met in Bitwarden's migrations: `TOP` is reserved, so the name after it was never read.
    const results = await readScripts({
      "queue.sql": "CREATE TABLE dbo.Queue (Id INT, Taken BIT);",
      "take.sql":  "UPDATE TOP (1) dbo.Queue SET Taken = 1 WHERE Taken = 0;\nDELETE TOP (10) PERCENT dbo.Queue WHERE Taken = 1;\nINSERT TOP (5) INTO dbo.Queue (Id) SELECT 1;"
    });
    expect(results.get("take.sql")?.dependencies.map((dependency) => `${dependency.specifier} ${dependency.symbols.join(",")}`)).toEqual(["queue.sql dbo.Queue"]);
  });

  it("draws a column's type to its type, in a table, a table type and a table variable, and keeps no name for a type nothing creates", async () => {
    const results = await readScripts({
      "Phone.sql":    "CREATE TYPE dbo.Phone FROM NVARCHAR(20) NOT NULL;",
      "Contact.sql":  "CREATE TABLE dbo.Contact (Id INT NOT NULL, Mobile dbo.Phone NULL, CONSTRAINT PK_Contact PRIMARY KEY (Id));",
      "Contacts.sql": "CREATE TYPE dbo.Contacts AS TABLE (Mobile dbo.Phone);",
      "Load.sql":     "DECLARE @t TABLE (Mobile dbo.Phone, Home dbo.Landline);\nSELECT Mobile FROM @t;"
    });
    const lines = (file: string) => (results.get(file)?.dependencies ?? []).map((dependency) => `${dependency.specifier} ${dependency.symbols.join(",")}`);
    expect(lines("Contact.sql")).toEqual(["Phone.sql dbo.Phone"]);
    expect(lines("Contacts.sql")).toEqual(["Phone.sql dbo.Phone"]);
    expect(lines("Load.sql")).toEqual(["Phone.sql dbo.Phone"]);
  });

  it("gives no symbol to Oracle's type body, nor to a type or sequence a procedure's body creates when it runs", async () => {
    const results = await readScripts({
      "ut_varchar2_list.sql": "CREATE OR REPLACE TYPE ut_varchar2_list AS TABLE OF VARCHAR2(4000);\n/\nCREATE OR REPLACE TYPE BODY ut_runner AS MEMBER FUNCTION f RETURN NUMBER IS BEGIN RETURN 1; END; END;\n/",
      "Tests.sql":            "CREATE PROCEDURE Tests.[test it] AS\nBEGIN\n  CREATE TYPE Tests.TestType FROM INT;\n  CREATE SEQUENCE Tests.Numbers;\nEND;"
    });
    expect(results.get("ut_varchar2_list.sql")?.symbols.map((symbol) => `${symbol.kind} ${symbol.name}`)).toEqual(["sql-type ut_varchar2_list"]);
    expect(results.get("Tests.sql")?.symbols.map((symbol) => `${symbol.kind} ${symbol.name}`)).toEqual(["procedure Tests.test it"]);
  });

  it("publishes tables, views and functions, with brackets off", async () => {
    const scriptPath = path.join(workspaceRoot, "schema.sql");
    await fs.writeFile(scriptPath, [
      "CREATE TABLE [dbo].[Payment] (PaymentId NVARCHAR(36) NOT NULL PRIMARY KEY);",
      "GO",
      "CREATE OR ALTER VIEW dbo.RecentPayments AS SELECT * FROM dbo.Payment;",
      "GO",
      "CREATE FUNCTION dbo.fn_Balance() RETURNS DECIMAL(18, 2) AS BEGIN RETURN 0; END;"
    ].join("\n"), "utf8");

    const result = await sqlAdapter.analyze({ absolutePath: scriptPath, workspaceRoot });

    expect(result?.symbols.map((symbol) => `${symbol.kind} ${symbol.name} @${symbol.location?.line}`)).toEqual([
      "table dbo.Payment @1",
      "view dbo.RecentPayments @3",
      "sql-function dbo.fn_Balance @5"
    ]);
    expect(result?.dependencies).toEqual([]);
  });

  describe("3-part cross-database names, OPENQUERY, and token-stream dialect guards (Wave 3)", () => {
    it("keeps explicit 3-part cross-database names as contracts rather than binding locally, while preserving OPENQUERY and 4-part linked-server bridges across engines", async () => {
      const results = await readScripts({
        "tables.sql": "CREATE TABLE dbo.Orders (Id INT IDENTITY(1,1));\nGO",
        "oracle.sql": "CREATE TABLE CENTRAL.ACCOUNT (ACCOUNT_NO VARCHAR2(32), BALANCE NUMBER(18, 2));",
        "caller.sql": [
          "CREATE PROCEDURE dbo.Run AS",
          "BEGIN",
          "  SELECT Id FROM OtherDb.dbo.Orders;",
          "  SELECT Id FROM SisterDb..Orders;",
          "  SELECT * FROM OPENQUERY(ORACLE_CENTRAL, 'SELECT BALANCE FROM CENTRAL.ACCOUNT');",
          "  SELECT BALANCE FROM ORACLE_CENTRAL..CENTRAL.ACCOUNT;",
          "END;",
          "GO"
        ].join("\n")
      });

      expect(results.get("caller.sql")?.dependencies).toEqual([
        { specifier: "oracle.sql", resolvedPath: "oracle.sql", symbols: ["CENTRAL.ACCOUNT"], kind: "import", basis: "contract" },
        { specifier: "OtherDb.dbo.Orders", symbols: [], kind: "import", basis: "contract", opening: "database-object" },
        { specifier: "SisterDb..Orders", symbols: [], kind: "import", basis: "contract", opening: "database-object" }
      ]);
    });

    it("never misclassifies dialect from column names, arithmetic slashes, ISO SQL, PG %TYPE, Oracle PRAGMA, or comments/strings", async () => {
      const scripts: Record<string, string> = {
        "tsql-tricky.sql": [
          "/* /* AUTO_INCREMENT */ */",
          "CREATE TABLE dbo.Items (Id INT IDENTITY(1,1), Engine VARCHAR(20), Delimiter CHAR(1));",
          "GO",
          "SELECT Id, '-- AUTO_INCREMENT', 10",
          "/",
          "2 FROM dbo.Items WHERE Engine = 'InnoDB';",
          "SELECT *",
          "FROM",
          "#TempTable;"
        ].join("\n"),
        "pg-tricky.sql": [
          "CREATE TABLE items (id BIGSERIAL PRIMARY KEY, payload JSONB);",
          "CREATE OR REPLACE FUNCTION fn_copy() RETURNS void AS $$",
          "DECLARE r items%ROWTYPE; v items.id%TYPE;",
          "BEGIN NULL; END;",
          "$$ LANGUAGE plpgsql;"
        ].join("\n"),
        "pg-identity.sql": [
          "CREATE TABLE ledger (id INT GENERATED ALWAYS AS IDENTITY (START WITH 1), payload JSONB);"
        ].join("\n"),
        "oracle-pragma.sql": [
          "CREATE OR REPLACE PACKAGE pkg_audit AS",
          "  PROCEDURE log_it(msg VARCHAR2);",
          "END;",
          "/",
          "CREATE OR REPLACE PACKAGE BODY pkg_audit AS",
          "  PROCEDURE log_it(msg VARCHAR2) IS",
          "    PRAGMA AUTONOMOUS_TRANSACTION;",
          "  BEGIN NULL; END;",
          "END;",
          "/"
        ].join("\n"),
        "mysql-lang-sql.sql": [
          "CREATE TABLE `items` (`id` INT NOT NULL AUTO_INCREMENT) ENGINE=InnoDB;",
          "CREATE FUNCTION fn_one() RETURNS INT LANGUAGE SQL RETURN 1;"
        ].join("\n"),
        "mysql-delimiter.sql": [
          "DELIMITER $$",
          "CREATE PROCEDURE p_one() BEGIN SELECT 1; END$$",
          "DELIMITER ;"
        ].join("\n")
      };
      for (const [file, text] of Object.entries(scripts)) await fs.writeFile(path.join(workspaceRoot, file), text, "utf8");
      const engineOf = async (file: string) => (await sqlAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot }))?.sqlEngine;
      expect(await engineOf("tsql-tricky.sql")).toBe("sqlserver");
      expect(await engineOf("pg-tricky.sql")).toBe("postgresql");
      expect(await engineOf("pg-identity.sql")).toBe("postgresql");
      expect(await engineOf("oracle-pragma.sql")).toBe("oracle");
      expect(await engineOf("mysql-lang-sql.sql")).toBe("mysql");
      expect(await engineOf("mysql-delimiter.sql")).toBe("mysql");
    });
  });
});
