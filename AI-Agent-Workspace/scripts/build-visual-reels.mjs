#!/usr/bin/env node
/**
 * Encodes historical VP8 (V_VP8) timelapse reels from a curated JSON manifest,
 * drawing a crisp 44 px top header bar above each letterboxed screenshot so no
 * captured pixels are cropped or covered. Also verifies V_VP8 codec, duration,
 * and stitches a small inspection contact strip per reel.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const DEFAULT_MANIFEST = path.join(
  REPO,
  "AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-17/Research/visual-trajectory/reels-manifest.json",
);
const DEFAULT_OUT = path.join(REPO, "dist/VisualUnification");
const DEFAULT_STRIPS = path.join(REPO, "dist/VisualUnification/dec17/reel-strips");
const DEFAULT_FFMPEG = "/tmp/dec15-video/node_modules/@ffmpeg-installer/linux-x64/ffmpeg";
const DEFAULT_FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";

const WIDTH = 1280;
const HEIGHT = 800;
const BAR_H = 44;
const BODY_H = HEIGHT - BAR_H;
const FPS = 25;

function parseArgs(argv) {
  const opts = {
    manifest: DEFAULT_MANIFEST,
    out: DEFAULT_OUT,
    strips: DEFAULT_STRIPS,
    ffmpeg: process.env.FFMPEG_BIN || DEFAULT_FFMPEG,
    font: process.env.REEL_FONT || DEFAULT_FONT,
    only: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--manifest") opts.manifest = path.resolve(argv[++i]);
    else if (a === "--out") opts.out = path.resolve(argv[++i]);
    else if (a === "--strips") opts.strips = path.resolve(argv[++i]);
    else if (a === "--ffmpeg") opts.ffmpeg = argv[++i];
    else if (a === "--font") opts.font = argv[++i];
    else if (a === "--only") opts.only = new Set(argv[++i].split(",").filter(Boolean));
    else if (a === "--help" || a === "-h") {
      console.log("Usage: build-visual-reels.mjs [--manifest FILE] [--out DIR] [--strips DIR] [--only v1,v2]");
      process.exit(0);
    } else {
      throw new Error(`Unknown arg: ${a}`);
    }
  }
  return opts;
}

function run(bin, args) {
  const r = spawnSync(bin, args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
  if (r.status !== 0) {
    throw new Error(`Command failed (${r.status}): ${bin} ${args.join(" ")}\n${r.stderr}`);
  }
  return r;
}

function probeDuration(ffmpeg, file) {
  const r = spawnSync(ffmpeg, ["-v", "error", "-i", file, "-f", "null", "-"], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`Decode failed for ${file}: ${r.stderr}`);
  const info = spawnSync(ffmpeg, ["-i", file], { encoding: "utf8" });
  const m = (info.stderr || "").match(/Duration:\s*(\d+):(\d+):(\d+\.\d+)/);
  if (!m) throw new Error(`No duration in ${file}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function hasVp8CodecId(file) {
  const buf = fs.readFileSync(file).subarray(0, 8192);
  return buf.includes(Buffer.from("V_VP8"));
}

function tagColor(tag) {
  if (tag === "PROBE") return "0xd9a74a";
  if (tag === "DEFECT") return "0xe06c75";
  return "0x7ec699";
}

function buildSlide(ffmpeg, font, tmpDir, idx, total, viewLabel, frame) {
  const src = path.resolve(REPO, frame.path);
  if (!fs.existsSync(src)) throw new Error(`Missing source frame: ${frame.path}`);
  const n = String(idx + 1).padStart(3, "0");
  const outPng = path.join(tmpDir, `slide-${n}.png`);

  const leftTxt = path.join(tmpDir, `left-${n}.txt`);
  const tagTxt = path.join(tmpDir, `tag-${n}.txt`);
  const capTxt = path.join(tmpDir, `cap-${n}.txt`);
  const rightTxt = path.join(tmpDir, `right-${n}.txt`);

  const tag = (frame.tag || "SHIPPED").replace(/^\[|\]$/g, "");
  const left = `${frame.date}  ·  ${viewLabel}`;
  const cap = String(frame.caption || "").replace(/\s+/g, " ").trim().slice(0, 74);
  const right = `${idx + 1} / ${total}`;

  fs.writeFileSync(leftTxt, left, "utf8");
  fs.writeFileSync(tagTxt, `[${tag}]`, "utf8");
  fs.writeFileSync(capTxt, cap, "utf8");
  fs.writeFileSync(rightTxt, right, "utf8");

  // Compute approximate x positions for left label and tag using fixed-width padding estimate.
  const leftPx = Math.min(390, Math.round(18 + left.length * 9.8));
  const tagPx = Math.round(leftPx + (tag.length + 2) * 9.4 + 14);

  const vf = [
    `scale=${WIDTH}:${BODY_H}:force_original_aspect_ratio=decrease:flags=lanczos`,
    `pad=${WIDTH}:${BODY_H}:(ow-iw)/2:(oh-ih)/2:color=#0b0e14`,
    `pad=${WIDTH}:${HEIGHT}:0:${BAR_H}:color=#10151f`,
    `drawbox=x=0:y=${BAR_H - 1}:w=${WIDTH}:h=1:color=#273142:t=fill`,
    `drawtext=fontfile='${font}':textfile='${leftTxt}':expansion=none:fontsize=16:fontcolor=#e6edf7:x=18:y=14`,
    `drawtext=fontfile='${font}':textfile='${tagTxt}':expansion=none:fontsize=14:fontcolor=${tagColor(tag)}:x=${leftPx}:y=15`,
    `drawtext=fontfile='${font}':textfile='${capTxt}':expansion=none:fontsize=15:fontcolor=#b8c4d9:x=${tagPx}:y=14`,
    `drawtext=fontfile='${font}':textfile='${rightTxt}':expansion=none:fontsize=15:fontcolor=#8b98b0:x=w-tw-18:y=14`,
  ].join(",");

  run(ffmpeg, ["-y", "-v", "error", "-i", src, "-frames:v", "1", "-vf", vf, outPng]);
  return outPng;
}

function buildStrip(ffmpeg, slides, outJpg) {
  const n = slides.length;
  const picks = [];
  if (n <= 8) {
    for (let i = 0; i < n; i++) picks.push(i);
  } else {
    // 2 early, 2 middle, 4 late (so Dec 16-17 finales are always checked)
    picks.push(0, 1, Math.floor(n / 3), Math.floor((2 * n) / 3), n - 4, n - 3, n - 2, n - 1);
  }
  const unique = [...new Set(picks)].sort((a, b) => a - b);
  const cols = Math.min(4, unique.length);
  const rows = Math.ceil(unique.length / cols);
  const inputs = unique.flatMap((i) => ["-i", slides[i]]);
  const scaled = unique.map((_, k) => `[${k}:v]scale=480:300:flags=lanczos[s${k}]`).join(";");
  const stack = `${unique.map((_, k) => `[s${k}]`).join("")}xstack=inputs=${unique.length}:layout=${unique
    .map((_, k) => `${(k % cols) * 480}_${Math.floor(k / cols) * 300}`)
    .join("|")}[out]`;
  fs.mkdirSync(path.dirname(outJpg), { recursive: true });
  run(ffmpeg, ["-y", "-v", "error", ...inputs, "-filter_complex", `${scaled};${stack}`, "-map", "[out]", "-q:v", "4", outJpg]);
  return { count: unique.length, cols, rows, indices: unique.map((i) => i + 1) };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.ffmpeg)) throw new Error(`ffmpeg not found at ${opts.ffmpeg}`);
  if (!fs.existsSync(opts.font)) throw new Error(`font not found at ${opts.font}`);
  const manifest = JSON.parse(fs.readFileSync(opts.manifest, "utf8"));
  const secPerFrame = Number(manifest.secondsPerFrame || 2.0);
  const gop = Math.round(secPerFrame * FPS);
  fs.mkdirSync(opts.out, { recursive: true });

  const results = [];
  for (const reel of manifest.reels) {
    if (opts.only && !opts.only.has(reel.view)) continue;
    const t0 = Date.now();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `reel-${reel.view}-`));
    try {
      const slides = [];
      for (let i = 0; i < reel.frames.length; i++) {
        slides.push(buildSlide(opts.ffmpeg, opts.font, tmpDir, i, reel.frames.length, reel.label, reel.frames[i]));
      }
      const listPath = path.join(tmpDir, "concat.txt");
      const lines = slides.flatMap((s) => [`file '${s.replace(/'/g, "'\\''")}'`, `duration ${secPerFrame.toFixed(3)}`]);
      lines.push(`file '${slides[slides.length - 1].replace(/'/g, "'\\''")}'`);
      fs.writeFileSync(listPath, lines.join("\n") + "\n", "utf8");

      const outWebm = path.join(opts.out, reel.output);
      run(opts.ffmpeg, [
        "-y", "-v", "error",
        "-f", "concat", "-safe", "0", "-i", listPath,
        "-vsync", "cfr", "-r", String(FPS),
        "-t", (reel.frames.length * secPerFrame).toFixed(3),
        "-g", String(gop), "-keyint_min", String(gop),
        "-c:v", "libvpx", "-pix_fmt", "yuv420p",
        "-deadline", "good", "-cpu-used", "4",
        "-crf", "24", "-b:v", "1800k",
        "-an",
        outWebm,
      ]);

      const vp8 = hasVp8CodecId(outWebm);
      if (!vp8) throw new Error(`Codec header is NOT V_VP8 for ${outWebm}`);
      const dur = probeDuration(opts.ffmpeg, outWebm);
      const expected = reel.frames.length * secPerFrame;
      if (Math.abs(dur - expected) > 0.15) {
        throw new Error(`Duration mismatch for ${outWebm}: got ${dur.toFixed(2)}s expected ${expected.toFixed(2)}s`);
      }
      const stripName = reel.output.replace(/\.webm$/i, "-strip.jpg");
      const stripInfo = buildStrip(opts.ffmpeg, slides, path.join(opts.strips, stripName));
      const bytes = fs.statSync(outWebm).size;
      const dt = ((Date.now() - t0) / 1000).toFixed(1);
      const row = {
        view: reel.view,
        output: reel.output,
        frames: reel.frames.length,
        durationSec: Number(dur.toFixed(2)),
        bytes,
        mb: Number((bytes / (1024 * 1024)).toFixed(2)),
        vp8,
        strip: stripName,
        stripFrames: stripInfo.indices,
        elapsedSec: Number(dt),
      };
      results.push(row);
      console.log(`OK ${reel.output}: ${row.frames} frames, ${row.durationSec}s, ${row.mb} MB, V_VP8=true (${dt}s)`);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
  console.log("SUMMARY:", JSON.stringify(results));
}

main();
