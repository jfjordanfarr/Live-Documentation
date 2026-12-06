import { register } from "./core/registry";

/** Count active and archived notes. */
export const countCommand = register({
  name: "count",
  summary: "Count active and archived notes.",
  run({ args, shelf }) {
    return `count:${args.join(",") || String(shelf.size)}`;
  }
});
