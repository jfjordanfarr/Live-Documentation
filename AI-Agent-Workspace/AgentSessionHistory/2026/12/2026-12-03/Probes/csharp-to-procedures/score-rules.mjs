// Scores the README's rules on the oracles, by the syntax the census recorded at each sampled place. A rule only
// proposes a name; the name then binds as the C# reader binds one today (openings.ts: matchSqlObject, bindSqlName): a
// one-part name to the procedures created in schema dbo or with no schema, a two-part name to its schema's. Where the
// census's syntax is narrower than the rule as the README states it, the place is listed in STATED by hand, with why.
// Usage: node score-rules.mjs <oracle.json>...
import fs from "node:fs";

const COMMAND_TYPES = /(?:Command|DataAdapter)$/u;
// Places the rules as stated cover and the census's approximations of them did not, each read by hand.
const STATED = {
  "appleseed-025": { rule: "R2", why: "CommandType set in a nested initializer, SelectCommand = { CommandType = … }" },
  "appleseed-026": { rule: "R2", why: "CommandText given a conditional whose two branches are literals; CommandType set on cmd on the next statement" }
};
const name = (s) => s.truth.procedure;
const literalish = (s) => s.held === "literal" || s.held === "const" || s.held === "built from literals" || s.held === "built from consts";
const rules = {
  R0: (s) => (s.syntax.execNames ?? []).length > 0,
  R1: (s) => s.syntax.kind === "call" && s.syntax.spArgIndex !== undefined && s.syntax.argIndex === s.syntax.spArgIndex + 1 && literalish(s),
  R2: (s) => ((s.syntax.kind === "ctor" && COMMAND_TYPES.test(s.syntax.type ?? "") && s.syntax.argIndex === 0) || s.syntax.kind === "commandtext") && s.syntax.spOnVariable && literalish(s) || STATED[s.id]?.rule === "R2",
  R3: (s) => Boolean(s.syntax.wrapper) && literalish(s)
};
function binds(s) {
  // The written name's parts: a schema when written; the procedures it binds to by today's rule.
  const written = s.expression.replace(/^"|"$/gu, "");
  const parts = written.split(".");
  const schema = parts.length > 1 ? parts[parts.length - 2].replace(/^\[|\]$/gu, "").toLowerCase() : null;
  const defs = s.truth.definedAt ?? [];
  if (schema) return defs.filter((d) => (d.schema ?? "dbo").toLowerCase() === schema);
  return defs.filter((d) => d.schema === null || d.schema.toLowerCase() === "dbo");
}
const report = {};
for (const file of process.argv.slice(2)) {
  const oracle = JSON.parse(fs.readFileSync(file, "utf8"));
  const out = {};
  for (const [rule, applies] of Object.entries({ ...rules, "R1+R2+R3": (s) => rules.R1(s) || rules.R2(s) || rules.R3(s), "all with R0": (s) => rules.R0(s) || rules.R1(s) || rules.R2(s) || rules.R3(s) })) {
    const t = { "joined rightly": 0, "joined wrongly": 0, "named, created nowhere": 0, "proposed, binds to nothing": 0, missed: 0, "rightly left alone": 0 };
    for (const s of oracle.sample) {
      const call = s.truth.kind === "call";
      if (!applies(s)) { t[call && s.truth.definedAt.length ? "missed" : "rightly left alone"]++; continue; }
      if (!call) { t["joined wrongly"]++; continue; }
      if (!s.truth.definedAt.length) { t["named, created nowhere"]++; continue; }
      t[binds(s).length ? "joined rightly" : "proposed, binds to nothing"]++;
    }
    out[rule] = t;
  }
  const calls = oracle.sample.filter((s) => s.truth.kind === "call" && s.truth.definedAt.length);
  out.wiresPerJoinedCall = calls.length ? +(calls.reduce((n, s) => n + binds(s).length, 0) / calls.length).toFixed(2) : 0;
  report[oracle.repository] = out;
}
console.log(JSON.stringify(report, null, 1));
