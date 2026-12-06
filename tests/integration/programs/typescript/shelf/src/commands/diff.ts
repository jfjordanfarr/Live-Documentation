import { register } from "./core/registry";

/** Show changes between two notes. */
export const diffCommand = register({
  name: "diff",
  summary: "Show changes between two notes.",
  run({ args, shelf }) {
    return `diff:${args.join(",") || String(shelf.size)}`;
  }
});
