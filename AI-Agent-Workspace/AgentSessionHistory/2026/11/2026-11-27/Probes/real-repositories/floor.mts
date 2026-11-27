// The scan's peak memory over a folder of one small file, one kind at a time, through the standing run's own scan:
// where the floor of about 560 MiB that every corpus with PowerShell shows comes from. Run from the checkout's root:
//   npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/floor.mts
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { scanFolder } from "../../../../../../../scripts/real-repositories/scan";

const files: Record<string, string> = {
  "one.sql": "CREATE TABLE dbo.T (a int);\n",
  "one.ps1": "function Get-Thing { 1 }\n",
  "one.cs": "namespace A { public class B { } }\n",
  "one.ts": "export const a = 1;\n",
  "one.py": "def a():\n    return 1\n",
  "one.txt": "nothing to read\n"
};
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "scan-floor-"));
for (const [name, text] of Object.entries(files)) {
  const folder = path.join(scratch, name, "corpus");
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, name), text);
  const facts = await scanFolder(folder, { checkout: process.cwd(), runFolder: path.join(scratch, name, "run"), limits: { residentMegabytes: 8192, heapMegabytes: 2048, ceilingSeconds: 300 } });
  console.log(`${name}: ${facts.ending}, ${facts.wallSeconds?.toFixed(1)} s, ${((facts.peakResidentBytes ?? 0) / 1048576).toFixed(0)} MiB`);
}
fs.rmSync(scratch, { recursive: true, force: true });
