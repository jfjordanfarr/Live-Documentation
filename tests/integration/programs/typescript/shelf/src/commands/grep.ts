import { register } from "./core/registry";

/** Match a pattern across note bodies. */
export const grepCommand = register({
  name: "grep",
  summary: "Match a pattern across note bodies.",
  run({ args, shelf }) {
    return `grep:${args.join(",") || String(shelf.size)}`;
  }
});
