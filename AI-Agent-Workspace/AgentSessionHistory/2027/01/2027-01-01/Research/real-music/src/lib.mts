// Writes the piece of a history from a copy of the code, with fresh pitches: load(page) and pieceOf(page, settings?, speed?)
import { readFileSync } from "node:fs"; import { gunzipSync } from "node:zlib";
export const ROOT = process.env.STUDY_REPO ?? "/tmp/claude-1000/s/791865081162/scratchpad/music-study/repo", S = `${ROOT}/packages/explorer/src/client/scene/sound/`;
const [{ matterOf }, { writer }, P, W] = await Promise.all(["matter", "written", "piece", "written"].map(n => import(S + n + ".ts")));
export const FIRST = P.FIRST;
export const load = (page: string): any => JSON.parse(gunzipSync(Buffer.from(/<script id="live-docs-scene" type="application\/octet-stream">([A-Za-z0-9+/=\s]*)<\/script>/u.exec(readFileSync(`/workspaces/Live-Documentation/live-documentation-examples/site/${page}.html`, "utf8"))![1], "base64")).toString("utf8"));
export const matter = (page: string): any => ({ ...matterOf(load(page)), pitches: undefined });
export const writerOf = (m: any): any => writer(m);
