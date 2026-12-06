import { register } from "./core/registry";

/** Delete archived notes older than a cutoff. */
export const pruneCommand = register({
  name: "prune",
  summary: "Delete archived notes older than a cutoff.",
  run({ args, shelf }) {
    return `prune:${args.join(",") || String(shelf.size)}`;
  }
});
