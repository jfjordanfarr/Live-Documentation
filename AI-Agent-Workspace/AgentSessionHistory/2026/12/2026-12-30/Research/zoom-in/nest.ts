/**
 * @file nest.ts
 * @description Packs a system's files folder within folder, once and for good: each folder's own files and folders stand in
 * a ball of their own, those that use one another beside each other, and a folder is one body to the folder that holds it.
 * Nothing depends on what is looked at, so that whatever is opened stands where it stood (a trial, 2026-12-30).
 */
import { packBall } from "../../../../../../../packages/explorer/src/client/views/forceGraphShells";

/** A file to pack: how large its ball is. */
export interface Leaf { path: string; radius: number }

/** One thing in a folder, where it stands in that folder and how large it is there. */
export interface Unit { x: number; y: number; z: number; radius: number; file?: string; folder?: Folder }

/** A folder as a body: what stands in it, about its middle. A chain of folders that hold nothing else is one folder. */
export interface Folder { path: string; name: string; radius: number; files: number; units: Unit[] }

/** Room between two bodies, and between them and the skin round them; and how much of it more for larger ones. */
const GAP = 0.5, MARGIN = 0.9, WIDER = 0.03;

/** The folder that holds these files. `uses` gives how often one file uses another, by `from\0to`. */
export function packFolder(files: readonly Leaf[], uses: ReadonlyMap<string, ReadonlyMap<string, number>>, base = ""): Folder {
  const parts = files.map(file => file.path.slice(base ? base.length + 1 : 0).split("/"));
  let shared = 0;
  while (files.length > 1 && parts.every(part => part.length > shared + 1 && part[shared] === parts[0][shared])) shared++;
  const chain = parts[0].slice(0, shared), path = [base, ...chain].filter(Boolean).join("/");
  const groups = new Map<string, Leaf[]>(), units: Unit[] = [], ownerOf = new Map<string, number>();
  files.forEach((file, i) => {
    const rest = parts[i].slice(shared);
    if (rest.length === 1) { ownerOf.set(file.path, units.length); units.push({ x: 0, y: 0, z: 0, radius: file.radius, file: file.path }); }
    else (groups.get(rest[0]) ?? groups.set(rest[0], []).get(rest[0])!).push(file);
  });
  for (const [name, group] of [...groups].sort(([a], [b]) => a < b ? -1 : 1)) {
    const at = units.length;
    for (const file of group) ownerOf.set(file.path, at);
    if (group.length === 1) units.push({ x: 0, y: 0, z: 0, radius: group[0].radius, file: group[0].path });
    else { const folder = packFolder(group, uses, [path, name].filter(Boolean).join("/")); units.push({ x: 0, y: 0, z: 0, radius: folder.radius, folder }); }
  }
  // How strongly two bodies in here are tied: the uses between all that they hold.
  const ties = new Map<string, number>();
  for (const [from, a] of ownerOf) for (const [to, count] of uses.get(from) ?? []) {
    const b = ownerOf.get(to);
    if (b !== undefined && b !== a) { const key = a < b ? `${a} ${b}` : `${b} ${a}`; ties.set(key, (ties.get(key) ?? 0) + count); }
  }
  settle(units, [...ties].map(([key, count]) => { const [a, b] = key.split(" ").map(Number); return { a, b, pull: Math.log2(1 + count) }; }));
  const held = Math.max(...units.map(unit => Math.hypot(unit.x, unit.y, unit.z) + unit.radius)), radius = held * (1 + WIDER) + MARGIN;
  return { path, name: [...(base ? [base.split("/").pop()!] : []), ...chain].join("/"), radius, files: files.length, units };
}

/** Stands the bodies apart, those tied together beside each other, all as near the middle as they get. */
function settle(units: Unit[], ties: ReadonlyArray<{ a: number; b: number; pull: number }>): void {
  if (units.length === 1) return;
  const start = packBall(units.map(unit => ({ id: unit.file ?? unit.folder!.path, radius: unit.radius })), GAP).places;
  for (const unit of units) Object.assign(unit, start.get(unit.file ?? unit.folder!.path)!);
  const tied = new Float64Array(units.length);
  for (const { a, b, pull } of ties) { tied[a] += pull; tied[b] += pull; }
  const mass = units.map(unit => unit.radius ** 3), apart = (share: number): void => {
    for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
      const a = units[i], b = units[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, least = a.radius + b.radius + GAP + WIDER * Math.min(a.radius, b.radius), far = Math.hypot(dx, dy, dz) || 1e-6;
      if (far >= least) continue;
      const push = share * (least - far) / far, ofA = mass[j] / (mass[i] + mass[j]);
      a.x -= dx * push * ofA; a.y -= dy * push * ofA; a.z -= dz * push * ofA;
      b.x += dx * push * (1 - ofA); b.y += dy * push * (1 - ofA); b.z += dz * push * (1 - ofA);
    }
  };
  const rounds = 220;
  for (let round = 0; round < rounds; round++) {
    const heat = 1 - round / rounds;
    for (const { a: i, b: j, pull } of ties) {
      const a = units[i], b = units[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, far = Math.hypot(dx, dy, dz) || 1e-6, slack = far - a.radius - b.radius - GAP;
      if (slack <= 0) continue;
      const step = 0.22 * heat * slack / far, ofA = mass[j] / (mass[i] + mass[j]);
      const forA = step * ofA * pull / tied[i], forB = step * (1 - ofA) * pull / tied[j];
      a.x += dx * forA; a.y += dy * forA; a.z += dz * forA; b.x -= dx * forB; b.y -= dy * forB; b.z -= dz * forB;
    }
    for (const unit of units) { const inward = 1 - 0.025 * heat; unit.x *= inward; unit.y *= inward; unit.z *= inward; }
    apart(0.6);
  }
  for (let round = 0; round < 80; round++) apart(1);
  // About the middle of the ball that holds them all.
  for (let round = 0; round < 60; round++) {
    let most: Unit = units[0], reach = -1;
    for (const unit of units) { const r = Math.hypot(unit.x, unit.y, unit.z) + unit.radius; if (r > reach) { reach = r; most = unit; } }
    const far = Math.hypot(most.x, most.y, most.z) || 1, by = 0.03 * reach * (1 - round / 60) / far, [x, y, z] = [most.x * by, most.y * by, most.z * by];
    for (const unit of units) { unit.x -= x; unit.y -= y; unit.z -= z; }
  }
}
