/**
 * The compositing step of the motion-reading probe (2026-11-27): from a capture's frames and its log, each clip's
 * contact sheet, 4 by 4 cells 720 px wide, each stamped in its top-left corner with its frame number and its time in
 * milliseconds of the transition's own time. The stamp is drawn here, with ImageMagick, never by the page.
 *
 *   npx tsx <this folder>/sheets.ts --from <capture dir> --to <clips dir> [--only id,id]
 *
 * Copies each clip's frames unchanged into `<clips dir>/<id>/` and writes `sheet.png` beside them.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CELL = { width: 720, height: 450 };

function magick(args: string[]): void {
  const result = spawnSync("magick", args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`magick ${args.join(" ")}: ${result.stderr}`);
}

function main(): void {
  const args = process.argv.slice(2);
  const from = path.resolve(args[args.indexOf("--from") + 1]);
  const to = path.resolve(args[args.indexOf("--to") + 1]);
  const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;
  const ids = only ?? fs.readdirSync(path.join(from, "logs")).filter(name => /^c-[0-9a-f]{4}\.json$/.test(name)).map(name => name.slice(0, -5));
  for (const id of ids) {
    const log = JSON.parse(fs.readFileSync(path.join(from, "logs", `${id}.json`), "utf8")) as { frames: { frame: number; stamp: number }[] };
    if (log.frames.length !== 16) throw new Error(`${id} has ${log.frames.length} frames`);
    const out = path.join(to, id);
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "motion-sheet-"));
    try {
      const cells: string[] = [];
      for (const { frame, stamp } of log.frames) {
        const name = `frame-${String(frame).padStart(2, "0")}.png`;
        fs.copyFileSync(path.join(from, id, name), path.join(out, name));
        const cell = path.join(work, name);
        const text = `${frame}  ·  ${stamp} ms`;
        magick([path.join(from, id, name), "-resize", `${CELL.width}x${CELL.height}`,
          "-fill", "rgba(0,0,0,0.82)", "-draw", "rectangle 0,0 214,38",
          "-fill", "#ffd84a", "-font", "DejaVu-Sans-Bold", "-pointsize", "22", "-gravity", "NorthWest", "-annotate", "+10+7", text,
          cell]);
        cells.push(cell);
      }
      magick(["montage", ...cells, "-tile", "4x4", "-geometry", `${CELL.width}x${CELL.height}+6+6`, "-background", "#101010", "-strip", path.join(out, "sheet.png")]);
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
    console.log(`${id}: 16 frames and sheet.png`);
  }
}

main();
