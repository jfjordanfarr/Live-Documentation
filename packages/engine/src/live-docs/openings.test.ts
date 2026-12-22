import { describe, expect, it } from "vitest";

import { heldToLedger, listedButNotRun } from "./adapters/knownDifferences";
import type { WorkspaceSymbolIndex } from "./coreTypes";
import {
  bindSqlName,
  chooseServers,
  homeOf,
  isToolingFile,
  matchRoute,
  matchSqlObject,
  parseRouteSymbol,
  procedureByName,
  procedureCreatedBySeveral,
  procedureNameKept,
  readSql,
  routeSegments,
  routesMatch,
  routeSymbolName,
  sqlNameParts,
  sqlObjectName,
  sqlReferences,
  sqlStringObjects
} from "./openings";

/** What a script creates, without what each thing is made of, which `sqlParts.test.ts` holds. */
const sqlDeclarations = (script: string) => readSql(script).declarations.map(({ parts: _parts, ...declaration }) => declaration);

describe("routes", () => {
  it("normalises a template to its segments", () => {
    expect(routeSegments("/api/payments/{paymentId:guid?}/")).toEqual(["api", "payments", "{paymentId}"]);
    expect(routeSegments("~/files/{*path}")).toEqual(["files", "{*}"]);
    expect(routeSegments("https://gateway.example/api/x?y=1")).toEqual(["api", "x"]);
    expect(routeSegments("api/payments/{}")).toEqual(["api", "payments", "{}"]);
  });

  it("names a route symbol by its method and path, and reads the name back", () => {
    expect(routeSymbolName("get", "/api/payments/{id}")).toBe("GET api/payments/{id}");
    expect(routeSymbolName(undefined, "api/payments")).toBe("api/payments");
    expect(parseRouteSymbol("GET api/payments/{id}")).toEqual({ method: "GET", segments: ["api", "payments", "{id}"] });
    expect(parseRouteSymbol("api/payments")).toEqual({ segments: ["api", "payments"] });
  });

  it("matches a call to a served route segment by segment", () => {
    const served = parseRouteSymbol("GET api/payments/{paymentId}");
    expect(routesMatch({ method: "GET", segments: ["api", "payments", "{}"] }, served)).toBe(true);
    expect(routesMatch({ method: "GET", segments: ["api", "payments", "42"] }, served)).toBe(true);
    expect(routesMatch({ segments: ["API", "Payments", "42"] }, served)).toBe(true);
    expect(routesMatch({ method: "POST", segments: ["api", "payments", "42"] }, served)).toBe(false);
    expect(routesMatch({ method: "GET", segments: ["api", "payments"] }, served)).toBe(false);
    expect(routesMatch({ method: "GET", segments: ["api", "{}", "42"] }, served)).toBe(false);
    expect(routesMatch({ method: "GET", segments: ["files", "a", "b", "c"] }, parseRouteSymbol("GET files/{*path}"))).toBe(true);
  });

  const index: WorkspaceSymbolIndex = new Map([
    ["POST api/payments", [
      { sourcePath: "Portal/Controllers/PaymentsController.cs",  anchor: "symbol-post-apipayments", kind: "route" },
      { sourcePath: "Gateway/Controllers/PaymentsController.cs", anchor: "symbol-post-apipayments", kind: "route" }
    ]],
    ["PaymentsController", [{ sourcePath: "Portal/Controllers/PaymentsController.cs", anchor: "symbol-paymentscontroller", kind: "class" }]]
  ]);
  const files = new Set(["Portal/Portal.csproj", "Gateway/Gateway.csproj", "Portal/Scripts/portal.js", "Portal/Services/GatewayClient.cs"]);

  it("finds the served routes a call matches, whatever their files", () => {
    const matches = matchRoute({ method: "POST", segments: ["api", "payments"] }, index);
    expect(matches.map((route) => route.location.sourcePath)).toEqual(["Portal/Controllers/PaymentsController.cs", "Gateway/Controllers/PaymentsController.cs"]);
  });

  it("tells a file's home by the nearest manifest", () => {
    expect(homeOf("Portal/Scripts/portal.js", files)).toBe("Portal");
    expect(homeOf("Gateway/Controllers/PaymentsController.cs", files)).toBe("Gateway");
    expect(homeOf("Database/dbo.Payment.sql", files)).toBe("");
    expect(homeOf("Portal/Scripts/portal.js", undefined)).toBe("");
  });

  it("prefers a server at home for a script and away from home for a client, falling back to the other side", () => {
    const matches = matchRoute({ method: "POST", segments: ["api", "payments"] }, index);
    expect(chooseServers(matches, "Portal/Scripts/portal.js", files, true).map((route) => route.location.sourcePath)).toEqual(["Portal/Controllers/PaymentsController.cs"]);
    expect(chooseServers(matches, "Portal/Services/GatewayClient.cs", files, false).map((route) => route.location.sourcePath)).toEqual(["Gateway/Controllers/PaymentsController.cs"]);
    expect(chooseServers(matches.slice(0, 1), "Portal/Services/GatewayClient.cs", files, false).map((route) => route.location.sourcePath)).toEqual(["Portal/Controllers/PaymentsController.cs"]);
    expect(chooseServers(matches, "Other/app.js", files, true).map((route) => route.location.sourcePath)).toEqual(matches.map((route) => route.location.sourcePath));
  });
});

