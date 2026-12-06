import { register } from "./core/registry";

/** Prevent edits to a note. */
export const lockCommand = register({
  name: "lock",
  summary: "Prevent edits to a note.",
  run({ args, shelf }) {
    return `lock:${args.join(",") || String(shelf.size)}`;
  }
});
