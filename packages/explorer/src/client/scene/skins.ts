/**
 * @file skins.ts
 * @description Works out skins beside the page, so that nothing stands still while they are made: it is given the files of a
 * few folders and how far off each one's skin stands, and gives the surfaces back.
 */
import { bakeBodySdf, type BodySdfNode, type BodySdfOptions } from "../views/forceGraphMembraneSdf";

/** The files a skin is to hold, and how thick and how smooth it is. */
export interface SkinAsked { files: BodySdfNode[]; options: BodySdfOptions }
/** A skin as the triangles a graphics card draws. */
export interface SkinMade { positions: Float32Array; normals: Float32Array; triangles: ReturnType<typeof bakeBodySdf>["triangles"] }
if (typeof document === "undefined") self.onmessage = ({ data }: MessageEvent<SkinAsked[]>): void => {
  const made = data.map(({ files, options }): SkinMade => { const { positions, normals, triangles } = bakeBodySdf(files, options); return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), triangles }; });
  (self as unknown as { postMessage(message: unknown, handed: Transferable[]): void }).postMessage(made, made.flatMap(({ positions, normals }) => [positions.buffer, normals.buffer]));
};
