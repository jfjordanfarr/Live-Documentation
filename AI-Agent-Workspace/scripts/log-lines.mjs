/**
 * Reads a session log one line at a time, a line ending at a line feed and nowhere else.
 *
 * Every harness writes one JSON object per line. Node's own line reader also breaks at U+2028 and U+2029, which JSON
 * allows inside a string, so a message holding either arrived in pieces: on 2026-12-22 one such log stopped the
 * transcript program, and the visible-message reader passed over the entry without a word.
 */
import { createReadStream } from "node:fs";

/** Every line of a file. A last line without its line feed comes too: it may be whole, or still being written. */
export async function* logLines(file) {
  let held = [];
  for await (const chunk of createReadStream(file, "utf8")) {
    const pieces = chunk.split("\n");
    if (pieces.length > 1) {
      yield held.join("") + pieces[0];
      yield* pieces.slice(1, -1);
      held = [];
    }
    held.push(pieces.at(-1));
  }
  const last = held.join("");
  if (last) yield last;
}
