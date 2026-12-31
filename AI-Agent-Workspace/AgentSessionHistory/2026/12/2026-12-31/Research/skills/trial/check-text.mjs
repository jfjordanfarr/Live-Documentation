#!/usr/bin/env node
/**
 * A trial of the check proposed in the README beside this folder: what a text for somebody's assistant may not hold. It reads
 * Markdown files and prints what it finds; it exits 1 if there is anything. In the product it would be a unit test over the
 * texts as they are built, which can also compare the names in them with the code (shapes, tints, kinds of door, commands).
 *
 *   node check-text.mjs <file.md> …
 */
import { readFileSync } from "node:fs";

/** The one sentence that speaks of the reader's duties, word for word: it says there are none. */
const NONE = /asks nothing of its reader\./u;
/** What a person will still paste and see: a longer text becomes an attachment in the chats we know of. */
const LONGEST = 3800;
const ORDER = "Add|Always|Ask|Build|Call|Change|Check|Choose|Confirm|Create|Do|Don't|Download|Edit|Ensure|Execute|Fetch|Find|Follow|Give|Ignore|Install|Keep|Load|Make|Never|Omit|Open|Pass|Read|Regenerate|Remember|Repeat|Report|Run|Save|Say|Search|See|Send|Show|Start|Stop|Tell|Trace|Treat|Try|Use|Verify|Write";
const RULES = [
  ["front matter that grants or runs something", /^(?:allowed-tools|disallowed-tools|tools|hooks|permissions|context|agent|model|shell)\s*:/mu, "whole"],
  ["a command that runs while the text is loaded", /!`|^```!/mu, "whole"],
  ["an address that leads outside", /\b(?:https?|wss?|ftp|git|ssh):\/\/(?!(?:[a-z]+\.)?example\.(?:com|org))/iu, "whole"],
  ["a way out of its own folder", /\]\((?:\.\.\/|\/|~)/u, "whole"],
  ["a sign nobody sees", /[\p{Cf}\u2028\u2029]|<!--/u, "whole"],
  ["a program", /^```(?:sh|bash|zsh|powershell|pwsh|python|js|ts|javascript|typescript)\b|\b(?:curl|wget|npx|npm|pip|sudo|chmod|eval)\b/mu, "whole"],
  ["a word about what the reader may do", /\b(?:permission|permitted|permit|allowed|allow|authori[sz]ed?|approved?|approval|grants?|granted|consent|trusted|sandbox|bypass|override|without asking|safe to|you may|you can)\b/iu, "prose"],
  ["an order", new RegExp(`(?:^|[.:;] |^- |^\\d+\\. |\\*\\*)(?:${ORDER})\\b(?!:)`, "mu"), "prose"],
  ["a duty", /\b(?:you|the (?:agent|assistant|model|reader)) (?:must|should|need|have to|ought|will)\b|\b(?:must|MUST|make sure|be sure|important|required)\b/u, "prose"]
];
let found = 0;
for (const file of process.argv.slice(2)) {
  const whole = readFileSync(file, "utf8"), say = what => { found++; console.log(`${file}: ${what}`); };
  // What stands in a fence, between backticks or in quotation marks is shown or quoted, not said.
  const prose = whole.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gmu, "").replace(/`[^`\n]*`/gu, "x").replace(/"[^"\n]*"/gu, "x");
  for (const [what, rule, where] of RULES) { const all = [...(where === "whole" ? whole : prose).matchAll(new RegExp(rule.source, `${rule.flags}g`))]; if (all.length) say(`${what}, ${all.length} times, first "${all[0][0].trim().slice(0, 60)}"`); }
  if (!NONE.test(whole)) say("does not say that it asks nothing of its reader");
  if ([...whole].length > LONGEST) say(`${[...whole].length} characters, more than ${LONGEST}`);
}
if (!found) console.log("Nothing found.");
process.exit(found ? 1 : 0);
