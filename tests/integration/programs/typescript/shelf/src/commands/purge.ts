import { register } from "./core/registry";

/** Permanently erase removed notes. */
export const purgeCommand = register({
  name: "purge",
  summary: "Permanently erase removed notes.",
  run({ args, shelf }) {
    return `purge:${args.join(",") || String(shelf.size)}`;
  }
});
