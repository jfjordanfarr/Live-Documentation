/**
 * What belongs to a database's engine itself: its catalog, its supplied procedures and packages. A script that names one is
 * complete as it stands, and a map that marks the name as unanswered cries wolf. Of 455 such marks on the seventeen published
 * examples 43 were true (measured January 1, 2027). Every name here is one its maker documents as its own; what the scan itself
 * declares is found before anyone asks here.
 */
import type { SqlEngine } from "./coreTypes";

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
const SERVER_TABLES: ReadonlySet<string> = new Set("altfiles cacheobjects charsets columns comments configures constraints curconfigs databases depends filegroups foreignkeys fulltextcatalogs indexes indexkeys lockinfo objects oledbusers opentapes perfinfo processes protects remotelogins".split(" "));
/** More of them, which a team may well have called a table of its own. In SQL Server the engine's own one is meant even then; elsewhere there is none. */
const SERVER_EVERYDAY_TABLES: ReadonlySet<string> = new Set("devices files languages locks logins members messages permissions references segments servers types users".split(" "));
/** Oracle's supplied object types, which are called by their own name; its packages begin with `DBMS_` or `UTL_` (PL/SQL Packages and Types Reference). */
const ORACLE_TYPES: ReadonlySet<string> = new Set("anydata anydataset anytype json_array_t json_element_t json_key_list json_object_t json_scalar_t uritype httpuritype dburitype xdburitype xmltype htp htf owa_util owa_cookie owa_text owa_opt_lock".split(" "));
/**
 * What Oracle lists of what one owns and of what one may see: `USER_TABLES`, `ALL_TABLES` (Database Reference, "Static Data
 * Dictionary Views"). By name, and not by how they begin: many a team has its own `user_roles` and `user_profiles`, and a name
 * taken for Oracle's is a line that the map does not draw. Left out are those that a team may well use itself, like `user_policies`.
 */
const ORACLE_LISTS: ReadonlySet<string> = new Set((
  "advisor_findings advisor_log advisor_tasks all_tables arguments assemblies associations attribute_transformations audit_object audit_policies audit_session audit_statement audit_trail base_table_mviews blockchain_tables catalog " +
  "change_notification_regs clu_columns cluster_hash_expressions clusters col_comments col_pending_stats col_privs col_privs_made col_privs_recd coll_types cons_columns cons_obj_columns constraints datapump_jobs db_links " +
  "def_audit_opts dependencies dim_attributes dim_child_of dim_hierarchies dim_join_key dim_level_key dim_levels dimensions directories editioned_types editioning_view_cols editioning_view_cols_ae editioning_views editioning_views_ae " +
  "encrypted_columns error_translations errors errors_ae evaluation_contexts extents external_locations external_tables flashback_archive flashback_archive_tables flashback_txn_report free_space histograms host_aces identifiers " +
  "immutable_tables ind_columns ind_expressions ind_partitions ind_pending_stats ind_statistics ind_subpartitions indexes indextype_arraytypes indextype_comments indextype_operators indextypes internal_triggers java_arguments " +
  "java_classes java_fields java_methods jobs join_ind_columns json_columns json_dataguides libraries lob_partitions lob_subpartitions lob_templates lobs log_group_columns log_groups method_params method_results " +
  "mining_model_attributes mining_models mview_aggregates mview_analysis mview_comments mview_detail_partition mview_detail_relations mview_joins mview_keys mview_logs mview_refresh_times mviews nested_table_cols nested_tables " +
  "network_acl_privileges obj_audit_opts object_size object_tables object_usage objects objects_ae opancillary oparguments opbindings operator_comments operators outline_hints outlines parallel_execute_chunks parallel_execute_tasks " +
  "part_col_statistics part_histograms part_indexes part_key_columns part_lobs part_tables partial_drop_tabs password_limits pending_conv_tables plsql_coll_types plsql_object_settings plsql_type_attrs plsql_types policy_contexts " +
  "policy_groups private_temp_tables procedures proxies queue_schedules queue_subscribers queue_tables queues recyclebin refresh_children refs registered_mviews resource_limits resumable rewrite_equivalences role_privs " +
  "scheduler_chain_rules scheduler_chain_steps scheduler_chains scheduler_credentials scheduler_db_dests scheduler_dests scheduler_external_dests scheduler_file_watchers scheduler_global_attribute scheduler_group_members " +
  "scheduler_groups scheduler_incompats scheduler_job_args scheduler_job_classes scheduler_job_dests scheduler_job_log scheduler_job_run_details scheduler_jobs scheduler_notifications scheduler_program_args scheduler_programs " +
  "scheduler_resources scheduler_rsc_constraints scheduler_running_chains scheduler_running_jobs scheduler_schedules scheduler_window_details scheduler_window_groups scheduler_window_log scheduler_windows secondary_objects segments " +
  "sequences source source_ae sqlj_type_attrs sqlj_type_methods sqlj_types sqlset sqlset_binds sqlset_plans sqlset_references sqlset_statements sqltune_plans stat_extensions stored_settings subpart_col_statistics subpart_histograms " +
  "subpart_key_columns subpartition_templates synonyms sys_privs tab_col_statistics tab_cols tab_columns tab_comments tab_histgrm_pending_stats tab_histograms tab_identity_cols tab_modifications tab_partitions tab_pending_stats " +
  "tab_privs tab_privs_made tab_privs_recd tab_stat_prefs tab_statistics tab_stats_history tab_subpartitions tables tablespaces trigger_cols trigger_ordering triggers triggers_ae ts_quotas tstz_tab_cols tstz_tables tune_mview " +
  "type_attrs type_methods type_versions types unused_col_tabs updatable_columns users ustats varrays views views_ae wallet_aces warning_settings xml_indexes xml_schemas xml_tab_cols xml_tables xml_view_cols xml_views " +
  "xternal_loc_partitions xternal_part_tables xternal_tab_partitions zonemaps"
).split(" "));
/** The same of everything there is, which no team names its own tables like, a running server's views, one's session, roles and settings, and what `FROM` may name without a table. */
const ORACLE_VIEWS = /^(?:(?:cdb|dba)_[a-z][\w$]*|g?v\$\w+|session_(?:context|privs|roles)|role_(?:role|sys|tab)_privs|nls_(?:database|instance|session)_parameters|xmltable|json_table|dual)$/u;

