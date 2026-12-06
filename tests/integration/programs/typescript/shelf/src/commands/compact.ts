import { register } from "./core/registry";

/** Compact stored shelf records. */
export const compactCommand = register({
  name: "compact",
  summary: "Compact stored shelf records.",
  run({ args, shelf }) {
    return `compact:${args.join(",") || String(shelf.size)}`;
  }
});
