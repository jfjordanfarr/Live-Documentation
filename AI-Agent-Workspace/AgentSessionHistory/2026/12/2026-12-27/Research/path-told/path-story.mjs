// A found path written as a story of the board: node path-story.mjs <inspect.json> <board.md> <out.md>
import fs from "node:fs";
const [found, board, out] = process.argv.slice(2), path = JSON.parse(fs.readFileSync(found, "utf8")), text = fs.readFileSync(board, "utf8");
const things = [...text.matchAll(/#### `([^`]+)`\n(?:- .*\n)*?- From: `([^`]+)`/gu)].map(([, name, folder]) => ({ name, folder }));
const systemOf = file => things.filter(t => file.startsWith(`${t.folder}/`)).sort((a, b) => b.folder.length - a.folder.length)[0]?.name;
const first = words => words?.replace(/\s+/gu, " ").match(/^.*?[.!?](?= |$)/u)?.[0] ?? words;
const name = file => file.split("/").pop();
const rows = hop => { const names = [...new Set(hop.references.map(r => r.toSymbol?.replace(/^symbol-/u, "")).filter(n => n && n.length < 20).map(n => n[0].toUpperCase() + n.slice(1)))]; return names.length ? `: ${names.join(", ")}.` : "."; };
const steps = [];
path.nodes.forEach((node, i) => {
  const hop = path.hops[i - 1], here = systemOf(node.codePath), before = i && systemOf(path.nodes[i - 1].codePath);
  const labels = [...new Set((hop?.references ?? []).map(r => r.label.replace(/^.*?\.(?=(GET|POST|PUT|DELETE) )|^(App|Web)\./u, "")))].slice(0, 2).join(" and ");
  const said = hop ? `${name(path.nodes[i - 1].codePath)} uses ${labels || name(node.codePath)}.` : "";
  if (i && here !== before) steps.push([`\`${before}\` to \`${here}\``, said]);
  steps.push([`\`${node.codePath}\``, first(node.description) ?? (i && here !== before ? `${name(node.codePath)}${rows(hop)}` : said)]);
});
const title = `From ${name(path.nodes[0].codePath)} to ${name(path.nodes.at(-1).codePath)}`;
fs.writeFileSync(out, text.replace(/\n## Stories\n/u, `\n## Stories\n\n### ${title}\n\n${steps.map(([at, words], i) => `${i + 1}. ${at}: ${words}`).join("\n")}\n`));
console.log(title, "\n" + steps.map(([at, words], i) => `${i + 1}. ${at}: ${words}`).join("\n"));
