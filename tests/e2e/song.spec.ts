/** The song that the one scene saves: read back by the browser's own decoder, and not by anything of ours. */
import { expect, test } from "@playwright/test";
import { build } from "esbuild";
import path from "node:path";

const at = path.resolve("packages/explorer/src/client/scene/sound");

test("what is written as MP3 is heard again as it was, by a decoder that somebody else has made", async ({ page }) => {
  const { outputFiles: [{ text }] } = await build({ stdin: { contents: 'export * from "./mp3";', resolveDir: at, loader: "ts" }, bundle: true, write: false, format: "iife", globalName: "song", target: "es2022" }); await page.goto("about:blank"); await page.addScriptTag({ content: text });
  const heard = await page.evaluate(async () => {
    const { filed, Mp3, RATE } = (window as unknown as { song: typeof import("../../packages/explorer/src/client/scene/sound/mp3") }).song, n = 6 * RATE, l = new Float32Array(n), r = new Float32Array(n), STEPS = -4;
    // Chords that are struck out of silence, each side its own, and one place that is louder than a file can be until all is made softer.
    for (const [from, hertz, much, side] of [[0.5, 220, 0.3, 0.9], [1.25, 554, 0.25, 0.2], [1.5, 1760, 0.2, 0.5], [3.2, 98, 1.25, 0.5], [4.4, 3520, 0.1, 0.1]]) for (let i = Math.round(from * RATE); i < n; i++) { const t = i / RATE - from, v = much * Math.exp(-3 * t) * Math.sin(2 * Math.PI * hertz * t) * Math.min(1, t / 0.002); l[i] += 2 * v * (1 - side); r[i] += 2 * v * side; }
    // A bright knock in the silence before all of them.
    for (let i = 0; i < 0.14 * RATE; i++) { const t = i / RATE, v = 0.5 * Math.exp(-40 * t) * Math.min(1, t / 0.0008) * [700, 2350, 5200].reduce((sum, hertz, k) => sum + [1, 0.6, 0.4][k] * Math.sin(2 * Math.PI * hertz * t), 0); l[i + 13000] += v; r[i + 13000] += v; }
    const mp3 = new Mp3(); mp3.write(l, r); mp3.end(); const parts = filed(mp3.take(), { title: "", of: "", about: "", length: 6, chapters: [] }, STEPS), sound = await new OfflineAudioContext(2, RATE, RATE).decodeAudioData(await new Blob(parts).arrayBuffer()), out = [sound.getChannelData(0), sound.getChannelData(1)], soft = 2 ** (STEPS / 4);
    let late = 0, best = -Infinity; for (let d = 0; d < 2400; d++) { let sum = 0; for (let i = 22050; i < 26000; i++) sum += l[i] * (out[0][i + d] ?? 0); if (sum > best) { best = sum; late = d; } } const off = [l, r].map((side, c) => { let other = 0, all = 0; for (let i = 0; i < n; i++) { other += ((out[c][i + late] ?? 0) - soft * side[i]) ** 2; all += (soft * side[i]) ** 2; } return 10 * Math.log10(other / all); }), before = 10 * Math.log10(out[0].slice(late + 12300, late + 12910).reduce((sum, v) => sum + v * v, 0) / 610 / soft ** 2 + 1e-14), most = Math.max(...out.map(side => side.reduce((top, v) => Math.max(top, Math.abs(v)), 0)));
    return { late, off, before, most, long: sound.duration };
  });
  expect(heard.long).toBeGreaterThan(6); expect(heard.late).toBeLessThan(1400); for (const off of heard.off) expect(off).toBeLessThan(-25); expect(heard.before, "hardly any noise runs ahead of a stroke").toBeLessThan(-57); expect(heard.most).toBeLessThan(1);
});
