/**
 * What a reader could not make whole in a system, painted on the ground before its building as numbers are painted on a
 * parking space: how many files are named and are not there, how much was read in part or is answered by nobody, and how many
 * files are of a kind no reader knows. Nothing is painted where there is nothing to say. Pressed, each tells which.
 */
import { CanvasTexture, DoubleSide, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three";

import { SCENE_MARKS } from "../palette";
import type { Mark, Marks } from "./payload";

/** One number on the ground: what it means in a few words, its sign and its colour by day and by night. */
export interface Sign { key: "missing" | "doubt" | "unknown"; words: string; day: string; night: string; parts: { words: string; mark: Mark }[]; count: number }
/** What is painted before a building, the gravest first. */
export function signsOf({ missing, unread, unmatched, unknown }: Marks): Sign[] {
  const sign = (key: Sign["key"], words: string, day: string, night: string, parts: Sign["parts"]): Sign => ({ key, words, day, night, parts: parts.filter(({ mark }) => mark.count), count: parts.reduce((sum, { mark }) => sum + mark.count, 0) });
  return [
    sign("missing", "Named, and not there", ...SCENE_MARKS.missing, [{ words: "Named, and not there", mark: missing }]),
    sign("doubt", "Unanswered, or read in part", ...SCENE_MARKS.doubt, [{ words: "Nothing here answers", mark: unmatched }, { words: "Read in part", mark: unread }]),
    sign("unknown", "Of a kind not read", ...SCENE_MARKS.unknown, [{ words: "Of a kind not read", mark: unknown }])
  ].filter(({ count }) => count);
}
const TALL = 96, GAP = 46;
/** Draws a sign: a cross in a disc, an exclamation mark in a triangle, an empty ring. Each can be told from the others without its colour. */
function draw(pen: CanvasRenderingContext2D, key: Sign["key"], x: number, colour: string): number {
  const r = TALL * 0.36, y = TALL / 2; pen.fillStyle = pen.strokeStyle = colour; pen.lineCap = pen.lineJoin = "round"; pen.beginPath();
  if (key === "doubt") { pen.moveTo(x + r, y - r * 1.02); pen.lineTo(x + 2.12 * r, y + r * 0.92); pen.lineTo(x - 0.12 * r, y + r * 0.92); pen.closePath(); pen.lineWidth = 9; pen.stroke(); pen.fill(); pen.globalCompositeOperation = "destination-out"; pen.beginPath(); pen.moveTo(x + r, y - r * 0.38); pen.lineTo(x + r, y + r * 0.24); pen.lineWidth = 9; pen.stroke(); pen.beginPath(); pen.arc(x + r, y + r * 0.62, 5.4, 0, 7); pen.fill(); }
  else { pen.arc(x + r, y, key === "missing" ? r : r * 0.8, 0, 7); if (key === "missing") { pen.fill(); pen.globalCompositeOperation = "destination-out"; pen.lineWidth = 10; const k = r * 0.52; pen.beginPath(); /* Upright on the ground, so that it is a cross on its corner to whoever looks from the corner. */ pen.moveTo(x + r - k, y); pen.lineTo(x + r + k, y); pen.moveTo(x + r, y - k); pen.lineTo(x + r, y + k); pen.stroke(); } else { pen.lineWidth = 9; pen.stroke(); } }
  pen.globalCompositeOperation = "source-over"; return x + 2.2 * r;
}
/** A number as short as it may be: past ten thousand in thousands. */
const short = (count: number): string => count < 10000 ? String(count) : `${Math.round(count / 1000)}k`;
/** What is painted before one building: the plane it is on, as wide as `high` letters need, and where on it each sign stands, from 0 to 1. */
export interface Painted { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; wide: number; high: number; signs: { sign: Sign; from: number; to: number }[] }
/** Paints the signs of one building in letters `high` tall. */
export function paint(signs: readonly Sign[], high: number, night: boolean): Painted {
  const sheet = document.createElement("canvas"), probe = sheet.getContext("2d")!, font = `700 ${TALL * 0.8}px "Segoe UI", system-ui, -apple-system, sans-serif`; probe.font = font;
  const widths = signs.map(({ count }) => TALL * 0.36 * 2.2 + 12 + probe.measureText(short(count)).width), whole = widths.reduce((a, b) => a + b, 0) + GAP * (signs.length - 1) + 16; sheet.width = Math.ceil(whole); sheet.height = TALL;
  const pen = sheet.getContext("2d")!; pen.font = font; pen.textBaseline = "middle"; let x = 8; const spots = signs.map((sign, i) => { const colour = night ? sign.night : sign.day, from = x, text = draw(pen, sign.key, x, colour) + 12; pen.fillStyle = colour; pen.fillText(short(sign.count), text, TALL / 2 + 4); x += widths[i] + GAP; return { sign, from: (from - 10) / whole, to: (from + widths[i] + 10) / whole }; });
  const texture = new CanvasTexture(sheet); texture.colorSpace = SRGBColorSpace; texture.minFilter = LinearFilter; texture.anisotropy = 8; const tall = high * 1.25, wide = tall * whole / TALL, mesh = new Mesh(new PlaneGeometry(wide, tall).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: DoubleSide })); mesh.renderOrder = -12; return { mesh, wide, high: tall, signs: spots };
}
