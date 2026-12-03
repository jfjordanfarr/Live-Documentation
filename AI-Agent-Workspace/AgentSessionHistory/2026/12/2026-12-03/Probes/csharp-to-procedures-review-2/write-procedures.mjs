// Writes one script for each procedure the fixture's cases name, so that a name read shows as a line to its file.
import * as fs from "node:fs";
import path from "node:path";

const folder = process.argv[2];
fs.mkdirSync(folder, { recursive: true });
const names = [
  "ControlProc", "HiddenByField", "RealLoadByField", "OuterConstant", "RealFromException", "ReviewAligned", "LegacyNeverRun",
  "CurrentRun", "UndefinedSymbolRun", "UndefinedSymbolProc", "SymbolOrTrueIf", "SymbolOrTrueElse", "FirstTextOverwritten",
  "SecondTextRun", "SaveViaArchive", "BaseRunNeverReached", "AuditedRun", "PrivateNestedMiss", "HelperFieldNeverRun",
  "LedgerPlain", "LedgerGeneric", "LedgerLogNeverRun", "AdapterTextReplaced", "AdapterNewCommand", "FormFeedRun",
  "FormFeedProc", "VerticalTabRun", "VerticalTabProc", "NoBreakSpaceRun", "NoBreakSpaceProc", "LineSeparatorRun",
  "LineSeparatorProc", "ByteOrderMarkProc", "BinaryCommandProc"
];
for (const name of names) {
  fs.writeFileSync(path.join(folder, `dbo.${name}.sql`), `CREATE PROCEDURE dbo.${name}\nAS\nBEGIN\n    SELECT 1 AS Ran;\nEND\nGO\n`, "utf8");
}
fs.writeFileSync(path.join(folder, "archive.SaveViaArchive.sql"), "CREATE PROCEDURE archive.SaveViaArchive\nAS\nBEGIN\n    SELECT 1 AS Ran;\nEND\nGO\n", "utf8");