describe("database objects", () => {
  it("reads written names down to schema and object, noting a linked server", () => {
    expect(sqlObjectName("dbo.usp_PostPayment")).toEqual({ parts: ["dbo", "usp_postpayment"], linked: false });
    expect(sqlObjectName("[dbo].[Payment]")).toEqual({ parts: ["dbo", "payment"], linked: false });
    expect(sqlObjectName("Payments.dbo.Payment")).toEqual({ parts: ["dbo", "payment"], linked: false, database: "payments" });
    expect(sqlObjectName("ORACLE_CENTRAL..CENTRAL.ACCOUNT")).toEqual({ parts: ["central", "account"], linked: true });
    expect(sqlObjectName("Payment")).toEqual({ parts: ["payment"], linked: false });
  });

  it("reads database..name as the database's object in the default schema, dbo, and never as a linked server's", () => {
    expect(sqlObjectName("SisterDb..Orders")).toEqual({ parts: ["dbo", "orders"], linked: false, database: "sisterdb" });
    expect(sqlObjectName("SisterDb..Orders")).toEqual(sqlObjectName("SisterDb.dbo.Orders"));
    expect(sqlObjectName("[Sister Db]..[Orders]")).toEqual({ parts: ["dbo", "orders"], linked: false, database: "sister db" });
    expect(sqlObjectName("ORACLE_CENTRAL.CENTRAL_DB..ACCOUNT")).toEqual({ parts: ["account"], linked: true });
    expect(sqlObjectName("ORACLE_CENTRAL...ACCOUNT")).toEqual({ parts: ["account"], linked: true });
  });

  it("reads nothing inside a comment, a nested comment or a string", () => {
    const text = "SELECT 1 -- FROM nowhere\n/* FROM x /* FROM nested */ FROM still.comment */ SELECT 'FROM y' AS a FROM dbo.T";
    expect(sqlReferences(text)).toEqual([{ verb: "FROM", name: { parts: ["dbo", "t"], linked: false }, raw: "dbo.T" }]);
  });

  it("reads what a script calls and applies, executes into a variable, references by a foreign key, and writes without INTO or FROM", () => {
    const script = [
      "CREATE TABLE dbo.Line (Id INT, InvoiceId INT REFERENCES dbo.Invoice (Id), Total AS dbo.fn_Total(Id));",
      "GO",
      "CREATE PROCEDURE dbo.p AS",
      "BEGIN",
      "    DECLARE @rc INT;",
      "    EXEC @rc = dbo.usp_Archive @Id = 1;",
      "    INSERT dbo.Audit (Note) VALUES (N'x');",
      "    DELETE dbo.Old WHERE Id = 1;",
      "    DELETE o FROM dbo.Older AS o;",
      "    MERGE dbo.Target AS t USING dbo.Source AS s ON t.Id = s.Id WHEN MATCHED THEN DELETE;",
      "    IF tSQLt.Private_IsTestClass(@c) = 1",
      "        SELECT x.y.value('a', 'int'), r.Lines.value('b', 'int') FROM dbo.Lines AS r CROSS APPLY dbo.fn_Split(r.Id) AS f OUTER APPLY r.Doc.nodes('/a') AS n(c);",
      "    SELECT 1 FROM dbo.Users u WITH (NOLOCK), dbo.Roles AS r, @rows AS w, dbo.fn_Range(1, 2) AS g (n)",
      "        LEFT JOIN (dbo.Defs d JOIN dbo.Mods m ON m.Id = d.Id) ON 1 = 1;",
      "    CREATE INDEX ix ON dbo.Line (InvoiceId);",
      "    GRANT REFERENCES ON dbo.Line TO app;",
      "    BEGIN DIALOG @h FROM SERVICE [//Billing/Service] TO SERVICE N'//Billing/Service';",
      "END;",
      "GO",
      "CREATE EVENT SESSION calls ON SERVER ADD EVENT sqlserver.rpc_completed (SET collect_statement = 1) ADD TARGET package0.ring_buffer (SET max_memory = 4096);"
    ].join("\n");
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}`)).toEqual([
      "REFERENCES dbo.Invoice",
      "CALL dbo.fn_Total",
      "EXEC dbo.usp_Archive",
      "INSERT dbo.Audit",
      "DELETE dbo.Old",
      "FROM dbo.Older",
      "MERGE dbo.Target",
      "USING dbo.Source",
      "CALL tSQLt.Private_IsTestClass",
      "FROM dbo.Lines",
      "APPLY dbo.fn_Split",
      "FROM dbo.Users",
      "FROM dbo.Roles",
      "FROM dbo.fn_Range",
      "JOIN dbo.Defs",
      "JOIN dbo.Mods"
    ]);
  });

  it("reads no MySQL # comment, no FROM of TRIM, EXTRACT, SUBSTRING or IS DISTINCT FROM, and no REVOKE's principal as an object", () => {
    // The first independent review's older faults, 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/
    // Probes/sql-own-creations/README.md): each was a name drawn that the code does not make.
    const script = [
      "# no longer: DELETE FROM users;",
      "SELECT TRIM(' ' FROM Tags) FROM dbo.Posts;",
      "SELECT EXTRACT(YEAR FROM placed_at), SUBSTRING(name FROM 1 FOR 3) FROM dbo.Orders;",
      "SELECT Id FROM dbo.Lines l WHERE l.Title IS DISTINCT FROM Tags;",
      "REVOKE SELECT ON dbo.Orders FROM Reporting;",
      "SELECT 1 FROM #work;"
    ].join("\n");
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}`)).toEqual([
      "FROM dbo.Posts",
      "FROM dbo.Orders",
      "FROM dbo.Lines"
    ]);
  });

  it("keeps reading after a REVOKE … TO, past a PostgreSQL # operator, and an UPDATE's alias in a parenthesised join, as the review of the mends found", () => {
    // The independent review of 2026-12-04's mends: each case a reading the mend itself lost or made.
    const script = [
      "REVOKE EXECUTE ON dbo.p TO Bob",
      "SELECT * FROM dbo.Users",
      "SELECT a # b FROM dbo.Boxes",
      "UPDATE c SET a = 1 FROM (dbo.Orders o JOIN dbo.Customers c ON o.c = c.id)",
      "INSERT INTO dbo.Audit SELECT * FROM (DELETE FROM Shipments OUTPUT deleted.* WHERE id = 1) d;",
      "SELECT * FROM dbo.Lines x JOIN (dbo.Items i JOIN dbo.Shipments s ON i.o = s.id) ON x.i = i.id"
    ].join("\n");
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}`)).toEqual([
      "FROM dbo.Users",
      "FROM dbo.Boxes",
      "FROM dbo.Orders",
      "JOIN dbo.Customers",
      "INSERT INTO dbo.Audit",
      "DELETE FROM Shipments",
      "FROM dbo.Lines",
      "JOIN dbo.Items",
      "JOIN dbo.Shipments"
    ]);
  });

  it("reads PostgreSQL's public schema as a schema, and an UPDATE's or DELETE's target past a subquery's FROM", () => {
    const script = [
      "CREATE TABLE public.users (id integer NOT NULL);",
      "SELECT id FROM public.users;",
      "DELETE FROM Orders WHERE Id IN (SELECT Id FROM archive.Orders);",
      "UPDATE Stock SET Id = x.Id FROM dbo.Items i CROSS APPLY (SELECT TOP 1 Id FROM dbo.Moves Stock) x;"
    ].join("\n");
    expect(sqlDeclarations(script).map((declaration) => `${declaration.kind} ${declaration.name}`)).toEqual(["table public.users"]);
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}`)).toEqual([
      "FROM public.users",
      "DELETE FROM Orders",
      "FROM archive.Orders",
      "UPDATE Stock",
      "FROM dbo.Items",
      "FROM dbo.Moves"
    ]);
  });

  it("reads an UPDATE or a DELETE right after SET NOCOUNT ON, and an UPDATE's alias past a CASE in its SET, but no foreign key's action", () => {
    // Bitwarden's procedures, graded by ScriptDom on 2026-12-04: 64 begin `SET NOCOUNT ON` and then `UPDATE`, which
    // was read as a foreign key's `ON UPDATE`; one updates by an alias whose SET holds a CASE … END.
    const script = [
      "CREATE PROCEDURE dbo.Collection_Update @Id UNIQUEIDENTIFIER AS",
      "BEGIN",
      "    SET NOCOUNT ON",
      "    UPDATE [dbo].[Collection] SET [Name] = N'x' WHERE [Id] = @Id",
      "    SET XACT_ABORT ON",
      "    DELETE FROM dbo.CollectionUser WHERE CollectionId = @Id",
      "    UPDATE c SET [Email] = CASE WHEN c.[Email] IS NULL THEN u.[Email] ELSE c.[Email] END, [Type] = 0",
      "    FROM [dbo].[Collection] c INNER JOIN [dbo].[User] u ON u.[Id] = c.[UserId]",
      "END",
      "GO",
      "CREATE TABLE dbo.Line (Id INT, OrderId INT REFERENCES dbo.Orders (Id) ON DELETE NO ACTION ON UPDATE NO ACTION);"
    ].join("\n");
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}`)).toEqual([
      "UPDATE dbo.Collection",
      "DELETE FROM dbo.CollectionUser",
      "FROM dbo.Collection",
      "JOIN dbo.User",
      "REFERENCES dbo.Orders"
    ]);
  });

  it("reads no name a statement or its batch defines, nor a word T-SQL reserves, as an object", () => {
    const script = [
      "CREATE TYPE dbo.Money FROM DECIMAL(18, 2);",
      "GO",
      "CREATE PROCEDURE tests.[test it can execute if asked to] AS",
      "BEGIN",
      "    WITH recent AS (SELECT * FROM dbo.Invoice), totals (Id, Total) AS (SELECT Id, SUM(x) FROM recent GROUP BY Id)",
      "    SELECT * INTO #t FROM totals;",
      "    UPDATE c SET Note = 'x' FROM dbo.Customer AS c JOIN #t ON 1 = 1;",
      "    DELETE FROM t FROM dbo.Old t WHERE t.Id = 1;",
      "    UPDATE Jobs SET Completed = 1 FROM @Jobs Jobs WHERE JobId = 1;",
      "    UPDATE STATISTICS dbo.Invoice;",
      "    EXECUTE AS USER = 'x';",
      "    EXECUTE IMMEDIATE 'TRUNCATE TABLE central.day_buffer';",
      "    SELECT * FROM tempdb..#gone;",
      "    INSERT INTO @rows SELECT 1;",
      "    FETCH NEXT FROM columnsLeft INTO @x;",
      "END;",
      "GO",
      "CREATE TABLE dbo.Line (Id INT REFERENCES dbo.Invoice (Id) ON DELETE CASCADE ON UPDATE NO ACTION);",
      "CREATE USER [app] FROM LOGIN [app];"
    ].join("\n");
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}`)).toEqual([
      "FROM dbo.Invoice",
      "FROM dbo.Customer",
      "FROM dbo.Old",
      "REFERENCES dbo.Invoice"
    ]);
  });

  it("finds what a script declares and what it names", () => {
    const script = [
      "-- Posts a payment.",
      "CREATE PROCEDURE dbo.usp_PostPayment @Amount DECIMAL(18, 2)",
      "AS",
      "BEGIN",
      "    INSERT INTO dbo.Payment (Amount) VALUES (@Amount);",
      "    SELECT a.BALANCE FROM ORACLE_CENTRAL..CENTRAL.ACCOUNT AS a JOIN #temp t ON 1 = 1;",
      "    DELETE FROM @rows;",
      "    EXEC sp_executesql N'x';",
      "END;",
      "CREATE OR ALTER VIEW [dbo].[Recent] AS SELECT * FROM dbo.Payment;"
    ].join("\n");
    expect(sqlDeclarations(script)).toEqual([
      { kind: "procedure", name: "dbo.usp_PostPayment", line: 2, inBody: false },
      { kind: "view",      name: "dbo.Recent",          line: 10, inBody: false }
    ]);
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}${reference.name.linked ? " (linked)" : ""}`)).toEqual([
      "INSERT INTO dbo.Payment",
      "FROM ORACLE_CENTRAL..CENTRAL.ACCOUNT (linked)",
      "EXEC sp_executesql",
      "FROM dbo.Payment"
    ]);
  });

  it("puts a declaration at its own line, whatever comment, string or name spans lines before it", () => {
    expect(sqlDeclarations("/*\n licence\n*/\nCREATE TABLE dbo.T (a int);")).toEqual([{ kind: "table", name: "dbo.T", line: 4, inBody: false }]);
    expect(sqlDeclarations("PRINT 'one\r\ntwo\r\nthree';\r\nGO\r\nCREATE PROCEDURE [a\r\nb] AS SELECT 1;\r\nGO\r\nCREATE VIEW dbo.V AS SELECT 1 AS x;")).toEqual([
      { kind: "procedure", name: "a\r\nb", line: 5, inBody: false },
      { kind: "view",      name: "dbo.V",  line: 8, inBody: false }
    ]);
  });

  // A private temporary table (Oracle 18c) is dropped at the end of its transaction or session and seen only by the
  // session that made it (Oracle's "CREATE TABLE"), so, as T-SQL's `#name` and SQLite's `TEMP` table, it is no object of
  // the script; until 2026-11-21 it was read as one, its word passed over with `GLOBAL`'s.
  it("reads Oracle's CREATE with the words that stand between CREATE and what it makes", () => {
    const script = [
      "create global temporary table ut_coverage_sources_tmp (a NUMBER) on commit preserve rows;",
      "CREATE PRIVATE TEMPORARY TABLE ora$ptt_rows (a NUMBER);",
      "CREATE OR REPLACE EDITIONABLE PROCEDURE central.close_day IS BEGIN NULL; END;",
      "/",
      "CREATE OR REPLACE NONEDITIONABLE FUNCTION central.fmt RETURN VARCHAR2 IS BEGIN RETURN 'x'; END;",
      "/",
      "CREATE OR REPLACE FORCE EDITIONABLE VIEW central.open_accounts AS SELECT * FROM central.account;",
      "CREATE OR REPLACE NO FORCE VIEW central.v2 AS SELECT 1 a FROM dual;",
      "CREATE TABLE central.accounts OF account_t;"
    ].join("\n");
    expect(sqlDeclarations(script).map((declaration) => `${declaration.kind} ${declaration.name} @${declaration.line}`)).toEqual([
      "table ut_coverage_sources_tmp @1",
      "procedure central.close_day @3",
      "sql-function central.fmt @5",
      "view central.open_accounts @7",
      "view central.v2 @8",
      "table central.accounts @9"
    ]);
  });

  it("reads past an Oracle q-quoted string and a SQL*Plus PROMPT or REM line holding an apostrophe, and keeps a column of that name", () => {
    const script = [
      "PROMPT Creating the day's close",
      "CREATE OR REPLACE PROCEDURE central.close_day IS v VARCHAR2(20) := q'[it's closed]'; w VARCHAR2(9) := Q'{a'b}'; BEGIN NULL; END;",
      "/",
      "REM it's done; the ledger follows",
      "CREATE TABLE central.ledger (a NUMBER);",
      "SELECT Id,",
      "Remark FROM dbo.Notes;"
    ].join("\n");
    expect(sqlDeclarations(script)).toEqual([
      { kind: "procedure", name: "central.close_day", line: 2, inBody: false },
      { kind: "table",     name: "central.ledger",    line: 5, inBody: false }
    ]);
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}`)).toEqual(["FROM dbo.Notes"]);
  });

  it("reads the SQL a script executes from a string written out in full, where it runs, and not a string with a computed part", () => {
    const script = [
      "IF OBJECT_ID('tSQLt.AssertStringIn') IS NOT NULL DROP PROCEDURE tSQLt.AssertStringIn;",
      "GO",
      "EXEC('CREATE PROCEDURE tSQLt.AssertStringIn @Actual NVARCHAR(MAX)",
      "AS",
      "BEGIN",
      "  EXEC tSQLt.Fail ''it''''s not in'';",
      "END;');",
      "GO",
      "EXEC sp_executesql N'SELECT * FROM dbo.Settings';",
      "EXEC (N'SELECT 1 FROM ' + @table);",
      "SELECT * FROM OPENQUERY(ORACLE_CENTRAL, 'SELECT BALANCE FROM CENTRAL.ACCOUNT');",
      "GO",
      "CREATE PROCEDURE tests.[test it] AS EXEC('CREATE PROCEDURE tests.Helper AS EXEC dbo.Inner;');"
    ].join("\n");
    expect(sqlDeclarations(script)).toEqual([
      { kind: "procedure", name: "tSQLt.AssertStringIn", line: 3,  inBody: false },
      { kind: "procedure", name: "tests.test it",        line: 13, inBody: false },
      { kind: "procedure", name: "tests.Helper",         line: 13, inBody: true }
    ]);
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}${reference.name.linked ? " (linked)" : ""}`)).toEqual([
      "EXEC tSQLt.Fail",
      "FROM dbo.Settings",
      "EXEC sp_executesql",
      "FROM ORACLE_CENTRAL..CENTRAL.ACCOUNT (linked)",
      "EXEC dbo.Inner"
    ]);
  });

  it("puts a procedure created as a stub and then altered at its ALTER, and reads an ALTER of what nothing here creates as a use", () => {
    const script = [
      "IF OBJECT_ID('dbo.usp_Get') IS NULL EXEC('CREATE PROCEDURE dbo.usp_Get AS BEGIN SELECT 1 END');",
      "GO",
      "ALTER PROCEDURE dbo.usp_Get @Id INT AS SELECT * FROM dbo.Things WHERE Id = @Id;",
      "GO",
      "ALTER PROCEDURE dbo.usp_Other AS SELECT 1;"
    ].join("\n");
    expect(sqlDeclarations(script)).toEqual([{ kind: "procedure", name: "dbo.usp_Get", line: 3, inBody: false }]);
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}`)).toEqual(["ALTER dbo.usp_Get", "FROM dbo.Things", "ALTER dbo.usp_Other"]);
  });

  it("tells a table a procedure's body creates when it runs from one the script creates", () => {
    const script = [
      "CREATE TABLE dbo.Kept (a INT);",
      "GO",
      "CREATE PROCEDURE tests.[test it] AS",
      "BEGIN",
      "    CREATE TABLE tests.Expected (a INT);",
      "    CREATE TABLE #actual (a INT);",
      "END;",
      "GO",
      "ALTER PROCEDURE dbo.p AS CREATE TABLE dbo.Made (a INT);",
      "GO",
      "CREATE TABLE dbo.Also (a INT);"
    ].join("\n");
    expect(sqlDeclarations(script)).toEqual([
      { kind: "table",     name: "dbo.Kept",       line: 1,  inBody: false },
      { kind: "procedure", name: "tests.test it",  line: 3,  inBody: false },
      { kind: "table",     name: "tests.Expected", line: 5,  inBody: true },
      { kind: "table",     name: "dbo.Made",       line: 9,  inBody: true },
      { kind: "table",     name: "dbo.Also",       line: 11, inBody: false }
    ]);
  });

  it("reads no object of the database engine's own: its system schemas and its built-in table functions", () => {
    const script = [
      "SELECT * FROM sys.objects o JOIN INFORMATION_SCHEMA.COLUMNS c ON 1 = 1 CROSS JOIN STRING_SPLIT(@list, ',') s JOIN OPENJSON(@doc) j ON 1 = 1;",
      "EXEC master.sys.sp_executesql N'SELECT 1';",
      "EXEC sys.sp_addextendedproperty 'x';",
      "SELECT * FROM dbo.Mine JOIN Billing.sys_log ON 1 = 1;"
    ].join("\n");
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}`)).toEqual(["FROM dbo.Mine", "JOIN Billing.sys_log"]);
  });

  it("ends a line at a carriage return alone, as editors and SQL Server's parser do", () => {
    expect(sqlDeclarations("PRINT 1;\r\r\nCREATE TABLE dbo.T (a INT); -- one\rCREATE TABLE dbo.U (a INT);")).toEqual([
      { kind: "table", name: "dbo.T", line: 3, inBody: false },
      { kind: "table", name: "dbo.U", line: 4, inBody: false }
    ]);
  });

  it("never lets an apostrophe in a bracketed name open a string: the cold run's smallest crash", () => {
    expect(sqlDeclarations("CREATE PROC [a'b]\n'\nx]")).toEqual([{ kind: "procedure", name: "a'b", line: 1, inBody: false }]);
  });

  // A backticked name, MySQL's and SQLite's, is quoted as a bracketed one: a dot inside it splits nothing, and a doubled
  // backtick is one (MySQL's "Schema Object Names": "Identifier quote characters can be included within an identifier
  // if you quote the identifier … double the character").
  it("splits a written name at the dots outside its backticks, a doubled backtick one", () => {
    expect(sqlNameParts("`odd.schema`.`tick``ed`")).toEqual(["odd.schema", "tick`ed"]);
  });

  it("reads a name quoted in brackets or double quotes as the name itself, whatever it holds", () => {
    const script = [
      "CREATE PROCEDURE tests.[test it doesn't fail]",
      "AS",
      "BEGIN",
      "    EXEC tSQLt.FakeTable 'dbo.T';",
      "END;",
      "GO",
      "CREATE PROCEDURE tests.[test fn.sums ]]the[[ open ones] AS SELECT * FROM \"odd \"\"quoted\"\" schema\".[it's];"
    ].join("\n");
    expect(sqlDeclarations(script)).toEqual([
      { kind: "procedure", name: "tests.test it doesn't fail",             line: 1, inBody: false },
      { kind: "procedure", name: "tests.[test fn.sums ]]the[[ open ones]", line: 7, inBody: false }
    ]);
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw}`)).toEqual([
      "EXEC tSQLt.FakeTable",
      "FROM [odd \"quoted\" schema].it's"
    ]);
    expect(sqlObjectName("tests.[test fn.sums ]]the[[ open ones]")).toEqual({ parts: ["tests", "test fn.sums ]the[[ open ones"], linked: false });
    expect(sqlObjectName("[Billing].[dbo].[Invoice]")).toEqual({ parts: ["dbo", "invoice"], linked: false, database: "billing" });
  });

  // SQLite's answers (`node:sqlite`, SQLite 3.54.1, each script run in an empty database in memory, 2026-11-21): the
  // backticked, `IF NOT EXISTS` and virtual tables and the table after the trigger are in `main`; the `TEMP` table is
  // in `temp` alone; no object `fts5` exists, the module that makes the virtual table.
  it("reads SQLite's, MySQL's and PostgreSQL's spellings of what a script creates and names, as SQLite holds them", () => {
    const script = [
      "CREATE TABLE IF NOT EXISTS `audit` (id INTEGER, note TEXT);",
      "CREATE TEMP TABLE scratch (id INTEGER);",
      "CREATE VIRTUAL TABLE IF NOT EXISTS notes USING fts5(body);",
      "CREATE TRIGGER IF NOT EXISTS audit_ids AFTER INSERT ON customers",
      "WHEN NEW.id > (SELECT CASE WHEN 1 = 1 THEN 0 END)",
      "BEGIN",
      "  INSERT INTO `audit` (id) VALUES (NEW.id);",
      "END;",
      "CREATE TABLE after_the_trigger (id INTEGER REFERENCES `tick``ed` (id));",
      "SELECT * FROM `audit` JOIN notes ON 1 = 1;"
    ].join("\n");
    expect(sqlDeclarations(script).map((declaration) => `${declaration.kind} ${declaration.name}${declaration.inBody ? " (in a body)" : ""}`)).toEqual([
      "table audit",
      "table notes",
      "table after_the_trigger"
    ]);
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.name.parts.join(".")}`)).toEqual([
      "INSERT INTO audit",
      "REFERENCES tick`ed",
      "FROM audit",
      "JOIN notes"
    ]);
  });

  it("still reads a T-SQL trigger, its table after `ON`, as running to its batch's end", () => {
    const script = [
      "CREATE TRIGGER dbo.trg ON dbo.Orders AFTER INSERT AS",
      "BEGIN",
      "  INSERT dbo.Audit (Id) SELECT Id FROM inserted;",
      "END;",
      "CREATE TABLE dbo.MadeWhenTheTriggerFires (Id INT);"
    ].join("\n");
    expect(sqlDeclarations(script).map((declaration) => `${declaration.kind} ${declaration.name}${declaration.inBody ? " (in a body)" : ""}`)).toEqual([
      "table dbo.MadeWhenTheTriggerFires (in a body)"
    ]);
  });

  it("matches a name to the declared objects of the workspace", () => {
    const index: WorkspaceSymbolIndex = new Map([
      ["dbo.Payment",        [{ sourcePath: "Database/SqlServer/dbo.Payment.sql",         anchor: "symbol-dbopayment",        kind: "table" }]],
      ["dbo.usp_PostPayment", [{ sourcePath: "Database/SqlServer/dbo.usp_PostPayment.sql", anchor: "symbol-dbousp_postpayment", kind: "procedure" }]],
      ["CENTRAL.ACCOUNT",    [{ sourcePath: "Database/Oracle/CENTRAL.ACCOUNT.sql",        anchor: "symbol-centralaccount",    kind: "table" }]],
      ["Payment",            [{ sourcePath: "PaymentService/Data/Payment.cs",              anchor: "symbol-payment",           kind: "class" }]]
    ]);
    expect(matchSqlObject(sqlObjectName("[dbo].[payment]"), index).map((object) => object.name)).toEqual(["dbo.Payment"]);
    expect(matchSqlObject(sqlObjectName("ORACLE_CENTRAL..CENTRAL.ACCOUNT"), index).map((object) => object.name)).toEqual(["CENTRAL.ACCOUNT"]);
    expect(matchSqlObject(sqlObjectName("Payment"), index).map((object) => object.name)).toEqual(["dbo.Payment"]);
    expect(matchSqlObject(sqlObjectName("other.Payment"), index)).toEqual([]);
  });

  it("takes an object created without a schema for dbo's, named by dbo.X and altered as dbo.X", () => {
    const index: WorkspaceSymbolIndex = new Map([
      ["ListLegacy", [{ sourcePath: "legacy.sql", anchor: "symbol-listlegacy", kind: "procedure" }]]
    ]);
    expect(matchSqlObject(sqlObjectName("dbo.ListLegacy"), index).map((object) => object.name)).toEqual(["ListLegacy"]);
    expect(matchSqlObject(sqlObjectName("[dbo].[listlegacy]"), index).map((object) => object.name)).toEqual(["ListLegacy"]);
    expect(matchSqlObject(sqlObjectName("archive.ListLegacy"), index)).toEqual([]);
    expect(sqlDeclarations("CREATE PROCEDURE ListLegacy AS SELECT 1;\nGO\nALTER PROCEDURE dbo.ListLegacy AS SELECT 2;")).toEqual([
      { kind: "procedure", name: "ListLegacy", line: 3, inBody: false }
    ]);
  });

  it("says which schema a one-part name binds by: its module's, a trigger's table's, and none in DDL, in a string or outside a module", () => {
    const script = [
      "SELECT 1 FROM Loose;",
      "GO",
      "CREATE PROCEDURE archive.ListOrders AS",
      "BEGIN",
      "    SELECT o.Id FROM Orders AS o JOIN dbo.Customers AS c ON c.Id = o.Id;",
      "    EXEC Archive_Log;",
      "    TRUNCATE TABLE Staging;",
      "    EXEC ('SELECT 1 FROM InString');",
      "END;",
      "GO",
      "CREATE TRIGGER OrdersKept ON archive.Orders AFTER DELETE AS INSERT INTO Kept (Id) VALUES (0);",
      "GO",
      "ALTER VIEW Reports.Totals AS SELECT 1 AS x FROM Ledger;",
      "GO",
      "CREATE FUNCTION Unwritten() RETURNS TABLE AS RETURN SELECT 1 AS x FROM Things;"
    ].join("\n");
    expect(sqlReferences(script).map((reference) => `${reference.verb} ${reference.raw} ${reference.moduleSchema ?? "-"}`)).toEqual([
      "FROM Loose -",
      "FROM Orders archive",
      "JOIN dbo.Customers archive",
      "EXEC Archive_Log archive",
      "TRUNCATE TABLE Staging -",
      "FROM InString -",
      "INSERT INTO Kept archive",
      "ALTER Reports.Totals -",
      "FROM Ledger reports",
      "FROM Things -"
    ]);
  });

  it("binds a one-part name to its module's schema, then dbo, and to nothing when neither holds it; a written schema to itself", () => {
    const declared = [{ name: "dbo.Orders", parts: ["dbo", "orders"] }, { name: "archive.Orders", parts: ["archive", "orders"] }, { name: "archive.Notes", parts: ["archive", "notes"] }, { name: "Things", parts: ["things"] }];
    const bound = (raw: string, moduleSchema?: string) => {
      const name = sqlObjectName(raw);
      const matches = declared.filter((object) => object.parts[object.parts.length - 1] === name.parts[name.parts.length - 1] && (name.parts.length === 1 || object.parts.join(".") === name.parts.join(".")));
      return bindSqlName({ name, ...(moduleSchema ? { moduleSchema } : {}) }, matches).map((object) => object.name);
    };
    expect(bound("Orders")).toEqual(["dbo.Orders"]);
    expect(bound("Orders", "archive")).toEqual(["archive.Orders"]);
    expect(bound("Notes")).toEqual([]);
    expect(bound("Notes", "sales")).toEqual([]);
    expect(bound("Notes", "archive")).toEqual(["archive.Notes"]);
    expect(bound("Things", "archive")).toEqual(["Things"]);
    expect(bound("archive.Orders")).toEqual(["archive.Orders"]);
    // A linked server's name with its schema left out is in its login's default schema there, which no file states.
    expect(bound("ORACLE_CENTRAL...Orders")).toEqual([]);
    expect(bound("ORACLE_CENTRAL..archive.Orders")).toEqual(["archive.Orders"]);
  });
});

