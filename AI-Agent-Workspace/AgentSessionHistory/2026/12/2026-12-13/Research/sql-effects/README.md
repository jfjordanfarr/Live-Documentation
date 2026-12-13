# Can the stored scan distinguish a read from an insert?

[December 13, Turn 12](../../2026-12-13.1.record.md#turn-12) · [Reproduce](compare.cjs) with `node AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/sql-effects/compare.cjs` at the repository root.

Two fresh directories contained the same table and a procedure with the same name. In one the procedure selects every row from dbo.Payment. In the other it inserts one row into dbo.Payment. We padded the shorter statement with spaces before the semicolon to hold the file length steady. The scanner read the scripts as text. Neither ran.

Both exports named the procedure and the dependency on the table. **The two entire scan.fpk files were identical**, 551 bytes apiece, SHA-256 `15d35dae7a22236cbe853a382c2fb150566392d2bc199ce01fcef4ade548917f`. Their Markdown also matched. The [SQL reader](../../../../../../../packages/engine/src/live-docs/adapters/sql.ts#L52) uses the verb when resolving a name. For these resolved dependencies it [retains the object name and target](../../../../../../../packages/engine/src/live-docs/adapters/sql.ts#L73). There is no way for a viewer of these bytes to distinguish the two effects.

In the Payments study, the scan names dbo.Payment and CENTRAL.ACCOUNT, the latter by contract. The [posting procedure](../../../../../../../tests/integration/programs/csharp/estate/Database/SqlServer/dbo.usp_PostPayment.sql#L12) inserts a payment, then reads a balance from the other system. This comes from inspecting the source. The [lookup operation](../../Probes/untold/README.md#what-the-source-adds) uses a different path.

An honest first visual question would be which tables a script names. Showing a possible write would first require evidence for the action and the statement that supplied it in the shared stored form. A statement alone still cannot tell us that a branch ran, a transaction committed or how many rows changed.

## Which database is that window in?

The [comparison by caller](../../Probes/scale/README.md#what-can-we-follow) revealed a different limit. The board connects a MySQL query to a SQL Server table. At WebsitePanel Trunk `eccd6a10b`, [PowerDNS.cs](https://github.com/ShaneMcC/websitepanel/blob/eccd6a10beb988b6fec884e8e8ef1b078c15a516/WebsitePanel/Trunk/Sources/WebsitePanel.Providers.DNS.PowerDNS/PowerDNS.cs#L176-L190) looks up `name` in `domains`. The [called method](https://github.com/ShaneMcC/websitepanel/blob/eccd6a10beb988b6fec884e8e8ef1b078c15a516/WebsitePanel/Trunk/Sources/WebsitePanel.Providers.DNS.PowerDNS/PowerDNS.cs#L637-L651) creates a MySQL connection and command. The [proposed destination](https://github.com/ShaneMcC/websitepanel/blob/eccd6a10beb988b6fec884e8e8ef1b078c15a516/WebsitePanel/Trunk/Database/install_db.sql#L1111-L1127) creates a SQL Server table with `DomainName` and no `name`. The query does not refer to that table directly. A strict pass on the previous hand-checked sample had no test for this pair.

A scan of just this file, the two callers of stored procedures and the install script reproduced the link. That rules out an intervening project file in this reading. Then [a smaller comparison](provider.cjs) held both imports, the table, public signatures, source lengths and the actual query constant. The table in this control has the right column. The only change between inputs was the provider used to construct the connection and command, with spaces to keep the length. No source ran. Repeat at the workspace root after building.

```sh
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node --import tsx AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/sql-effects/provider.cjs
```

[Both provider scans](providers.tsv) were 595 bytes and identical. Both drew a named link to `dbo.Domains`. Changing only the query's table from Domains to Members removed the link. A viewer of these scans cannot tell which provider was used.

The [owner actually crosses database engines](../../../../11/2026-11-19/2026-11-19.1.record.md#L720) via OPENQUERY. Further work should check the provider at the particular command, including when the same file uses two providers. Keep tests for explicit bridges, unknown providers and a shared solution containing separate products. [Location alone fails](../../../2026-12-04/Probes/sql-database-bounds/README.md#L354). Preserve the [unconfirmed name](../../../../10/2026-10-09/2026-10-09.1.record.md#L688) if the evidence contradicts a proposed destination.
