import { register } from "./core/registry";

/** Compare two notes side by side. */
export const compareCommand = register({
  name: "compare",
  summary: "Compare two notes side by side.",
  run({ args, shelf }) {
    return `compare:${args.join(",") || String(shelf.size)}`;
  }
});