/*
 * A reviewer's cases of 2026-11-21, each red when committed: spellings of PostgreSQL and MySQL beside the family the
 * batch of that day taught the reader (`IF NOT EXISTS`, backticks, `TEMP`), each with the dialect's own rule. No engine
 * of either is on the machine, so each expectation is the manual's, quoted. Several are rules of one dialect that
 * another reads otherwise on the same text (MySQL's `#` and T-SQL's `#name`, MySQL's `\'` and T-SQL's `'C:\Backup\'`):
 * the reader knows no dialect, so a mend there is a fork, which the cases make visible rather than decide.
 */
describe("database objects in PostgreSQL's and MySQL's spellings", () => {
  const declared = (script: string): string[] => sqlDeclarations(script).map((declaration) => `${declaration.kind} ${declaration.name}${declaration.inBody ? " (in a body)" : ""}`);
  // Each case needs the reader to know a script's dialect, and is held to the ledger of known differences until it does.
  const ledgered = (name: string, check: () => void): void => {
    it(name, () => heldToLedger(`openings.test.ts > ${expect.getState().currentTestName ?? ""}`, check));
  };

  // PostgreSQL's default schema is `public` ("The Public Schema": "By default such tables (and other objects) are
  // automatically put into a schema named "public""), a word PostgreSQL does not reserve, and `pg_dump` writes it before
  // every name; T-SQL reserves PUBLIC, and the reader takes T-SQL's reserved words for no name. mojoPortal's
  // PostgreSQL install scripts (13, read as `.sql`) are declared as nothing: 0 declarations, 517 when written `"public"`.
  ledgered("reads a name in PostgreSQL's schema `public`", () => {
    expect(declared("CREATE TABLE public.mp_pages (pageid integer);\nCREATE VIEW public.v AS SELECT * FROM public.mp_pages;\n")).toEqual(["table public.mp_pages", "view public.v"]);
    expect(sqlReferences("SELECT * FROM public.mp_pages;").map((reference) => `${reference.verb} ${reference.name.parts.join(".")}`)).toEqual(["FROM public.mp_pages"]);
  });

  // "Dollar-Quoted String Constants": "inside the dollar-quoted string, single quotes can be used without needing to be
  // escaped. Indeed, no characters inside a dollar-quoted string are ever escaped".
  ledgered("reads past a dollar-quoted string that holds an apostrophe", () => {
    expect(declared("COMMENT ON TABLE t IS $$It's the table$$;\nCREATE TABLE after_it (id int);\nCREATE TABLE after_two (id int);\n")).toEqual(["table after_it", "table after_two"]);
  });

  // A PostgreSQL function's body is the dollar-quoted string after `AS`; the statement ends at its `;`, where T-SQL's
  // runs to the batch's end. Read as T-SQL's, every table after the function is taken for one its body makes.
  ledgered("ends a PostgreSQL function at the end of its statement, not of the script", () => {
    expect(declared([
      "CREATE OR REPLACE FUNCTION touch() RETURNS trigger AS $$",
      "BEGIN",
      "  NEW.updated := now();",
      "  RETURN NEW;",
      "END;",
      "$$ LANGUAGE plpgsql;",
      "CREATE TABLE after_it (id int);"
    ].join("\n"))).toEqual(["sql-function touch", "table after_it"]);
  });

  // MySQL's `DELIMITER $$` redefines the statement terminator across multiple procedures until `DELIMITER ;`:
  // subsequent `END $$` / `END$$` terminators must not open PostgreSQL dollar-quoted strings and swallow the next procedure.
  it("reads multiple MySQL procedures terminated by DELIMITER $$ without swallowing procedures as PostgreSQL dollar-quotes", () => {
    const spaced = [
      "DELIMITER $$",
      "CREATE PROCEDURE foo() BEGIN SELECT * FROM Users; END $$",
      "CREATE PROCEDURE bar() BEGIN SELECT * FROM Orders; END $$",
      "DELIMITER ;"
    ].join("\n");
    const parsedSpaced = readSql(spaced);
    expect(parsedSpaced.sqlEngine).toBe("mysql");
    expect(parsedSpaced.declarations.map((d) => `${d.kind} ${d.name}`)).toEqual(["procedure foo", "procedure bar"]);
    expect(parsedSpaced.references.map((r) => `${r.verb} ${r.name.parts.join(".")}`)).toEqual(["FROM users", "FROM orders"]);

    const tight = [
      "DELIMITER $$",
      "CREATE PROCEDURE alpha() BEGIN SELECT * FROM Accounts; END$$",
      "CREATE PROCEDURE beta() BEGIN SELECT * FROM Invoices; END$$",
      "DELIMITER ;"
    ].join("\n");
    const parsedTight = readSql(tight);
    expect(parsedTight.sqlEngine).toBe("mysql");
    expect(parsedTight.declarations.map((d) => `${d.kind} ${d.name}`)).toEqual(["procedure alpha", "procedure beta"]);
    expect(parsedTight.references.map((r) => `${r.verb} ${r.name.parts.join(".")}`)).toEqual(["FROM accounts", "FROM invoices"]);
  });

  // "CREATE MATERIALIZED VIEW": PostgreSQL's (and Oracle's) lasting view whose rows are kept.
  ledgered("reads a materialized view as a view", () => {
    expect(declared("CREATE MATERIALIZED VIEW IF NOT EXISTS mv AS SELECT 1;\n")).toEqual(["view mv"]);
  });

  // MySQL's "Comments": "From a # character to the end of the line." (`#` followed by a space is never T-SQL's `#name`.)
  ledgered("reads nothing after MySQL's `#` comment", () => {
    expect(declared("# CREATE TABLE gone (id int);\nCREATE TABLE kept (id int);\n")).toEqual(["table kept"]);
  });

  // MySQL's "Comments": "/*! MySQL-specific code */ In this case, MySQL Server parses and executes the code within the
  // comment as it would any other SQL statement"; `mysqldump` writes every view so.
  ledgered("reads what MySQL's executable comment holds, as mysqldump writes a view", () => {
    expect(declared([
      "/*!50001 CREATE ALGORITHM=UNDEFINED */",
      "/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */",
      "/*!50001 VIEW `v_kept` AS select `t`.`id` AS `id` from `t` */;"
    ].join("\n"))).toEqual(["view v_kept"]);
  });

  // MySQL's "CREATE PROCEDURE": `CREATE [DEFINER = user] PROCEDURE sp_name (…) routine_body`; the body is one
  // statement, here `BEGIN … END`, which the client's `DELIMITER` lets hold `;`.
  ledgered("reads MySQL's `CREATE DEFINER=… PROCEDURE`, and ends a procedure at its body's `END`", () => {
    expect(declared([
      "DELIMITER $$",
      "CREATE DEFINER=`root`@`localhost` PROCEDURE `p_kept`()",
      "BEGIN",
      "  SELECT * FROM t;",
      "END$$",
      "DELIMITER ;",
      "CREATE TABLE after_it (id int);"
    ].join("\n"))).toEqual(["procedure p_kept", "table after_it"]);
    expect(declared("DELIMITER //\nCREATE PROCEDURE p_kept()\nBEGIN\n  SELECT * FROM t;\nEND //\nDELIMITER ;\nCREATE TABLE after_it (id int);\n")).toEqual(["procedure p_kept", "table after_it"]);
  });

  // MySQL's "String Literals": `\'` is "A single quote (') character" unless NO_BACKSLASH_ESCAPES; mysqldump writes
  // `\'` in every value that holds an apostrophe. T-SQL reads `'C:\Backup\'` as a whole string: the same text, two rules.
  ledgered("reads past MySQL's backslash-escaped quote", () => {
    expect(declared("INSERT INTO t VALUES ('it\\'s');\nCREATE TABLE after_it (id int);\n")).toEqual(["table after_it"]);
  });
});

