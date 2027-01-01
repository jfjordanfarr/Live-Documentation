/** Oracle's packages and types: who names one is led to what it offers and to what does it. */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import type { WorkspaceFileIndex } from "./index";
import { sqlAdapter } from "./sql";
import { readOracle } from "./sql.oracle";

const made: string[] = [];
afterAll(async () => { for (const folder of made) await fs.rm(folder, { recursive: true, force: true }); });
async function read(files: Record<string, string>, file: string) {
  const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sql-oracle-")); made.push(workspaceRoot);
  for (const [name, text] of Object.entries(files)) await fs.writeFile(path.join(workspaceRoot, name), text);
  return (await sqlAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex: new Set(Object.keys(files)) as WorkspaceFileIndex }))!;
}
const PROJECT = {
  "ut_utils.pks": "create or replace noneditionable package ut_utils authid definer is\n  gc_version constant varchar2(50) := 'v3';\n  procedure debug_log(a_message varchar2);\n  function to_string(a_value number) return varchar2;\nend ut_utils;\n/\n",
  "ut_utils.pkb": "create or replace package body ut_utils is\n  procedure debug_log(a_message varchar2) is begin null; end;\n  function to_string(a_value number) return varchar2 is begin return 'x'; end;\nend;\n/\n",
  "ut_run.tps": "create or replace type ut_run as object (id number, member procedure go)\n/\n", "ut_run.tpb": "create or replace type body ut_run as\n  member procedure go is begin ut_utils.debug_log('go'); end; -- ut_other\nend;\n/\n",
  "runner.pkb": "create or replace package body runner is\n  procedure start is l_run ut_run := ut_run(1); begin l_run.go(); UT_UTILS.debug_log('ut_other'); end;\nend;\n/\n", "ut_other.pks": "create package ut_other is\nend;\n/\n"
};
const to = ({ dependencies }: Awaited<ReturnType<typeof read>>): Record<string, string[]> => Object.fromEntries(dependencies.flatMap(({ resolvedPath, symbols }) => (resolvedPath ? [[resolvedPath, symbols]] : [])));

describe("an Oracle script", () => {
  it("offers its package, and the procedures and functions the specification lists", async () => {
    expect(readOracle(PROJECT["ut_utils.pks"]).creates).toEqual([{ name: "ut_utils", line: 1, what: "package", body: false, offers: [{ name: "debug_log", line: 3 }, { name: "to_string", line: 4 }] }]);
    expect((await read(PROJECT, "ut_utils.pks")).symbols.map(({ name, kind, owner }) => [name, kind, owner])).toEqual([["ut_utils", "module", undefined], ["debug_log", "method", "ut_utils"], ["to_string", "method", "ut_utils"]]);
  });

  it("leads to the packages and types its code names, in capitals or not, and to none that only a text or a comment names", async () => {
    expect(to(await read(PROJECT, "runner.pkb"))).toEqual({ "ut_run.tpb": ["ut_run"], "ut_run.tps": ["ut_run"], "ut_utils.pkb": ["ut_utils"], "ut_utils.pks": ["ut_utils"] });
    expect(to(await read(PROJECT, "ut_run.tpb"))).toEqual({ "ut_run.tps": ["ut_run"], "ut_utils.pkb": ["ut_utils"], "ut_utils.pks": ["ut_utils"] });
    expect(to(await read(PROJECT, "ut_utils.pkb")), "a body goes to what it is the body of").toEqual({ "ut_utils.pks": ["ut_utils"] });
  });

  it("leaves SQL Server's scripts as they were", async () => {
    const files = { "a.sql": "CREATE PROCEDURE dbo.A AS EXEC dbo.B;\nGO\n", "b.sql": "CREATE PROCEDURE dbo.B AS SELECT 1 FROM package;\nGO\n" };
    expect((await read(files, "a.sql")).dependencies.map(({ specifier }) => specifier)).toEqual(["dbo.B"]);
  });

  it("keeps no name open that is its own variable's, its other half's, its parent's or Oracle's, and keeps one that nobody answers", async () => {
    const files = {
      "base.tps": "create or replace type base as object (owner varchar2(30), member procedure go)\n/\n", "one.tps": "create or replace type one under base (lines lines_t, member procedure run)\n/\n",
      "one.tpb": "create or replace type body one as\n  member procedure run(a_list names_t) is\n    l_data anydata;\n    cursor c_all is select * from all_objects;\n  begin\n    self.go(); owner.trim(1); lines.extend(2); a_list.delete(1); l_data.gettype(x); dbms_output.put_line('x'); sys.utl_raw.cast_to_raw('a');\n    for rec in c_all loop rec.name.first(1); end loop;\n    elsewhere.call_me(1);\n    select 1 into x from dual;\n    select 1 into x from &&other_owner..gone_table;\n  end;\nend;\n/\n"
    };
    expect((await read(files, "one.tpb")).dependencies.filter(({ resolvedPath }) => !resolvedPath).map(({ specifier }) => specifier)).toEqual(["elsewhere.call_me", "gone_table"]);
  });
  it("keeps a table that is called as a loop's row or a parameter is, and takes what a statement in a string is handed for no table", async () => {
    const files = { "p.pkb": "create or replace package body p is\n  procedure save(invoice invoice%rowtype, a_owner varchar2) is\n  begin\n    insert into invoice values invoice;\n    for employee in (select id from employee) loop null; end loop;\n    execute immediate 'delete from t where owner = :1' || case when a_owner is null then '' else ' and 1 = 1' end using a_owner;\n    open c for 'select 1 from dual' using out a_owner;\n    merge into target t using fresh f on (t.id = f.id) when matched then update set t.a = f.a;\n  end;\nend;\n/\n" };
    expect((await read(files, "p.pkb")).dependencies.map(({ specifier }) => specifier)).toEqual(["employee", "fresh", "invoice", "target"]);
  });
  it("is known by what it says, also where it creates nothing", async () => {
    expect((await read({ "a.sql": "insert into orders select * from dual;\ninsert into user_roles select 1 from dual;\ninsert into user_profiles select 2 from dual;\n" }, "a.sql")).dependencies.map(({ specifier }) => specifier), "a script may have Oracle's `dual` and a team's own tables").toEqual(["orders", "user_profiles", "user_roles"]);
    expect((await read({ "a.sql": "set serveroutput on\nselect table_name from user_tables;\nselect * from my_table;\n" }, "a.sql")).dependencies.map(({ specifier }) => specifier)).toEqual(["my_table"]);
    expect((await read({ "a.sql": "SELECT * FROM user_tables;\n" }, "a.sql")).dependencies.map(({ specifier }) => specifier), "such a name may be anybody's elsewhere").toEqual(["user_tables"]);
  });
});
