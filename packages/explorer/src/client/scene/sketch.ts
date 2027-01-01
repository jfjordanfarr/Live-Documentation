/**
 * The board as it stands there at once, in clear glass, while the scene is still being made: the same ground and the same
 * buildings at the same places on the screen, so that whoever waits sees already what is coming, and nothing else before it.
 * Until January 1, 2027 another map with other places stood there first ("the old local map form is shown first", the owner, October 12, 2026).
 */
import type { SceneColours } from "../palette";
import type { SceneData } from "./payload";
import { footOf, inSight, seenFrom, wholeOf } from "./stand";

/** Draws it, as large as the scene will be. `spot` is how long a building is that somebody could put there, where that can be done. */
export function sketchOf(data: SceneData, colours: SceneColours["boards"]["day"], { width, height, scale, foot, spot }: { width: number; height: number; scale: number; /** What the dock takes, where it stands already. */ foot?: number; spot?: number }): HTMLCanvasElement {
  const canvas = document.createElement("canvas"); canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale); const pen = canvas.getContext("2d")!; pen.scale(scale, scale); pen.fillStyle = colours.page; pen.fillRect(0, 0, width, height);
  const stand = inSight(wholeOf(data, spot), { width, height, foot: Math.max(foot ?? 0, footOf(Boolean(data.days))) }), see = seenFrom(stand, { width, height }), face = (points: readonly (readonly [number, number, number])[]): void => { pen.beginPath(); for (const point of points) { const { x, y } = see(point); pen.lineTo(x, y); } pen.closePath(); };
  for (const { rect: { x, y, w, d }, tint, depth } of [...data.regions].sort((a, b) => a.depth - b.depth)) for (const [wide, colour] of [[16, colours.rim], [0, colours.tints[tint] ?? colours.tints.grey]] as const) { const up = depth * 0.5; face([[x - wide, up, y - wide], [x + w + wide, up, y - wide], [x + w + wide, up, y + d + wide], [x - wide, up, y + d + wide]]); pen.fillStyle = colour; pen.fill(); }
  // What stands farther off first. On a day of a history a building is as large as it is by then, and stands on the same floor.
  const all = data.systems.map(({ box: [cx, cy, w, d, h, low], sealed, days }) => { const share = days?.at(-1)?.room ?? 1; return { cx, cy, w: w * share / 2, d: d * share / 2, h: h * share, low, sealed }; }).filter(({ w }) => w > 0.1).sort((a, b) => see([b.cx, b.low, b.cy]).deep - see([a.cx, a.low, a.cy]).deep); pen.lineJoin = "round"; pen.lineWidth = 1;
  for (const { cx, cy, w, d, h, low, sealed } of all) {
    const l = cx - w, r = cx + w, t = cy - d, b = cy + d, top = low + h; pen.strokeStyle = sealed ? colours.sealedEdge : colours.edge; pen.fillStyle = sealed ? colours.sealed : colours.face;
    for (const [alpha, points] of [[0.5, [[l, top, t], [r, top, t], [r, top, b], [l, top, b]]], [0.32, [[l, low, b], [r, low, b], [r, top, b], [l, top, b]]], [0.2, [[r, low, t], [r, low, b], [r, top, b], [r, top, t]]]] as const) { face(points); pen.globalAlpha = alpha; pen.fill(); pen.globalAlpha = 0.45; pen.stroke(); } pen.globalAlpha = 1;
  }
  return canvas;
}
