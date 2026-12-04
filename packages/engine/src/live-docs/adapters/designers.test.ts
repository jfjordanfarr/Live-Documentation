import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { WorkspaceSymbolIndex } from "../coreTypes";
import { entityModelAdapter, linqToSqlAdapter, readEntityModel, readLinqToSql, readTypedDataSet, typedDataSetAdapter } from "./designers";
import { xmlElements, xmlText } from "./dotnetXml";

const declared = (entries: Array<[string, string, string]>): WorkspaceSymbolIndex =>
  new Map(entries.map(([name, kind, sourcePath]) => [name, [{ liveDocPath: "d", sourcePath, anchor: `symbol-${name.toLowerCase()}`, kind }]]));

describe("xmlElements", () => {
  it("reads elements with their parents, attributes decoded, and an element's text with its CDATA and entities", () => {
    const { elements, text } = xmlElements([
      "<?xml version=\"1.0\"?>",
      "<a:Root xmlns:a=\"urn:x\" note='1 &lt; 2'>",
      "  <Command Text=\"x > y\"><![CDATA[SELECT 1 WHERE a < b]]> AND c &gt; d</Command>",
      "  <Empty/>",
      "</a:Root>"
    ].join("\n"));
    expect(elements.map((element) => [element.name, element.parent?.name, element.line])).toEqual([["Root", undefined, 2], ["Command", "Root", 3], ["Empty", "Root", 4]]);
    expect(elements[0].attributes.get("note")).toBe("1 < 2");
    expect(elements[1].attributes.get("Text")).toBe("x > y");
    expect(xmlText(text, elements[1])).toBe("SELECT 1 WHERE a < b AND c > d");
  });

  it("reads nothing an XML comment holds, and nothing a CDATA section holds as an element", () => {
    const { elements } = xmlElements("<Root><!-- <Table Name=\"dbo.Hidden\"/> --><Text><![CDATA[<Table Name=\"dbo.AlsoHidden\"/>]]></Text></Root>");
    expect(elements.map((element) => element.name)).toEqual(["Root", "Text"]);
  });
});

