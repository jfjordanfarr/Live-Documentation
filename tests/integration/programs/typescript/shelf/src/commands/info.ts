import { register } from "./core/registry";

/** Show metadata for one note. */
export const infoCommand = register({
  name: "info",
  summary: "Show metadata for one note.",
  run({ args, shelf }) {
    return `info:${args.join(",") || String(shelf.size)}`;
  }
});