// The one reading of a source language's string of SQL, shared by the C# and PowerShell readers: what its own text holds,
// a hole (a name, a variable, an expression the language fills in) never resolved.
describe("a string of SQL in a source language (sqlStringObjects)", () => {
  const index: WorkspaceSymbolIndex = new Map([
    ["Ops.Reset", [{ sourcePath: "Database/Ops.Reset.sql", anchor: "symbol-opsreset", kind: "procedure" }]],
    ["dbo.Orders", [{ sourcePath: "Database/dbo.Orders.sql", anchor: "symbol-doborders", kind: "table" }]],
    ["dbo.Orders_2026", [{ sourcePath: "Database/dbo.Orders_2026.sql", anchor: "symbol-doborders_2026", kind: "table" }]]
  ]);
  const files = (pieces: Array<string | null>) => sqlStringObjects(pieces, index)?.declared.map((object) => object.location.sourcePath);

  it("names what a string of SQL with a verb holds, and keeps a name the scan does not declare as written", () => {
    expect(files(["EXEC Ops.Reset; SELECT * FROM Orders"])).toEqual(["Database/Ops.Reset.sql", "Database/dbo.Orders.sql"]);
    expect(sqlStringObjects(["SELECT * FROM Missing"], index)?.unresolved).toEqual(["Missing"]);
  });

  it("reads no string without a SQL verb in its own text", () => {
    expect(sqlStringObjects(["Ops.Reset"], index)).toBeUndefined();
    expect(sqlStringObjects([null, " Orders"], index)).toBeUndefined();
  });

  it("never resolves a hole, and reads no name a hole touches", () => {
    expect(files(["SELECT * FROM ", null, " WHERE Id = 1"])).toEqual([]);
    expect(files(["SELECT * FROM Orders_", null])).toEqual([]);
    expect(files(["SELECT * FROM ", null, ".Orders"])).toEqual([]);
    expect(sqlStringObjects(["SELECT * FROM ", null, " WHERE Id = 1"], index)?.unresolved).toEqual([]);
    expect(files(["SELECT * FROM Orders WHERE Id = ", null])).toEqual(["Database/dbo.Orders.sql"]);
  });

  it("reads a statement only where a statement begins, and a fragment only when it begins as a query's", () => {
    expect(sqlStringObjects(["Merging configuration from a package object"], index)).toBeUndefined();
    expect(sqlStringObjects(["Update Orders from the old list"], index)).toBeUndefined();
    expect(sqlStringObjects(["Please execute Ops.Reset now"], index)).toBeUndefined();
    expect(files(["UPDATE Orders SET Total = 0"])).toEqual(["Database/dbo.Orders.sql"]);
    expect(files(["IF EXISTS (SELECT 1 FROM Orders) EXEC Ops.Reset"])).toEqual(["Database/dbo.Orders.sql", "Database/Ops.Reset.sql"]);
    expect(files(["INSERT INTO Orders SELECT * FROM Orders_2026 WITH (NOLOCK)"])).toEqual(["Database/dbo.Orders.sql", "Database/dbo.Orders_2026.sql"]);
    expect(files(["\" -Query \"EXEC Ops.Reset "])).toEqual(["Database/Ops.Reset.sql"]);
    expect(files(["\n  UNION SELECT Id FROM Orders"])).toEqual(["Database/dbo.Orders.sql"]);
    expect(files(["FROM Orders o "])).toEqual(["Database/dbo.Orders.sql"]);
    expect(sqlStringObjects(["from Orders o "], index)).toBeUndefined();
  });

  it("names nothing by an empty name or a format's placeholder", () => {
    expect(sqlStringObjects(["SELECT * FROM [", null, "]"], index)?.unresolved).toEqual([]);
    expect(sqlStringObjects(["INSERT INTO [{0}] VALUES (1)"], index)?.unresolved).toEqual([]);
  });
});

