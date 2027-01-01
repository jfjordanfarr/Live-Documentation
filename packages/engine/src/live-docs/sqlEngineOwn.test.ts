/** What belongs to a database's engine, and what only looks as if it did. */
import { describe, expect, it } from "vitest";

import { isEngineOwn, isForOracle, isOracleOwn } from "./sqlEngineOwn";

const split = (name: string): string[] => name.split(".");
describe("a name that is the engine's own", () => {
  it("is one that its maker documents, with its schema or without", () => {
    for (const name of ["sp_executesql", "dbo.sp_addextendedproperty", "sp_helpindex", "sp_OACreate", "msdb.dbo.sp_add_job", "msdb.dbo.backupset", "master.dbo.xp_instance_regread", "sysobjects", "dbo.sysconstraints", "SSISDB.catalog.get_project", "dual", "pg_class", "pg_catalog.pg_proc", "sqlite_master", "dbms_output.put_line", "sys.utl_raw.cast_to_raw"]) expect(isEngineOwn(split(name)), name).toBe(true);
  });
  it("is none that somebody made with a like beginning, or in a schema of their own", () => { for (const name of ["sp_WhoIsActive", "sp_helper_mine.x", "sp_ReportMonthly", "sales.sysobjects", "systems", "user_roles", "dbo.Orders", "pgdata", "app.dual"]) expect(isEngineOwn(split(name)), name).toBe(false); });
  it("is, where SQL Server answers, also one that a team elsewhere may have called a table of its own", () => {
    for (const name of ["SysUsers", "sysfiles", "dbo.sysmessages"]) { expect(isEngineOwn(split(name)), name).toBe(false); expect(isEngineOwn(split(name), "mysql"), name).toBe(false); expect(isEngineOwn(split(name), "sqlserver"), name).toBe(true); }
  });
  it("is more in a script that is Oracle's", () => {
    for (const name of ["all_objects", "user_tables", "v$session", "nls_session_parameters", "anydata.convertobject", "json_element_t.parse", "xmltable"]) expect(isOracleOwn(split(name)), name).toBe(true);
    for (const name of ["my_objects", "all.things", "users", "user_roles", "user_profiles", "user_policies", "all_orders", "seq", "obj", "cat", "dictionary", "tabs"]) expect(isOracleOwn(split(name)), name).toBe(false);
    expect(isForOracle("whenever sqlerror exit\nselect 1 from x;")).toBe(true); expect(isForOracle("SELECT 1 FROM dbo.Orders WHERE prompt = 1")).toBe(false);
  });
});
