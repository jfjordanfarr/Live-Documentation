/**
 * What belongs to a database's engine itself: its catalog, its supplied procedures and packages. A script that names one is
 * complete as it stands, and a map that marks the name as unanswered cries wolf. Of 455 such marks on the seventeen published
 * examples 43 were true (measured January 1, 2027). Every name here is one its maker documents as its own; what the scan itself
 * declares is found before anyone asks here.
 */

/** SQL Server's system procedures (Microsoft Learn, "System stored procedures"), and below the families of them whose names begin alike. `sp_` alone says nothing: many a team calls its own so. */
const SERVER_PROCEDURES: ReadonlySet<string> = new Set((
  "addextendedproperty addlinkedserver addlinkedsrvlogin addlogin addmessage addrole addrolemember addserver addsrvrolemember addtype adduser addumpdevice altermessage attach_db attach_single_file_db attach_schedule " +
  "autostats bindefault bindrule bindsession bindtoken can_tlog_be_truncated catalogs certify_removable change_users_login changedbowner changeobjectowner column_privileges columns columns_ex configure createstats cycle_errorlog " +
  "databases datatype_info dbcmptlevel dboption defaultdb defaultlanguage delete_backuphistory depends describe_first_result_set describe_undeclared_parameters detach_db dropdevice dropextendedproperty droplinkedsrvlogin droplogin dropmessage " +
  "droprole droprolemember dropserver dropsrvrolemember droptype dropuser enum_oledb_providers estimate_data_compression_savings execute execute_external_script executesql fkeys foreignkeys getapplock getbindtoken grantdbaccess grantlogin " +
  "indexes indexoption invalidate_textptr invoke_external_rest_endpoint linkedservers lock lock_escalation monitor msforeachdb msforeachtable notify_operator pkeys prepare primarykeys procoption recompile refreshsqlmodule refreshview releaseapplock rename resetstatus " +
  "revokedbaccess revokelogin send_dbmail sequence_get_range server_info serveroption set_session_context setapprole setnetname settriggerorder spaceused special_columns sproc_columns start_job statistics stop_job stored_procedures table_privileges tableoption tables tables_ex " +
  "testlinkedserver unbindefault unbindrule unprepare unsetapprole updateextendedproperty updatestats validatelogins validname who who2"
).split(" "));
const SERVER_FAMILIES = /^sp_(?:help|oa(?:create|destroy|geterrorinfo|getproperty|method|setproperty|stop)|xml_(?:prepare|remove)document|trace_|cursor|fulltext_|cdc_|xtp_|query_store_|audit_|syscollector_|syspolicy_|(?:add|attach|delete|detach|purge|update)_(?:alert|category|job|notification|operator|proxy|schedule|targetservergroup)|(?:add|drop|change|refresh|start|publication|subscription)?(?:mergepublication|publication|subscription|article|distributor|distributiondb|distpublisher))/u;
/** The views that SQL Server 2000 had for tables, and that later ones still have (Microsoft Learn, "System compatibility views"). */
const SERVER_TABLES: ReadonlySet<string> = new Set("altfiles cacheobjects charsets columns comments configures constraints curconfigs databases depends devices filegroups files foreignkeys fulltextcatalogs indexes indexkeys languages lockinfo locks logins members messages objects oledbusers opentapes perfinfo permissions processes protects references remotelogins segments servers types users".split(" "));
/** Oracle's supplied object types, which are called by their own name; its packages begin with `DBMS_` or `UTL_` (PL/SQL Packages and Types Reference). */
const ORACLE_TYPES: ReadonlySet<string> = new Set("anydata anydataset anytype json_array_t json_element_t json_key_list json_object_t json_scalar_t uritype httpuritype dburitype xdburitype xmltype htp htf owa_util owa_cookie owa_text owa_opt_lock".split(" "));
/** Oracle's dictionary: what one owns, may see, or has in all, its sessions, its roles, its settings, and the views of a running server (Database Reference). */
const ORACLE_VIEWS = /^(?:(?:all|cdb|dba|user)_[a-z][\w$]*|g?v\$\w+|session_(?:context|privs|roles)|role_(?:role|sys|tab)_privs|nls_(?:database|instance|session)_parameters|xmltable|json_table|dual|cols|tabs|ind|obj|seq|syn|cat|dictionary|dict)$/u;

/** Whether a name is the engine's own, whichever engine it is. `parts` as written, from the outside in. */
export function isEngineOwn(parts: readonly string[]): boolean {
  const all = parts.map((part) => part.toLowerCase()), last = all.at(-1) ?? "", [schema, database] = [all.at(-2) ?? "", all.at(-3) ?? ""];
  // Nobody builds in the databases of SQL Server's agent, with its jobs and backups, and of its integration services.
  if (database === "msdb" || database === "ssisdb" || last === "dual" && all.length === 1) return true;
  // Oracle's supplied packages begin so, and nobody else's do.
  if (all.length > 1 && /^(?:dbms|utl)_/u.test(all[0] === "sys" ? all[1] : all[0])) return true;
  // PostgreSQL and SQLite keep these beginnings for themselves.
  if (all.length === 1 && /^(?:pg|sqlite)_/u.test(last) || schema === "pg_catalog" || schema === "performance_schema") return true;
  if (schema && schema !== "dbo" && schema !== "sys") return false;
  return last.startsWith("xp_") || last.startsWith("sp_") && SERVER_PROCEDURES.has(last.slice(3)) || SERVER_FAMILIES.test(last) || last.startsWith("sys") && SERVER_TABLES.has(last.slice(3));
}
/** Whether a script that creates no package is for Oracle nevertheless: by its type for text, its table of one row, its packages, or a command of SQL*Plus, which runs its scripts. */
export const isForOracle = (text: string): boolean => /\bvarchar2\b|\bfrom\s+dual\b|\b(?:dbms|utl)_\w+\s*\.|^[ \t]*(?:whenever\s+(?:sqlerror|oserror)|set\s+(?:serveroutput|define|verify|feedback|trimspool|termout|linesize|pagesize)|prompt|spool|accept)\b/imu.test(text);
/** Whether a name in an Oracle script is Oracle's own. */
export function isOracleOwn(parts: readonly string[]): boolean {
  const all = parts.map((part) => part.toLowerCase()).filter((part, i) => i > 0 || part !== "sys"); return all.length === 1 ? ORACLE_VIEWS.test(all[0]) : /^(?:dbms|utl)_/u.test(all[0]) || ORACLE_TYPES.has(all[0]);
}
