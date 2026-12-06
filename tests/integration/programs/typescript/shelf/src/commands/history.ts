import { register } from "./core/registry";

/** List recent edits to a note. */
export const historyCommand = register({
  name: "history",
  summary: "List recent edits to a note.",
  run({ args, shelf }) {
    return `history:${args.join(",") || String(shelf.size)}`;
  }
});
