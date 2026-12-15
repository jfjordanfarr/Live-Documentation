/** Which side of a blue sphere takes the warmer light? Compare saved pixels to the independent camera bearing. */
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { strict as assert } from "node:assert";
const base = process.argv[2] || "dist/Daylight/frames";
const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const poses = read(base + "/turn.json").poses;
const first = read(process.argv[3] || "dist/Daylight/check/walk.json").log[0].state;
const sphere = first.rows.find((r) => r.id === first.selected);
const anchor = first.windows.find((w) => w.fileIds.includes(sphere.id)).anchor;
const [dx, , dz] = anchor.map((v, i) => v - sphere.p[i]);
const filter = [
  "format=rgb24,split=4[a][b][c][d]",
  ...[0, 1, 2, 3].map(
    (i) =>
      "[" +
      "abcd"[i] +
      "]crop=128:128:" +
      (211 + 550 * (i % 2)) +
      ":" +
      (121 + 370 * Math.floor(i / 2)) +
      "[c" +
      i +
      "]",
  ),
  "[c0][c1][c2][c3]hstack=inputs=4",
].join(";");
const bytes = execFileSync(
  process.env.FFMPEG || "ffmpeg",
  [
    "-loglevel",
    "error",
    "-threads",
    "1",
    "-i",
    base + "/%03d.jpg",
    "-filter_complex_threads",
    "1",
    "-filter_complex",
    filter,
    "-pix_fmt",
    "rgb24",
    "-f",
    "rawvideo",
    "-",
  ],
  { maxBuffer: 80 * 1024 * 1024 },
);
assert.equal(bytes.length, 3 * 128 * 512 * poses.length);
const data = poses.map((pose, t) => {
  assert.equal(pose.id, first.selected);
  const [ex, , ez] = pose.eye.map((v, i) => v - sphere.p[i]);
  const right = dx * ez - dz * ex;
  const azimuth = (Math.atan2(right, dx * ex + dz * ez) * 180) / Math.PI;
  const red = [0, 1, 2, 3].map((i) => {
    let sum = 0,
      n = 0;
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 64; x++) {
        if ((x - 63.5) ** 2 + (y - 63.5) ** 2 > pose.rpx ** 2) continue;
        const k = 3 * ((128 * t + y) * 512 + 128 * i);
        sum += bytes[k + 3 * (127 - x)] - bytes[k + 3 * x];
        n++;
      }
    return sum / n;
  });
  return [t, azimuth, ...red];
});
const finishes = ["Current", "Metal", "Fluorescent", "Glaze"];
const labels = ["frame", "azimuth", ...finishes.map((n) => n.toLowerCase())];
writeFileSync(
  base + "/sides.tsv",
  [labels.join("\t"), ...data.map((r) => r.map((v, i) => (i ? v.toFixed(4) : v)).join("\t"))].join("\n") + "\n",
);
const chart = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1140" height="654" viewBox="0 0 1140 654" font-family="DejaVu Sans, sans-serif">',
  "<title>Which half of the blue sphere catches the sun?</title>",
  "<desc>Each curve shows the mean red level on the right half minus the left during the same 12 second orbit. The current finish barely changes sides, while the alternatives track the window from left to right and back again.</desc>",
  '<rect width="1140" height="654" fill="#151a21"/>',
];
const label = (x: number, y: number, word: string, size = 16, c = "#c5cdd7") =>
  chart.push('<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + c + '">' + word + "</text>");
const line = (x: number, y: number, w: number, h: number, c = "#38434f") =>
  chart.push('<path d="M' + x + " " + y + "l" + w + " " + h + '" stroke="' + c + '" fill="none"/>');
const x = (frame: number) => 190 + frame * 2.5;
label(23, 39, "Which half of the sphere catches the sun?", 25, "#f4f5f6");
label(
  23,
  69,
  "Above each line, the right half is warmer. Below, the left half is warmer. All four use the same scale.",
);
label(23, 119, "Window", 17);
const breaks = data.flatMap(([i, a]) => (i && Math.sign(a) !== Math.sign(data[i - 1][1]) ? [i] : []));
assert.equal(breaks.length, 2);
const columns = [0, ...breaks, 360];
for (let j = 0; j < 3; j++) {
  const side = data[columns[j] + 1][1] < 0 ? "Left" : "Right";
  const middle = (x(columns[j]) + x(columns[j + 1])) * 0.5;
  label(middle - (side === "Left" ? 15 : 22), 119, side, 17, "#ffd490");
}
for (const frame of columns) line(x(frame), 100, 0, 498);
for (const [i, name] of finishes.entries()) {
  const subset = data.filter(([, a]) => Math.abs(a) >= 30 && Math.abs(a) <= 150);
  const matched = subset.filter((r) => r[1] * r[i + 2] > 0);
  console.log(name, matched.length, "of", subset.length);
  const y = 192 + 116 * i;
  label(23, y + 6, name, 17, "#e9eff1");
  line(x(0), y, 900, 0, "#586778");
  const points = data.map((r) => x(r[0]) + "," + (y - r[i + 2] * 0.48).toFixed(1));
  chart.push(
    '<polyline points="' +
      points.join(" ") +
      '" fill="none" stroke="#ffca78" stroke-width="2.8" stroke-linejoin="round"/>',
  );
}
for (let s = 0; s <= 12; s += 2) {
  line(x(s * 30), 600, 0, 7, "#9aa6af");
  label(x(s * 30) - 6, 629, s + " s");
}
label(23, 629, "Time in orbit");
chart.push("</svg>");
writeFileSync(base + "/sides.svg", chart.join("\n") + "\n");
