/**
 * @file speed.mts
 * @description How long each part of placing a scan's files takes: npx tsx speed.mts <explorer-data.json or scan.fpk>
 */
import fs from "node:fs";
import { readStoredFormGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { byUse, Growth, GROW } from "../../../../../../../packages/explorer/src/client/scene/arrange/grow";
import { measuresOf } from "../../../../../../../packages/explorer/src/client/scene/arrange/measures";
import { packFolder, turnFolders } from "../../../../../../../packages/explorer/src/client/scene/arrange/nest";
let was = performance.now(); const lap = (name: string): void => { const now = performance.now(); console.log(name.padEnd(28), `${Math.round(now - was)} ms`); was = now; };
const [from] = process.argv.slice(2), graph = from.endsWith(".fpk") ? await readStoredFormGraph(from) : JSON.parse(fs.readFileSync(from, "utf8")).graph; lap("read");
const { radius, cloud, ties, uses, cloudOf } = measuresOf(graph), own = [...radius.keys()].sort(); lap(`measure ${own.length} files, ${ties.length} ties`);
const flat = own.map(path => ({ path, radius: radius.get(path)! + cloud.get(path)! })), sizes = new Map(flat.map(leaf => [leaf.path, leaf.radius]));
const root = packFolder(flat, uses, cloudOf); lap("pack"); turnFolders(root, uses, []); lap("turn");
const growth = new Growth(root, ties, sizes, []); lap(`tie up ${growth.folds.length} folders`); growth.run(); lap("grow"); const { pairs, most } = growth.tooClose(); lap(`${pairs} pairs too close, by ${(100 * most).toFixed(0)}%`); growth.write(); lap("write"); console.log("reach", Math.round(root.radius));
const free = new Growth(byUse(own, ties, cloudOf, sizes), ties, sizes, [], new Map(growth.paths.map((path, i) => [path, [growth.x[i], growth.y[i], growth.z[i]]])), GROW.apartByUse); lap("by use"); free.run(); lap("grow without folders");