// The by-name rule's one binding, shared by the C# and PowerShell readers: a plain string that is, whole, one
// procedure's name.
describe("a procedure named by a plain string (procedureByName)", () => {
  const at = (sourcePath: string, kind: string) => ({ sourcePath, anchor: "a", kind });
  const index: WorkspaceSymbolIndex = new Map([
    ["dbo.GetOrder", [at("Database/install.sql", "procedure"), at("Database/upgrade.sql", "procedure")]],
    ["sales.GetOrder", [at("Database/sales.GetOrder.sql", "procedure")]],
    ["dbo.Orders", [at("Database/dbo.Orders.sql", "table")]],
    ["sales.Ship", [at("Database/sales.Ship.sql", "procedure")]],
    ["billing.Ship", [at("Database/billing.Ship.sql", "procedure")]]
  ]);
  const files = (text: string) => procedureByName(text, index).map((object) => object.location.sourcePath);

  it("joins the one script that creates the one procedure, a one-part name in dbo, and none when two scripts create it", () => {
    // Since 2026-12-04 every reader joins a SQL name as the SQL reader draws it (`soleCreator`): a procedure two
    // scripts create (an install and an upgrade, two engines' setups) may be either's, and is joined to neither.
    expect(files("GetOrder")).toEqual([]);
    expect(files("[sales].[GetOrder]")).toEqual(["Database/sales.GetOrder.sql"]);
  });

  it("keeps, as written, a procedure's name that binds to nothing the scan creates, and no variable, temporary object or name that binds", () => {
    expect(procedureNameKept(" [audit].[WriteOutside] ", index)).toBe("[audit].[WriteOutside]");
    expect(procedureNameKept("GetOrder", index)).toBeUndefined();
    expect(procedureNameKept("Orders", index)).toBeUndefined();
    // Since root's ruling of 2026-12-04 a one-part name that only other schemas' procedures bear (`sales.Ship`,
    // `billing.Ship`) binds to none, by `dbo`, and is kept by its name rather than dropped in silence (Subtext's
    // `subtext_AddLogEntry`). Until then this case held it dropped.
    expect(procedureNameKept("Ship", index)).toBe("Ship");
    expect(procedureNameKept("@id", index)).toBeUndefined();
    expect(procedureNameKept("#work", index)).toBeUndefined();
    expect(procedureNameKept("usp missing", index)).toBeUndefined();
    expect(procedureNameKept("usp_Missing", undefined)).toBeUndefined();
  });

  it("joins a procedure's name written with spaces about it, or in letters beyond ASCII, as the SQL reader joins it", () => {
    // The independent review of the joining rule, 2026-12-04: `"GetUser "` and `"usp_Bestellübersicht"` were neither
    // joined nor kept, and nothing was said.
    const named: WorkspaceSymbolIndex = new Map([...index, ["dbo.usp_Bestellübersicht", [at("Database/usp_Bestellübersicht.sql", "procedure")]]]);
    expect(procedureByName(" [sales].[GetOrder] ", named).map((object) => object.location.sourcePath)).toEqual(["Database/sales.GetOrder.sql"]);
    expect(procedureByName("usp_Bestellübersicht", named).map((object) => object.location.sourcePath)).toEqual(["Database/usp_Bestellübersicht.sql"]);
    expect(procedureCreatedBySeveral(" GetOrder ", named)).toBe("GetOrder");
    // Spaces about the dot, which the by-name pattern takes, are no part of a name.
    expect(procedureByName("sales . GetOrder", named).map((object) => object.location.sourcePath)).toEqual(["Database/sales.GetOrder.sql"]);
  });

  it("joins nothing for a table, a name in no bound schema, a name with more than the name, or no index", () => {
    expect(files("Orders")).toEqual([]);
    expect(files("Ship")).toEqual([]);
    expect(files("EXEC GetOrder")).toEqual([]);
    expect(procedureByName("GetOrder", undefined)).toEqual([]);
  });
});

