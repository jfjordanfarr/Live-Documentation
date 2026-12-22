/**
 * Draws short films of one card sliding, some with a planted fault, in two forms: a sheet of the frames side by side,
 * and one row of pixels from every frame stacked downward, so that time runs down the page. It asks whether a model
 * that sees only stills can find a fault that lives in the motion, and which form lets it. Needs ImageMagick.
 *
 *   node motion.mjs <out folder>      then answer, then: node grade.mjs <out folder> <my-answers.json>
 *
 * Answers: "back 9" (a step backward at frame 9), "stall 9" (stands still for three frames from 9), "dip 9" (dimmer in
 * frame 9 only), or "none". Frames count from 1 to 24.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { randomInt } from "node:crypto";
const out = path.resolve(process.argv[2] ?? "motion-out");
fs.mkdirSync(out, { recursive: true });
const FRAMES = 24, W = 360, H = 120;
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const answers = {};
for (let clip = 1; clip <= 8; clip++) {
  const kind = ["back", "stall", "dip", "none"][randomInt(4)], at = randomInt(8, 18), files = [];
  let held = 0;
  for (let f = 1; f <= FRAMES; f++) {
    let x = 20 + 200 * ease((f - 1) / (FRAMES - 1));
    if (kind === "back" && f === at) x -= 16;
    if (kind === "stall" && f === at) held = x;
    if (kind === "stall" && f > at && f < at + 3) x = held;
    const card = kind === "dip" && f === at ? "#3d4a5c" : "#46566b", file = path.join(out, `m${clip}-${String(f).padStart(2, "0")}.tmp.png`);
    execFileSync("convert", ["-size", `${W}x${H}`, "xc:#14181f", "-fill", card, "-draw", `roundrectangle ${x},30 ${x + 110},90 6,6`, "-fill", "#8b95a5", "-pointsize", "12", "-draw", `text 6,14 '${f}'`, file]);
    files.push(file);
  }
  execFileSync("montage", [...files, "-tile", "6x4", "-geometry", "+4+4", "-background", "#000", path.join(out, `motion-${clip}.sheet.png`)]);
  const rows = files.map((f) => ["(", f, "-crop", `${W}x1+0+60`, "+repage", "-scale", `${W * 3}x24!`, ")"]).flat();
  execFileSync("convert", [...rows, "-append", path.join(out, `motion-${clip}.slice.png`)]);
  for (const f of files) fs.unlinkSync(f);
  answers[`motion-${clip}`] = { answer: kind === "none" ? "none" : `${kind} ${at}`, difficulty: "24 frames" };
}
fs.writeFileSync(path.join(out, "answers.sealed.json"), JSON.stringify({ answers }, null, 1));
