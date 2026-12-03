// Holds the stored forms of a copied runs folder to the standing run's procedure oracles, as the run itself does.
// Usage: npx tsx rescore.mts <runs folder>
import fs from "node:fs";
import path from "node:path";
import { readScan } from "@live-documentation/stored-form";

import { checkProcedures, type ProcedureOracle } from "../../../../../../../scripts/real-repositories/expectations";

const runs = process.argv[2];
const expectations = path.resolve(import.meta.dirname, "../../../../../../../scripts/real-repositories/expectations");
for (const file of fs.readdirSync(expectations).sort()) {
  const name = file.replace(/\.procedures\.json$/u, "");
  const oracle = JSON.parse(fs.readFileSync(path.join(expectations, file), "utf8")) as ProcedureOracle;
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(runs, name, "scan.fpk"))));
  if (!read.ok) throw new Error(read.reason);
  const verdict = checkProcedures(oracle, read.value.files);
  console.log(name, JSON.stringify({ joined: verdict.joined, leftAlone: verdict.leftAlone, knownMisses: verdict.knownMisses, knownMissesJoined: verdict.knownMissesJoined, broken: verdict.broken.map((place) => `${place.id} ${place.found}`) }));
}