describe("isToolingFile", () => {
  it("knows a compiler's, a runner's and a .NET configuration by its name, anywhere", () => {
    for (const file of ["tsconfig.json", "packages/app/tsconfig.base.json", "vitest.config.ts", "tests/e2e/playwright.config.ts", "eslint.config.js", "src/Web.config", "packages.config", ".live-documentation.config.json"]) {
      expect(isToolingFile(file), file).toBe(true);
    }
  });

  it("knows every package manifest by its name, and nothing else of its format", () => {
    for (const file of ["package.json", "packages/engine/package.json", "Hub/Hub.csproj", "Lib/Lib.fsproj", "Old/Old.VBPROJ", "Cargo.toml", "crates/core/Cargo.toml", "pyproject.toml", "go.mod", "svc/pom.xml", "build.gradle.kts", "Gemfile"]) {
      expect(isToolingFile(file), file).toBe(true);
    }
    for (const file of ["rustfmt.toml", "cargo.toml", "src/pyproject.py", "go.sum", "log4j2.xml", "package.json5", "Hub/Hub.csproj.user"]) {
      expect(isToolingFile(file), file).toBe(false);
    }
  });

  it("knows an editor's, a development container's and Claude Code's configuration by its place", () => {
    // A second development container stands one folder down, the specification's third place (this repository's own
    // `.devcontainer/wsl2-graphics-card/devcontainer.json`, 2026-11-17); two folders down is no documented place.
    for (const file of [".vscode/settings.json", ".vscode/tasks.json", "tools/.vscode/launch.json", ".devcontainer/devcontainer.json", ".devcontainer.json", ".devcontainer/wsl2-graphics-card/devcontainer.json", ".claude/settings.json", ".claude/settings.local.json"]) {
      expect(isToolingFile(file), file).toBe(true);
    }
    for (const file of ["settings.json", "devcontainer.json", "src/vscode/settings.json", ".vscode/README.md", "config.json", ".devcontainer/a/b/devcontainer.json", ".devcontainer/wsl2-graphics-card/settings.json", ".claude/commands/settings.json", ".claude/other.json"]) {
      expect(isToolingFile(file), file).toBe(false);
    }
  });
});

describe("the ledger of known differences", () => {
  // Last in the file, after every case it may list has run.
  it("lists for this file only cases the file runs", () => {
    expect(listedButNotRun("openings.test.ts")).toEqual([]);
  });
});
