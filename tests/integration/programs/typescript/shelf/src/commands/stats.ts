import { register } from "./core/registry";

/** Summarize note and tag totals. */
export const statsCommand = register({
  name: "stats",
  summary: "Summarize note and tag totals.",
  run({ args, shelf }) {
    return `stats:${args.join(",") || String(shelf.size)}`;
  }
});