describe("the readings of designer files", () => {
  it("a typed DataSet: a procedure's command by its name, a function's where its source says so, SQL text by its names, and nothing of an .xsd that holds no DataSet", () => {
    const dataSet = [
      "<xs:schema xmlns:xs=\"http://www.w3.org/2001/XMLSchema\" xmlns:msdata=\"urn:schemas-microsoft-com:xml-msdata\">",
      " <xs:annotation><xs:appinfo><DataSource><Tables><TableAdapter Name=\"Orders\"><MainSource><DbSource DbObjectType=\"Table\">",
      "  <SelectCommand><DbCommand CommandType=\"Text\"><CommandText>SELECT * FROM dbo.Orders</CommandText></DbCommand></SelectCommand>",
      " </DbSource></MainSource></TableAdapter></Tables><Sources>",
      "  <DbSource DbObjectType=\"Function\" Name=\"Total\"><SelectCommand><DbCommand CommandType=\"StoredProcedure\"><CommandText>dbo.fn_Total</CommandText></DbCommand></SelectCommand></DbSource>",
      "  <DbSource DbObjectType=\"StoredProcedure\" Name=\"Save\"><SelectCommand><DbCommand CommandType=\"StoredProcedure\"><CommandText>[dbo].[usp Save]</CommandText></DbCommand></SelectCommand></DbSource>",
      " </Sources></DataSource></xs:appinfo></xs:annotation>",
      " <xs:element name=\"Shop\" msdata:IsDataSet=\"true\"><xs:complexType><xs:choice><xs:element name=\"Orders\"/><xs:element name=\"Scratch\"/></xs:choice></xs:complexType></xs:element>",
      "</xs:schema>"
    ].join("\n");
    const reading = readTypedDataSet(dataSet);
    expect(reading.symbols.map((symbol) => [symbol.name, symbol.kind])).toEqual([["Total", "query"], ["Save", "query"], ["Orders", "data-table"], ["Scratch", "data-table"]]);
    expect(reading.uses).toEqual([
      { sql: "SELECT * FROM dbo.Orders" },
      { object: ["dbo", "fn_Total"], kinds: "sql-function" },
      { object: ["dbo", "usp Save"], kinds: "procedure" }
    ]);
    expect(readTypedDataSet(dataSet.replace("msdata:IsDataSet=\"true\"", ""))).toEqual({ symbols: [], uses: [] });
  });

  it("a LINQ to SQL model: each <Table Name> a table or view, each <Function Name> a procedure, or a function where composable", () => {
    const reading = readLinqToSql([
      "<Database Name=\"Shop\" xmlns=\"http://schemas.microsoft.com/linqtosql/dbml/2007\">",
      "  <Table Name=\"dbo.[Order Details]\" Member=\"OrderDetails\"><Type Name=\"OrderDetail\" /></Table>",
      "  <Function Name=\"dbo.usp_Get\" Method=\"Get\" />",
      "  <Function Name=\"dbo.fn_Total\" Method=\"Total\" IsComposable=\"true\" />",
      "</Database>"
    ].join("\n"));
    expect(reading.symbols.map((symbol) => [symbol.name, symbol.kind])).toEqual([["OrderDetail", "entity"], ["Get", "query"], ["Total", "query"]]);
    expect(reading.uses).toEqual([
      { object: ["dbo", "Order Details"], kinds: "table-or-view" },
      { object: ["dbo", "usp_Get"], kinds: "procedure" },
      { object: ["dbo", "fn_Total"], kinds: "sql-function" }
    ]);
  });

  it("an Entity Framework model: its storage model only, Table before Name, StoreFunctionName before Name, the container's name for a missing schema, a defining query and a command text as SQL, a built-in function never", () => {
    const reading = readEntityModel([
      "<edmx:Edmx xmlns:edmx=\"http://schemas.microsoft.com/ado/2009/11/edmx\"><edmx:Runtime>",
      "<edmx:StorageModels><Schema Namespace=\"M.Store\">",
      "  <Function Name=\"Sales\" StoreFunctionName=\"Sales by Year\" Schema=\"dbo\" IsComposable=\"false\" />",
      "  <Function Name=\"fn_Total\" Schema=\"dbo\" />",
      "  <Function Name=\"LEN\" BuiltIn=\"true\" />",
      "  <Function Name=\"Close\" IsComposable=\"false\"><CommandText>DELETE FROM dbo.Carts</CommandText></Function>",
      "  <EntityContainer Name=\"MStoreContainer\">",
      "    <EntitySet Name=\"Order\" Table=\"Orders\" Schema=\"sales\" />",
      "    <EntitySet Name=\"Loose\" />",
      "    <EntitySet Name=\"V\" store:Schema=\"dbo\"><DefiningQuery>SELECT 1 FROM [dbo].[vw_V] AS [V]</DefiningQuery></EntitySet>",
      "  </EntityContainer>",
      "</Schema></edmx:StorageModels>",
      "<edmx:ConceptualModels><Schema Namespace=\"M\"><EntityType Name=\"Order\" /><Function Name=\"Conceptual\" />",
      "  <EntityContainer Name=\"MEntities\"><EntitySet Name=\"Orders\" EntityType=\"M.Order\" /><FunctionImport Name=\"GetSales\" /></EntityContainer></Schema></edmx:ConceptualModels>",
      "</edmx:Runtime></edmx:Edmx>"
    ].join("\n"));
    expect(reading.symbols.map((symbol) => [symbol.name, symbol.kind])).toEqual([["Order", "entity"], ["GetSales", "query"]]);
    expect(reading.uses).toEqual([
      { object: ["dbo", "Sales by Year"], kinds: "procedure" },
      { object: ["dbo", "fn_Total"], kinds: "sql-function" },
      { sql: "DELETE FROM dbo.Carts" },
      { object: ["sales", "Orders"], kinds: "table-or-view" },
      { object: ["MStoreContainer", "Loose"], kinds: "table-or-view" },
      { sql: "SELECT 1 FROM [dbo].[vw_V] AS [V]" }
    ]);
  });
});