/** Whether a name is the engine's own, whichever engine it is where `engine` is not known. `parts` as written, from the outside in. */
export function isEngineOwn(parts: readonly string[], engine?: SqlEngine): boolean {
  const all = parts.map((part) => part.toLowerCase()), last = all.at(-1) ?? "", [schema, database] = [all.at(-2) ?? "", all.at(-3) ?? ""];
  // Nobody builds in the databases of SQL Server's agent, with its jobs and backups, and of its integration services.
  if (database === "msdb" || database === "ssisdb" || last === "dual" && all.length === 1) return true;
  // Oracle's supplied packages begin so, and nobody else's do.
  if (all.length > 1 && /^(?:dbms|utl)_/u.test(all[0] === "sys" ? all[1] : all[0])) return true;
  // PostgreSQL and SQLite keep these beginnings for themselves.
  if (all.length === 1 && /^(?:pg|sqlite)_/u.test(last) || schema === "pg_catalog" || schema === "performance_schema") return true;
  if (schema && schema !== "dbo" && schema !== "sys") return false;
  return last.startsWith("xp_") || last.startsWith("sp_") && SERVER_PROCEDURES.has(last.slice(3)) || SERVER_FAMILIES.test(last) || last.startsWith("sys") && (SERVER_TABLES.has(last.slice(3)) || engine === "sqlserver" && SERVER_EVERYDAY_TABLES.has(last.slice(3)));
}
/** Whether a script that creates no package is for Oracle nevertheless: by its type for text, its table of one row, its packages, or a command of SQL*Plus, which runs its scripts. */
export const isForOracle = (text: string): boolean => /\bvarchar2\b|\bfrom\s+dual\b|\b(?:dbms|utl)_\w+\s*\.|^[ \t]*(?:whenever\s+(?:sqlerror|oserror)|set\s+(?:serveroutput|define|verify|feedback|trimspool|termout|linesize|pagesize)|prompt|spool|accept)\b/imu.test(text);
/** Whether a name in an Oracle script is Oracle's own. */
export function isOracleOwn(parts: readonly string[]): boolean {
  const all = parts.map((part) => part.toLowerCase()).filter((part, i) => i > 0 || part !== "sys"); return all.length === 1 ? ORACLE_VIEWS.test(all[0]) || /^(?:all|user)_/u.test(all[0]) && ORACLE_LISTS.has(all[0].slice(all[0].indexOf("_") + 1)) : /^(?:dbms|utl)_/u.test(all[0]) || ORACLE_TYPES.has(all[0]);
}
