import { register } from "./core/registry";

/** Merge two notes into one. */
export const mergeCommand = register({
  name: "merge",
  summary: "Merge two notes into one.",
  run({ args, shelf }) {
    return `merge:${args.join(",") || String(shelf.size)}`;
  }
});
