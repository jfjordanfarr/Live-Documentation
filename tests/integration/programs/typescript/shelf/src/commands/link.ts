import { register } from "./core/registry";

/** Link two related notes. */
export const linkCommand = register({
  name: "link",
  summary: "Link two related notes.",
  run({ args, shelf }) {
    return `link:${args.join(",") || String(shelf.size)}`;
  }
});
