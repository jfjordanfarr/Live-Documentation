/** What a script says its tables, procedures, views and types are made of, in each database's own spelling. */
import { describe, expect, it } from "vitest";

import { readSql } from "./openings";
import type { SqlPart } from "./sqlParts";

function lines(parts: readonly SqlPart[], indent = ""): string[] {
  return parts.flatMap((part) => [
    `${indent}${part.role ? `${part.role} ` : ""}${part.name}${part.optional ? "?" : ""}${part.type === undefined ? "" : `: ${part.type}`}${part.many ? " many" : ""}${(part.names ?? []).filter((name) => !name.type).map((name) => ` -> ${name.parts.join(".")}`).join("")}${part.summary ? ` "${part.summary}"` : ""}`,
    ...lines(part.parts ?? [], `${indent}  `)
  ]);
}

const partsOf = (script: string): string[] => readSql(script).declarations.flatMap((declaration) => lines(declaration.parts));

describe("what a database object is made of", () => {
  it("lists a table's columns with their types, which may be left empty, and which point at another table", () => {
    expect(partsOf(`CREATE TABLE [Billing].[Invoice] (
      InvoiceId  INT IDENTITY(1, 1) PRIMARY KEY,
      CustomerId INT NOT NULL REFERENCES Billing.Customer (CustomerId) ON DELETE CASCADE,
      Region     NCHAR(2),
      Currency   CHAR(3) NOT NULL DEFAULT ('USD'),
      Amount     DECIMAL(18, 2) NULL,
      Phone      dbo.PhoneNumber NOT NULL,
      Total      AS (Amount * 2) PERSISTED,
      CONSTRAINT PK_x UNIQUE (Region, Currency),
      CONSTRAINT FK_r FOREIGN KEY (Region) REFERENCES Geo.Region (Code),
      INDEX ix (Amount)
    );`)).toEqual([
      "InvoiceId: INT",
      "CustomerId: INT -> Billing.Customer",
      "Region?: NCHAR(2) -> Geo.Region",
      "Currency: CHAR(3)",
      "Amount?: DECIMAL(18,2)",
      "Phone: PhoneNumber",
      "Total?"
    ]);
  });

  it("reads the types PostgreSQL, MySQL, Oracle and SQLite write", () => {
    expect(partsOf(`CREATE TABLE t (
      a double precision, b character varying(20) NOT NULL, c timestamp(3) with time zone, d integer[], e uuid[] NOT NULL, f time without time zone,
      g INT UNSIGNED NOT NULL AUTO_INCREMENT, h ENUM('new','paid') NOT NULL COMMENT 'Where the order stands.', i VARCHAR2(30 CHAR), j, PRIMARY KEY (a));`)).toEqual([
      "a: double precision",
      "b: character varying(20)",
      "c?: timestamp(3) with time zone",
      "d?: integer[] many",
      "e: uuid[] many",
      "f?: time without time zone",
      "g: INT UNSIGNED",
      "h: ENUM \"Where the order stands.\"",
      "  choice new",
      "  choice paid",
      "i?: VARCHAR2(30 CHAR)",
      "j?"
    ]);
  });

  it("says what a procedure takes and hands back, and what a function gives", () => {
    expect(partsOf(`CREATE PROCEDURE dbo.usp_Post @Account NVARCHAR(32), @Amount MONEY = 0, @Lines dbo.LineList READONLY, @Id INT OUTPUT WITH RECOMPILE AS SELECT 1;`)).toEqual([
      "takes @Account: NVARCHAR(32)", "takes @Amount?: MONEY", "takes @Lines: LineList", "gives @Id: INT"
    ]);
    expect(partsOf(`CREATE FUNCTION dbo.fn_Open (@Id AS INT) RETURNS @t TABLE (Id INT NOT NULL, Total MONEY) AS BEGIN RETURN; END`)).toEqual(["takes @Id: INT", "gives  many", "  Id: INT", "  Total?: MONEY"]);
    expect(partsOf(`CREATE FUNCTION total(p_id integer, OUT paid numeric, integer) RETURNS SETOF orders AS $$ SELECT 1 $$ LANGUAGE sql;`)).toEqual(["takes p_id: integer", "gives paid: numeric", "takes : integer", "gives : orders many"]);
    expect(partsOf(`CREATE OR REPLACE FUNCTION net(p_id IN NUMBER, p_tax IN OUT NOCOPY NUMBER DEFAULT 1) RETURN NUMBER IS BEGIN RETURN 1; END;`)).toEqual(["takes p_id: NUMBER", "gives p_tax?: NUMBER", "gives : NUMBER"]);
    expect(partsOf(`CREATE PROCEDURE nothing AS SELECT 1;`)).toEqual([]);
  });

  it("names what a view shows, as its list or its first SELECT names it, and says where it shows everything", () => {
    expect(partsOf(`CREATE VIEW v (a, [b c]) AS SELECT 1, 2;`)).toEqual(["a", "b c"]);
    expect(partsOf(`CREATE VIEW v AS SELECT DISTINCT TOP (5) o.Id, SUM(o.Total) AS Total, Name = c.First + ' ' + c.Last, COUNT(*) n, c.*, (SELECT MAX(x) FROM y) FROM Orders o UNION SELECT 1;`)).toEqual(["Id", "Total", "Name", "n", "c.*", ""]);
    expect(partsOf(`CREATE VIEW v AS SELECT * FROM t;`)).toEqual(["*"]);
  });

  it("opens a type: another type under a new name, its words, its columns", () => {
    expect(partsOf(`CREATE TYPE dbo.Phone FROM VARCHAR(20) NOT NULL;`)).toEqual([": VARCHAR(20)"]);
    expect(partsOf(`CREATE TYPE mood AS ENUM ('sad', 'ok');`)).toEqual(["choice sad", "choice ok"]);
    expect(partsOf(`CREATE TYPE dbo.LineList AS TABLE (Id INT NOT NULL);`)).toEqual(["Id: INT"]);
    expect(partsOf(`CREATE TYPE nums AS TABLE OF NUMBER;`)).toEqual([": NUMBER many"]);
  });

  it("keeps no default and no value", () => {
    expect(JSON.stringify(readSql(`CREATE TABLE t (a VARCHAR(9) DEFAULT 'hunter2' CHECK (a <> 'swordfish'));`).declarations)).not.toMatch(/hunter2|swordfish/u);
  });
});
