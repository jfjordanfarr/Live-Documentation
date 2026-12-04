import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { WorkspaceSymbolIndex } from "../coreTypes";
import { entityModelAdapter, linqToSqlAdapter, readEntityModel, readLinqToSql, readTypedDataSet, typedDataSetAdapter, xmlElements, xmlText } from "./designers";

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
      { specifier: "dbo.Orders", symbols: [], kind: "import", basis: "contract" },
      { specifier: "dbo.usp_Get", symbols: [], kind: "import", basis: "contract" }
    ]);
  });

  it("reads a typed DataSet and an Entity Framework model through the same binding", async () => {
    const symbolIndex = declared([["dbo.usp_Get", "procedure", "Database/Procedures.sql"], ["dbo.Orders", "table", "Database/Orders.sql"]]);
    const xsd = await write("Data/Shop.xsd", "<xs:schema xmlns:xs=\"x\" xmlns:msdata=\"m\"><xs:annotation><xs:appinfo><DataSource><Sources><DbSource Name=\"Get\"><SelectCommand><DbCommand CommandType=\"StoredProcedure\"><CommandText>Shop.dbo.usp_Get</CommandText></DbCommand></SelectCommand></DbSource></Sources></DataSource></xs:appinfo></xs:annotation><xs:element name=\"Shop\" msdata:IsDataSet=\"true\" /></xs:schema>");
    const edmx = await write("Data/Shop.edmx", "<edmx:Edmx xmlns:edmx=\"e\"><edmx:Runtime><edmx:StorageModels><Schema><EntityContainer Name=\"C\"><EntitySet Name=\"Orders\" Schema=\"dbo\" /></EntityContainer></Schema></edmx:StorageModels></edmx:Runtime></edmx:Edmx>");
    expect((await typedDataSetAdapter.analyze({ absolutePath: xsd, workspaceRoot, symbolIndex }))?.dependencies.map((dependency) => dependency.specifier)).toEqual(["Database/Procedures.sql"]);
    expect((await entityModelAdapter.analyze({ absolutePath: edmx, workspaceRoot, symbolIndex }))?.dependencies.map((dependency) => dependency.specifier)).toEqual(["Database/Orders.sql"]);
  });
});
