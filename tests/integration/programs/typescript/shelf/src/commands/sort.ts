import { register } from "./core/registry";

/** List notes in sorted order. */
export const sortCommand = register({
  name: "sort",
  summary: "List notes in sorted order.",
  run({ args, shelf }) {
    return `sort:${args.join(",") || String(shelf.size)}`;
  }
});
