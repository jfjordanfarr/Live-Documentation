// How much of a piece is silence, where it falls, and what stands behind it in the history.
import fs from "node:fs";
const S = "/workspaces/Live-Documentation/packages/explorer/src/client/scene/sound/";
const { matterOf } = await import(S + "matter.ts"), { writer } = await import(S + "written.ts"), { FIRST } = await import(S + "piece.ts"), { songOf, takeOf } = await import(S + "song.ts"), { Recording, STRETCH } = await import(S + "recording.ts"), { REACH } = await import(S + "mixer.ts"), { RATE } = await import(S + "mp3.ts"), { nightOf } = await import(S + "calendar.ts");
const DAY = 864e5, q = (a: number[], p: number) => a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] : NaN;
const rank = (a: number[]) => { const o = a.map((v, i) => [v, i] as const).sort((x, y) => x[0] - y[0]), r = new Array(a.length); for (let i = 0; i < o.length;) { let j = i; while (j < o.length && o[j][0] === o[i][0]) j++; for (let k = i; k < j; k++) r[o[k][1]] = (i + j - 1) / 2; i = j; } return r; };
const corr = (a: number[], b: number[]) => { const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n; let c = 0, va = 0, vb = 0; for (let i = 0; i < n; i++) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; } return c / Math.sqrt(va * vb); };
const out: any[] = [];
for (const name of process.argv.slice(2)) {
  const data = JSON.parse(fs.readFileSync(`${import.meta.dirname}/data/${name}.json`, "utf8")), matter = matterOf(data), write = writer(matter), { moments, files } = matter;
  // Changes nobody can hear: every file they touch has a voice that is mute, or no voice.
  const mute = (f: number) => { const k = files.get(f)?.kind; return !k || FIRST.voices[k].loud < 0.02; }, touched = (m: any) => [...m.came, ...m.changed, ...m.left];
  const silentChanges = moments.filter((m: any) => touched(m).every(mute)).length, noFile = moments.filter((m: any) => !touched(m).length).length, muteFiles = [...files.keys()].filter(mute).length, touches = moments.reduce((s: number, m: any) => s + touched(m).length, 0), muteTouches = moments.reduce((s: number, m: any) => s + touched(m).filter(mute).length, 0);
  const night = nightOf(moments.map((m: any) => m.at));
  console.log(`\n## ${name}: ${moments.length} changes, ${new Date(moments[0].at).toISOString().slice(0, 10)} to ${new Date(moments.at(-1).at).toISOString().slice(0, 10)}; mute files ${muteFiles}/${files.size}; changes of mute files only ${silentChanges} (${(100 * silentChanges / moments.length).toFixed(1)}%), of no file ${noFile}; touches mute ${(100 * muteTouches / touches).toFixed(1)}%`);
  for (const speed of ["years", "months", "weeks", "days", "each"]) {
    const w = write({ id: 0, settings: FIRST, speed, retune: false }); if (w.speed !== speed) { console.log(speed, "not offered"); continue; }
    const { piece } = w, { score } = piece, notes = score.notes.filter((n: any) => FIRST.voices[n.voice].loud >= 0.02);
    // Onset gaps (between notes that are not mute).
    const on = notes.map((n: any) => n.at), gaps = on.slice(1).map((t: number, i: number) => t - on[i]);
    // By ear: the recording itself.
    let rms: Float32Array | null = null; if (score.length < 1500) { const song = songOf(data, matter, w, { ...FIRST, reach: REACH }), t = takeOf(song), rec = new Recording(t.piece, t.length, t.how, t.seats), FR = Math.round(RATE * 0.05), list: number[] = []; let acc = 0, n = 0; for (let s = rec.next(); s; s = rec.next()) for (let i = 0; i < STRETCH; i++) { acc += s[0][i] ** 2 + s[1][i] ** 2; if (++n === FR) { list.push(Math.sqrt(acc / 2 / FR)); acc = n = 0; } } rms = Float32Array.from(list.slice(0, Math.ceil(score.length / 0.05))); }
    let ear = ""; const row: any = { name, speed, long: score.length, notes: notes.length };
    if (rms) { const loud = q([...rms], 0.95), below = (db: number) => rms!.filter(v => v < loud * 10 ** (db / 20)).length / rms!.length; const th = loud * 10 ** (-40 / 20); const runs: { at: number; long: number }[] = []; let from = -1; rms.forEach((v, i) => { if (v < th) { if (from < 0) from = i; } else if (from >= 0) { runs.push({ at: from * 0.05, long: (i - from) * 0.05 }); from = -1; } }); if (from >= 0) runs.push({ at: from * 0.05, long: (rms.length - from) * 0.05 });
      row.silent30 = below(-30); row.silent40 = below(-40); row.silent50 = below(-50); row.runs = runs; const r1 = runs.filter(r => r.long >= 1); row.pauses = r1.length; row.longest = Math.max(0, ...runs.map(r => r.long)); ear = `silent(<-40dB of loud) ${(100 * row.silent40).toFixed(1)}%, (<-30) ${(100 * row.silent30).toFixed(1)}%, pauses>=1s ${r1.length}, longest ${row.longest.toFixed(1)}s`; }
    // Real pauses and what they become: for each gap between consecutive changes that are heard, how long in the piece.
    const heardMoments = moments.map((m: any, k: number) => ({ at: m.at, k })).filter(({ k }: any) => !touched(moments[k]).every(mute));
    // When a moment is told: the stroke at or just before it.
    const told = [...piece.told].sort((a: any, b: any) => a.at - b.at), toldOf = new Map<number, number>(); told.forEach((t: any) => toldOf.set(t.moment, t.at));
    const known = [...toldOf].sort((a, b) => a[0] - b[0]); const real: number[] = [], sung: number[] = [], where: [number, number, number][] = []; for (let i = 1; i < known.length; i++) { const g = (moments[known[i][0]].at - moments[known[i - 1][0]].at) / DAY, s = known[i][1] - known[i - 1][1]; if (g > 0) { real.push(g); sung.push(s); where.push([known[i - 1][0], g, s]); } }
    const bins = [[7, 14], [14, 31], [31, 92], [92, 366], [366, 1e9]] as const, by = bins.map(([a, b]) => { const s = sung.filter((_, i) => real[i] >= a && real[i] < b); return s.length ? `${a}-${b > 1e6 ? "" : b}d: n=${s.length} ${q(s, 0.5).toFixed(2)}s [${Math.min(...s).toFixed(1)}-${Math.max(...s).toFixed(1)}]` : `${a}+: none`; });
    const big = where.sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, g, s]) => `${new Date(moments[k].at).toISOString().slice(0, 10)} ${g.toFixed(0)}d -> ${s.toFixed(1)}s`);
    row.bins = by; row.big = big; row.rank = corr(rank(real), rank(sung)); out.push(row);
    console.log(`${speed.padEnd(6)} ${(score.length / 60).toFixed(1)}min ${notes.length} notes; onset gaps p50 ${q(gaps, 0.5).toFixed(2)} p90 ${q(gaps, 0.9).toFixed(2)} p99 ${q(gaps, 0.99).toFixed(2)} max ${Math.max(...gaps).toFixed(1)}; ${ear}\n        pauses real->heard (rank r ${row.rank.toFixed(2)}): ${by.join("; ")}\n        largest: ${big.join("; ")}`);
  }
}
fs.writeFileSync(`${import.meta.dirname}/silence-${process.argv.slice(2).join("_")}.json`, JSON.stringify(out));
