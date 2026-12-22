// Sizes only: reads each reply's token counts from a session log and says how full the context was and where it was cut.
import fs from "node:fs"; import readline from "node:readline";
for (const f of process.argv.slice(2)) {
  let prev = 0, seen = new Set(), steps = [], cuts = [], out = 0, fresh = 0, n = 0, first;
  for await (const line of readline.createInterface({ input: fs.createReadStream(f) })) {
    if (!line.includes('"usage"')) continue; let o; try { o = JSON.parse(line); } catch { continue; }
    const u = o.message?.usage, id = o.message?.id; if (!u || !id || seen.has(id) || (o.isSidechain && !f.includes("subagents"))) continue; seen.add(id);
    const size = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0); if (!size) continue; first ??= size;
    n++; out += u.output_tokens ?? 0; fresh += Math.max(0, size - prev);
    if (size < prev * 0.6) cuts.push([o.timestamp?.slice(5, 16), Math.round(prev / 1000), Math.round(size / 1000)]);
    prev = size;
  }
  console.log(f.split("/").pop(), { replies: n, first: Math.round(first / 1000), now: Math.round(prev / 1000), cuts: cuts.length, writtenK: Math.round(out / 1000), takenInK: Math.round(fresh / 1000) }); console.log(cuts.map((c) => `${c[0]} ${c[1]}k→${c[2]}k`).join("; "));
}
