// The rules over a whole census rather than the sample: how many places each would propose, and how many of those
// name a procedure some `.sql` file creates and that today's binding reaches. Not an oracle: no place here was read
// by hand beyond the sample. Usage: node population.mjs <census.json>...
import fs from "node:fs";

const COMMAND_TYPES = /(?:Command|DataAdapter)$/u;
const literalish = (p) => p.held === "literal" || p.held === "const" || p.held === "built from literals" || p.held === "built from consts";
const rules = {
  R0: (p) => p.execNames.length > 0,
  R1: (p) => p.ctx.kind === "call" && p.ctx.spArgIndex !== undefined && p.ctx.argIndex === p.ctx.spArgIndex + 1 && literalish(p),
  R2: (p) => ((p.ctx.kind === "ctor" && COMMAND_TYPES.test(p.ctx.type ?? "") && p.ctx.argIndex === 0) || p.ctx.kind === "commandtext") && p.spOnVariable && literalish(p),
  R3: (p) => Boolean(p.wrapper) && literalish(p)
};
for (const file of process.argv.slice(2)) {
  const census = JSON.parse(fs.readFileSync(file, "utf8"));
  const defs = new Map();
  for (const d of census.definitions) defs.set(d.name.toLowerCase(), [...(defs.get(d.name.toLowerCase()) ?? []), d]);
  const row = { places: census.places.length };
  for (const [rule, applies] of Object.entries(rules)) {
    const proposed = census.places.filter(applies);
    const bound = proposed.filter((p) => {
      const written = (p.value ?? "").trim().split(".");
      const schema = written.length > 1 ? written[written.length - 2].replace(/^\[|\]$/gu, "").toLowerCase() : null;
      return (defs.get((p.named ?? "").toLowerCase()) ?? []).some((d) => (schema ? (d.schema ?? "dbo").toLowerCase() === schema : d.schema === null || d.schema.toLowerCase() === "dbo"));
    });
    row[rule] = { proposed: proposed.length, bindsToACreatedProcedure: bound.length };
  }
  row.inNoRule = census.places.filter((p) => !Object.values(rules).some((r) => r(p))).map((p) => `${p.file}:${p.line} ${p.expression.slice(0, 50)}`);
  console.log(census.root.split("/").pop(), JSON.stringify(row, null, 1));
}
