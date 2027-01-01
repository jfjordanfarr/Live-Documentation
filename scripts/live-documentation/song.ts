#!/usr/bin/env node
/**
 * Saves the history that a map carries as a song, as the button in its bar of time does: as an MP3 file, or as its notes for a music
 * program. It reads a map that `pack --scene` has made, a page or a site, since all there is to hear is in there; no
 * repository is asked and no browser is needed, and the same map gives the same file to the byte.
 *
 * Usage: live-documentation export song <map.html|site folder> [--speed years|months|weeks|days|each] [--settings <file>] [--output <file.mp3|file.mid>]
 *
 * @module song
 */
import * as fs from "node:fs/promises";
import * as path from "node:path";
import process from "node:process";
import { gunzipSync } from "node:zlib";

import { writeFileAtomically } from "@live-documentation/engine/tooling/nodeHost";

import type { SceneData } from "../../packages/explorer/src/client/scene/payload";
import { PACES } from "../../packages/explorer/src/client/scene/sound/calendar";
import { matterOf } from "../../packages/explorer/src/client/scene/sound/matter";
import { midiOf } from "../../packages/explorer/src/client/scene/sound/midi";
import { REACH } from "../../packages/explorer/src/client/scene/sound/mixer";
import { FIRST, settingsOf, type Settings } from "../../packages/explorer/src/client/scene/sound/piece";
import { recorded } from "../../packages/explorer/src/client/scene/sound/recording";
import { songOf, takeOf } from "../../packages/explorer/src/client/scene/sound/song";
import { writer, type Speed } from "../../packages/explorer/src/client/scene/sound/written";
import { getCommandInvocation, isDirectEntry, optionValue, runCommand, sanitizeSingleLineTerminalText, typedPath, UsageError } from "./cli";

const SPEEDS: readonly string[] = [...PACES, "each"], isSpeed = (word: string): word is Speed => SPEEDS.includes(word), safe = sanitizeSingleLineTerminalText;
/** Where a page has the scene that was prepared for it, and the name of it beside a site. */
const HELD = /<script id="live-docs-scene" type="application\/octet-stream">([A-Za-z0-9+/=\s]*)<\/script>/u, BESIDE = "explorer-scene.json";

const usage = (): string => [
  `Usage: ${getCommandInvocation() ?? "live-documentation export song"} <map.html|site folder> [options]`, "",
  "Saves the history that a map carries as a song: an MP3 file, or its notes as a MIDI file.",
  "The map is one that was made with `live-documentation pack --scene --history all`.", "",
  "Options:",
  `  --speed <${SPEEDS.join("|")}>  How fast the calendar goes by. Without it, whichever comes nearest to three minutes.`,
  "  --settings <file>          How it is tuned and what plays: the text that Copy gives at the map's sound desk.",
  "  -o, --output <file>        Where to write it: a name that ends in .mid has the notes, any other the sound. Without it, a file in this folder that is named for the history.",
  "  -h, --help                 Print this help."
].join("\n");

/** Reads the prepared scene out of a page, or out of the folder of a site. */
async function sceneIn(map: string): Promise<SceneData> {
  const folder = (await fs.stat(map).catch(() => { throw new UsageError(`There is no map at ${safe(map)}.`); })).isDirectory(), text = await fs.readFile(folder ? path.join(map, BESIDE) : map, "utf8").catch(() => "");
  const json = folder || map.endsWith(".json") ? text : ((held): string => held ? gunzipSync(Buffer.from(held, "base64")).toString("utf8") : "")(HELD.exec(text)?.[1]); if (!json) throw new UsageError(`${safe(map)} carries no prepared scene. Make the map with \`live-documentation pack --scene --history all\`.`);
  const data = JSON.parse(json) as SceneData; if (!data.moments?.length && !data.days?.length) throw new UsageError(`${safe(map)} carries no history, so there is nothing to hear. Make the map with \`--history all\`.`); return data;
}

/** Reads settings that somebody copied at the sound desk. */
async function settingsIn(file: string): Promise<Settings> { const text = await fs.readFile(file, "utf8").catch(() => { throw new UsageError(`There are no settings at ${safe(file)}.`); }); try { const given = JSON.parse(text) as Partial<Settings>; if (given.voices && given.pulls && given.range) return settingsOf(given); } catch { /* No settings then. */ } throw new UsageError(`${safe(file)} holds no settings. Copy them at the map's sound desk.`); }

/** Runs the command. */
export async function run(argv: string[] = process.argv.slice(2)): Promise<void> {
  let map: string | undefined, output: string | undefined, speed: Speed | undefined, settings = FIRST;
  for (let i = 0; i < argv.length; i++) {
    const word = argv[i]; if (word === "-h" || word === "--help") { console.log(usage()); return; }
    if (word === "--speed") { const asked = optionValue(argv, ++i, word); if (!isSpeed(asked)) throw new UsageError(`${safe(asked)} is no speed. There are ${SPEEDS.join(", ")}.`); speed = asked; }
    else if (word === "--settings") settings = await settingsIn(typedPath(optionValue(argv, ++i, word))); else if (word === "-o" || word === "--output") output = optionValue(argv, ++i, word); else if (word.startsWith("-")) throw new UsageError(`${safe(word)} is not an option.`); else if (map === undefined) map = word; else throw new UsageError(`${safe(word)} is a second map; give one.`);
  }
  if (map === undefined) throw new UsageError("Name the map: a page or the folder of a site.");
  const data = await sceneIn(typedPath(map)), matter = matterOf(data), written = writer(matter)({ id: 0, settings, ...(speed ? { speed } : {}), retune: settings !== FIRST }), offered = written.lengths.map(({ speed: own, takes }) => `${own} (${(takes / 60).toFixed(1)} min)`).join(", ");
  if (speed && written.speed !== speed) throw new UsageError(`This history cannot be told in ${speed}: it would be too short, or no shorter than the whole.${offered ? ` It can in ${offered}.` : ""}`);
  const song = songOf(data, matter, written, { ...settings, reach: REACH }), target = typedPath(output ?? `${song.name}.mp3`), notes = /\.midi?$/iu.test(target); await fs.mkdir(path.dirname(target), { recursive: true });
  if (notes) await writeFileAtomically(target, midiOf(song.piece, song.how, song.speed === "each" ? undefined : song.speed, song.tags.title, song.tags.chapters));
  else { const more = recorded(takeOf(song)), shows = process.stderr.isTTY; let told = -1, step = more.next(); while (!step.done) { const now = Math.floor(100 * step.value); if (shows && now !== told) { told = now; process.stderr.write(`\r${now}%`); } step = more.next(); } if (shows) process.stderr.write("\r    \r"); await writeFileAtomically(target, Buffer.concat(step.value)); }
  console.log(`Wrote ${safe(target)} (${song.speed}, ${(song.piece.score.length / 60).toFixed(1)} min, ${((await fs.stat(target)).size / 1e6).toFixed(1)} MB${song.tags.chapters.length ? `, ${song.tags.chapters.length} chapters` : ""})`);
  if (!speed && offered) console.log(`It can be told in ${offered}.`);
}

if (isDirectEntry("song.ts")) runCommand("live-documentation export song", () => run());
