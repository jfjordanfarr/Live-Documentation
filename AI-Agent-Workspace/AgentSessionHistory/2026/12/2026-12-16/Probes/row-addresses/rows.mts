// Prints each row of a scan with its heading, the two facts kept for it, and its address. Usage: rows.mts <scan.fpk> [path filter]
import * as fs from "node:fs";
import { addressOfRow, formatAddress } from "@live-documentation/engine/live-docs/address";
import { graphOf, readScan } from "@live-documentation/stored-form";
const read = await readScan(new Uint8Array(fs.readFileSync(process.argv[2])));
if (!read.ok) throw new Error(JSON.stringify(read));
const graph = graphOf(read.value);
for (const file of Object.values(graph.files)) {
  if (process.argv[3] && !file.codePath.includes(process.argv[3])) continue;
  for (const row of file.symbols) {
    const address = addressOfRow(file, row);
    console.log(`${String(row.sourceLine ?? "").padStart(4)} ${row.kind.padEnd(12)} ${row.name.padEnd(38)} owner=${row.owner ?? "-"} params=${row.reducedParameters ?? "-"}  =>  ${address ? formatAddress(address) : "(no address of its own)"}`);
  }
}
