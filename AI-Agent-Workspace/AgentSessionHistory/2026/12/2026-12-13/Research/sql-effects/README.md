# Can the stored scan distinguish a read from an insert?

[December 13, Turn 12](../../2026-12-13.1.record.md#turn-12) · [Reproduce](compare.cjs) with `node AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/sql-effects/compare.cjs` at the repository root.

Two fresh directories contained the same table and a procedure with the same name. In one the procedure selects every row from dbo.Payment. In the other it inserts one row into dbo.Payment. We padded the shorter statement with spaces before the semicolon to hold the file length steady. The scanner read the scripts as text. Neither ran.

Both exports named the procedure and the dependency on the table. **The two entire scan.fpk files were identical**, 551 bytes apiece, SHA-256 `15d35dae7a22236cbe853a382c2fb150566392d2bc199ce01fcef4ade548917f`. Their Markdown also matched. The [SQL reader](../../../../../../../packages/engine/src/live-docs/adapters/sql.ts#L52) uses the verb when resolving a name. For these resolved dependencies it [retains the object name and target](../../../../../../../packages/engine/src/live-docs/adapters/sql.ts#L73). There is no way for a viewer of these bytes to distinguish the two effects.

In the Payments study, the scan names dbo.Payment and CENTRAL.ACCOUNT, the latter by contract. The [posting procedure](../../../../../../../tests/integration/programs/csharp/estate/Database/SqlServer/dbo.usp_PostPayment.sql#L12) inserts a payment, then reads a balance from the other system. This comes from inspecting the source. The [lookup operation](../../Probes/untold/README.md#what-the-source-adds) uses a different path.

An honest first visual question would be which tables a script names. Showing a possible write would first require evidence for the action and the statement that supplied it in the shared stored form. A statement alone still cannot tell us that a branch ran, a transaction committed or how many rows changed.