// The independent review of 2026-12-04 (Probes/designer-files/README.md, section 6): each case it broke, as it gave it.
describe("the review's cases", () => {
  const storage = (inner: string) => `<edmx:Edmx><edmx:Runtime><edmx:StorageModels>${inner}</edmx:StorageModels></edmx:Runtime></edmx:Edmx>`;

  it("a store function that writes no schema is called in its storage model's namespace, never in dbo", () => {
    expect(readEntityModel(storage("<Schema Namespace=\"M.Store\"><Function Name=\"usp_X\" IsComposable=\"false\" /></Schema>")).uses)
      .toEqual([{ object: ["M.Store", "usp_X"], kinds: "procedure" }]);
  });

  it("an entity set's empty Schema is its container's name, and its empty Table its Name", () => {
    expect(readEntityModel(storage("<Schema Namespace=\"M.Store\"><EntityContainer Name=\"C\"><EntitySet Name=\"W\" Schema=\"\" /><EntitySet Name=\"E\" Schema=\"dbo\" Table=\"\" /></EntityContainer></Schema>")).uses)
      .toEqual([{ object: ["C", "W"], kinds: "table-or-view" }, { object: ["dbo", "E"], kinds: "table-or-view" }]);
  });

  it("reads nothing a document type's internal subset holds, a > in an entity's value included", () => {
    expect(xmlElements("<!DOCTYPE D [ <!ENTITY e \"x > <Database><Table Name='dbo.Fake'/></Database>\"> ]><Database/>").elements.map((element) => element.name)).toEqual(["Database"]);
  });

  it("reads a boolean as xs:boolean does, 1 and 0 among its values, and a DataSet's attributes by their namespace whatever their prefix", () => {
    expect(readEntityModel(storage("<Schema><Function Name=\"usp_Zero\" Schema=\"dbo\" IsComposable=\"0\" /><Function Name=\"LEN\" BuiltIn=\"1\" /></Schema>")).uses)
      .toEqual([{ object: ["dbo", "usp_Zero"], kinds: "procedure" }]);
    expect(readLinqToSql("<Database><Function Name=\"dbo.fn_One\" IsComposable=\"1\" /></Database>").uses).toEqual([{ object: ["dbo", "fn_One"], kinds: "sql-function" }]);
    const dataSet = "<xs:schema xmlns:xs=\"x\" xmlns:md=\"urn:schemas-microsoft-com:xml-msdata\"><xs:annotation><xs:appinfo><DataSource><Sources><DbSource Name=\"Get\"><SelectCommand><DbCommand CommandType=\"StoredProcedure\"><CommandText>dbo.usp_Get</CommandText></DbCommand></SelectCommand></DbSource></Sources></DataSource></xs:appinfo></xs:annotation><xs:element name=\"S\" md:IsDataSet=\"1\" /></xs:schema>";
    expect(readTypedDataSet(dataSet).uses).toEqual([{ object: ["dbo", "usp_Get"], kinds: "procedure" }]);
    expect(readTypedDataSet(dataSet.replace("urn:schemas-microsoft-com:xml-msdata", "urn:another")).uses).toEqual([]);
  });

  it("takes a source's object type for its select alone: its insert command for a stored procedure names a procedure", () => {
    const reading = readTypedDataSet([
      "<xs:schema xmlns:xs=\"x\" xmlns:msdata=\"urn:schemas-microsoft-com:xml-msdata\"><xs:annotation><xs:appinfo><DataSource><Tables><TableAdapter Name=\"W\"><MainSource>",
      "<DbSource DbObjectType=\"Function\"><SelectCommand><DbCommand CommandType=\"StoredProcedure\"><CommandText>dbo.fn_Widgets</CommandText></DbCommand></SelectCommand>",
      "<InsertCommand><DbCommand CommandType=\"StoredProcedure\"><CommandText>dbo.usp_InsertWidget</CommandText></DbCommand></InsertCommand>",
      "<UpdateCommand><DbCommand CommandType=\"TableDirect\"><CommandText>dbo.Widgets</CommandText></DbCommand></UpdateCommand>",
      "</DbSource></MainSource></TableAdapter></Tables></DataSource></xs:appinfo></xs:annotation><xs:element name=\"S\" msdata:IsDataSet=\"true\" /></xs:schema>"
    ].join("\n"));
    expect(reading.uses).toEqual([
      { object: ["dbo", "fn_Widgets"], kinds: "sql-function" },
      { object: ["dbo", "usp_InsertWidget"], kinds: "procedure" },
      { object: ["dbo", "Widgets"], kinds: "table-or-view" }
    ]);
  });

  it("leaves a character reference to no character of Unicode as written, and keeps a bracketed name's spaces", () => {
    expect(xmlElements("<a b=\"&#x110000;\"/>").elements[0].attributes.get("b")).toBe("&#x110000;");
    expect(readLinqToSql("<Database><Table Name=\"dbo.[ Orders]\" /></Database>").uses).toEqual([{ object: ["dbo", " Orders"], kinds: "table-or-view" }]);
  });
});

