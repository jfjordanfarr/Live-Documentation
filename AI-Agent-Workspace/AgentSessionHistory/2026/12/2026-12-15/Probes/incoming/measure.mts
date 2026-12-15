/** Check both lighter palettes against the project's real test and measure the screenshots outside the trial bar. */
import { build } from "esbuild";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const out = "dist/Density/";
const read = (file: string) => JSON.parse(readFileSync(out + file + ".json", "utf8"));
const shot = (file: string) =>
  execFileSync("convert", [out + file + ".png", "-depth", "8", "rgb:-"], { maxBuffer: 5e6 }).subarray(
    1366 * 46 * 3,
  );
const scan = process.argv[2] ?? ".live-documentation/scan.fpk";
const client = "packages/explorer/src/client/";
const tests = readFileSync(client + "palette.test.ts", "utf8");
// Reuse the colour and colour-blindness assertions verbatim. The saved scans never enter the module.
const src = tests.slice(tests.indexOf("const linear ="), tests.indexOf('describe("a valid palette"'));
assert(src.includes("function shortfalls("));
const module = await build({
  stdin: {
    contents: 'import {channels,groundKey,mix} from "./palette";\n' + src + "\nexport {shortfalls,contrast};",
    resolveDir: client,
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "esm",
});
const { shortfalls, contrast } = await import(
  "data:text/javascript;base64," + Buffer.from(module.outputFiles[0].contents).toString("base64")
);
const colours = Object.fromEntries(
  ["paper", "room", "linen"].map((key) => {
    const palette = read("palettes")[key];
    const issues = shortfalls(palette);
    assert.deepEqual(issues, []);
    // Keep all token values visible. Only the marks specified in shortfalls() identify files in the map.
    const sceneContrast = Object.fromEntries(
      Object.entries({ ...palette.role, ...palette.kind, ...palette.history }).map(([name, ink]) => [
        name, +contrast(ink, palette.scene.ground).toFixed(3),
      ]),
    );
    return [key, { issues, sceneContrast }];
  }),
);

const linear = Array.from({ length: 256 }, (_, i) =>
  i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4,
);
function luminance(file: string) {
  const p = shot(file);
  assert.equal(p.length, 1366 * 768 * 3);
  let total = 0,
    bright = 0;
  for (let i = 0; i < p.length; i += 3) {
    const y = 0.2126 * linear[p[i]] + 0.7152 * linear[p[i + 1]] + 0.0722 * linear[p[i + 2]];
    total += y;
    if (y > 0.75) bright++;
  }
  return { mean: +((total * 3) / p.length).toFixed(4), above075Percent: +((bright * 300) / p.length).toFixed(2) };
}
const images = Object.fromEntries(
  ["Flow", "Folders", "Flow-Cards"].flatMap((scene) =>
    (scene === "Flow-Cards" ? ["Paper", "Linen"] : ["Paper", "Room", "Linen"]).map((palette) => {
      const file = scene + "-" + palette;
      return [file, luminance(file)];
    }),
  ),
);
const flow = read("Flow"),
  folders = read("Folders");
const cases = [];
for (const file of ["queries.ts", "textStore.ts", "ticks.ts", "shape.ts"]) {
  const entry = flow.files.find((f) => f.path.endsWith("/" + file));
  const cli = JSON.parse(
    execFileSync(
      "npm",
      [
        "run",
        "-s",
        "live-documentation:inspect",
        "--",
        "--from-stored-form",
        scan,
        "--from",
        entry.path,
        "--direction",
        "both",
        "--json",
      ],
      { encoding: "utf8" },
    ),
  );
  const count = (direction: string) => cli.neighbours.find((n) => n.direction === direction)?.count ?? 0;
  assert.equal(entry.incoming, count("inbound"));
  assert.equal(entry.outgoing, count("outbound"));
  cases.push({ ...entry, centre: flow.positions[file].map(Math.round) });
}
const metrics = {
  scanSHA256: createHash("sha256").update(readFileSync(scan)).digest("hex"),
  cases,
  maxFileDriftPx: flow.drift,
  folders: folders.stats,
  colours,
  images,
};
console.log(metrics);
writeFileSync(out + "metrics.json", JSON.stringify(metrics, null, 2) + "\n");
