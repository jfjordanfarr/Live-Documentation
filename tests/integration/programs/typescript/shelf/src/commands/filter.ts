import { register } from "./core/registry";

/** Filter notes by tag or state. */
export const filterCommand = register({
  name: "filter",
  summary: "Filter notes by tag or state.",
  run({ args, shelf }) {
    return `filter:${args.join(",") || String(shelf.size)}`;
  }
});
