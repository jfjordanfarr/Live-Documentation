/**
 * Puts a building that was placed by itself on a board that stands already, at a place somebody chose. Nothing that was there
 * moves. What the two have to do with one another is not known here: whoever has both scans has to say it.
 */
import type { SceneData, SlimFolder } from "./payload";

/** The board with the first building of the other on it, its middle at this place of the ground. */
export function joined(board: SceneData, other: SceneData, at: { x: number; z: number }): SceneData {
  const by = board.files.length, moved = (folder: SlimFolder): SlimFolder => ({ ...folder, u: folder.u.map(([x, y, z, r, what]) => [x, y, z, r, typeof what === "number" ? what + by : moved(what)]) }), system = other.systems[0], [, , w, d, h, z0] = system.box, clouds = 1 + board.files.reduce((most, file) => Math.max(most, file[6]), -1), taken = new Set(board.systems.map(({ name }) => name)); let name = system.name; for (let n = 2; taken.has(name); n++) name = `${system.name}-${n}`;
  // Two folders may hold files of one path, and each is known by its path: those of a newcomer go by its name first.
  const known = new Set(board.files.map(([path]) => path)), pathOf = (path: string): string => known.has(path) ? `${name}/${path}` : path;
  return {
    ...board, mapped: board.mapped ?? board.files.length, systems: [...board.systems, { ...system, name, box: [at.x, at.z, w, d, h, z0], nest: system.nest && moved(system.nest), windows: system.windows.map(window => ({ ...window, files: window.files.map(pathOf) })), stands: system.stands?.map(one => ({ ...one, by: one.by.map(i => i + by) })), marks: system.marks && Object.fromEntries(Object.entries(system.marks).map(([key, mark]: [string, (typeof system.marks)["missing"]]) => [key, { ...mark, first: mark.first.map(({ what, file }) => ({ what: what === file ? pathOf(what) : what, ...(file === undefined ? {} : { file: pathOf(file) }) })) }])) as unknown as typeof system.marks }],
    files: [...board.files, ...other.files.map(([path, kind, count, names, uses, words, cloud, halo, loose]): SceneData["files"][number] => [pathOf(path), kind, count, names, uses.map(i => i + by), words, cloud < 0 ? cloud : cloud + clouds, halo, loose])],
    ties: [...board.ties ?? [], ...(other.ties ?? []).map(([a, b, count]): [number, number, number] => [a + by, b + by, count])]
  };
}