describe("the designer adapters", () => {
  let workspaceRoot: string;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "designer-adapters-"));
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  const write = async (relative: string, content: string): Promise<string> => {
    const absolute = path.join(workspaceRoot, relative);
    await fs.mkdir(path.dirname(absolute), { recursive: true });
    await fs.writeFile(absolute, content, "utf8");
    return absolute;
  };

  it("binds a name as the other readers do: a procedure only to a procedure, a table only to a table or view, a function only to a function; and keeps what nothing creates", async () => {
    const absolutePath = await write("Shop/Shop.dbml", [
      "<Database Name=\"Shop\">",
      "  <Table Name=\"dbo.Orders\"><Type Name=\"Order\" /></Table>",
      "  <Table Name=\"dbo.usp_Get\"><Type Name=\"Wrong\" /></Table>",
      "  <Function Name=\"usp_Get\" Method=\"Get\" />",
      "  <Function Name=\"dbo.Orders\" Method=\"AlsoWrong\" />",
      "  <Function Name=\"dbo.fn_Total\" Method=\"Total\" IsComposable=\"true\" />",
      "</Database>"
    ].join("\n"));
    const symbolIndex = declared([
      ["dbo.Orders", "table", "Database/Orders.sql"],
      ["dbo.usp_Get", "procedure", "Database/Procedures.sql"],
      ["dbo.fn_Total", "sql-function", "Database/Procedures.sql"]
    ]);
    const result = await linqToSqlAdapter.analyze({ absolutePath, workspaceRoot, symbolIndex });
    expect(result?.dependencies).toEqual([
      { specifier: "Database/Orders.sql", resolvedPath: "Database/Orders.sql", symbols: ["dbo.Orders"], kind: "import", basis: "contract" },
      { specifier: "Database/Procedures.sql", resolvedPath: "Database/Procedures.sql", symbols: ["dbo.fn_Total", "dbo.usp_Get"], kind: "import", basis: "contract" },
      { specifier: "dbo.Orders", symbols: [], kind: "import", basis: "contract", opening: "procedure" },
      { specifier: "dbo.usp_Get", symbols: [], kind: "import", basis: "contract", opening: "database-object" }
    ]);
  });

  it("joins a name two scripts create to neither, and says so as the SQL reader does", async () => {
    const absolutePath = await write("Shop/Shop.dbml", "<Database Name=\"Shop\">\n  <Table Name=\"dbo.Orders\"><Type Name=\"Order\" /></Table>\n  <Function Name=\"dbo.usp_Get\" Method=\"Get\" />\n</Database>");
    const at = (sourcePath: string, kind: string) => ({ liveDocPath: "d", sourcePath, anchor: "a", kind });
    const symbolIndex: WorkspaceSymbolIndex = new Map([
      ["dbo.Orders", [at("Database/SqlServer/Orders.sql", "table"), at("Database/MySql/Orders.sql", "table")]],
      ["dbo.usp_Get", [at("Database/install.sql", "procedure"), at("Database/upgrade.sql", "procedure")]]
    ]);
    const result = await linqToSqlAdapter.analyze({ absolutePath, workspaceRoot, symbolIndex });
    expect(result?.dependencies).toEqual([]);
    expect(result?.notices).toEqual([
      { reason: "names several scripts create, left unlinked", subject: "dbo.Orders" },
      { reason: "names several scripts create, left unlinked", subject: "dbo.usp_Get" }
    ]);
  });

  it("joins a procedure several scripts create to the one a database project lists, and a table to none", async () => {
    // The rule every reader takes from `soleCreator` (the eighth milestone of the sql-database-bounds record, 2026-12-04).
    // One solution holds the database project, and the designer file and the upgrade by standing in its folder.
    await write("Product.sln", "Microsoft Visual Studio Solution File, Format Version 12.00\nProject(\"{00000000-0000-0000-0000-000000000000}\") = \"Database\", \"Database\\Database.sqlproj\", \"{00000000-0000-0000-0000-000000000001}\"\nEndProject");
    await write("Database/Database.sqlproj", "<Project Sdk=\"Microsoft.Build.Sql/0.1.12-preview\"></Project>");
    await write("Database/usp_Get.sql", "CREATE PROCEDURE dbo.usp_Get AS SELECT 1;");
    await write("Database/Orders.sql", "CREATE TABLE dbo.Orders (Id INT);");
    await write("Upgrades/1.1.sql", "CREATE PROCEDURE dbo.usp_Get AS SELECT 0;\nGO\nCREATE TABLE dbo.Orders (Id INT);");
    const absolutePath = await write("Shop/Shop.dbml", "<Database Name=\"Shop\">\n  <Table Name=\"dbo.Orders\"><Type Name=\"Order\" /></Table>\n  <Function Name=\"dbo.usp_Get\" Method=\"Get\" />\n</Database>");
    const fileIndex = new Set(["Product.sln", "Database/Database.sqlproj", "Database/usp_Get.sql", "Database/Orders.sql", "Upgrades/1.1.sql", "Shop/Shop.dbml"]);
    const at = (sourcePath: string, kind: string) => ({ liveDocPath: "d", sourcePath, anchor: "a", kind });
    const symbolIndex: WorkspaceSymbolIndex = new Map([
      ["dbo.Orders", [at("Database/Orders.sql", "table"), at("Upgrades/1.1.sql", "table")]],
      ["dbo.usp_Get", [at("Database/usp_Get.sql", "procedure"), at("Upgrades/1.1.sql", "procedure")]]
    ]);
    const result = await linqToSqlAdapter.analyze({ absolutePath, workspaceRoot, fileIndex, symbolIndex });
    expect(result?.dependencies.map((dependency) => dependency.specifier)).toEqual(["Database/usp_Get.sql"]);
    expect(result?.notices).toEqual([{ reason: "names several scripts create, left unlinked", subject: "dbo.Orders" }]);
  });

  it("reads a typed DataSet and an Entity Framework model through the same binding", async () => {
    const symbolIndex = declared([["dbo.usp_Get", "procedure", "Database/Procedures.sql"], ["dbo.Orders", "table", "Database/Orders.sql"]]);
    const xsd = await write("Data/Shop.xsd", "<xs:schema xmlns:xs=\"x\" xmlns:msdata=\"urn:schemas-microsoft-com:xml-msdata\"><xs:annotation><xs:appinfo><DataSource><Sources><DbSource Name=\"Get\"><SelectCommand><DbCommand CommandType=\"StoredProcedure\"><CommandText>Shop.dbo.usp_Get</CommandText></DbCommand></SelectCommand></DbSource></Sources></DataSource></xs:appinfo></xs:annotation><xs:element name=\"Shop\" msdata:IsDataSet=\"true\" /></xs:schema>");
    const edmx = await write("Data/Shop.edmx", "<edmx:Edmx xmlns:edmx=\"e\"><edmx:Runtime><edmx:StorageModels><Schema><EntityContainer Name=\"C\"><EntitySet Name=\"Orders\" Schema=\"dbo\" /></EntityContainer></Schema></edmx:StorageModels></edmx:Runtime></edmx:Edmx>");
    expect((await typedDataSetAdapter.analyze({ absolutePath: xsd, workspaceRoot, symbolIndex }))?.dependencies.map((dependency) => dependency.specifier)).toEqual(["Database/Procedures.sql"]);
    expect((await entityModelAdapter.analyze({ absolutePath: edmx, workspaceRoot, symbolIndex }))?.dependencies.map((dependency) => dependency.specifier)).toEqual(["Database/Orders.sql"]);
  });
});
