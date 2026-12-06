import { register } from "./core/registry";

/** Bookmark a note for quick recall. */
export const bookmarkCommand = register({
  name: "bookmark",
  summary: "Bookmark a note for quick recall.",
  run({ args, shelf }) {
    return `bookmark:${args.join(",") || String(shelf.size)}`;
  }
});
