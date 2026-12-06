import { register } from "./core/registry";

/** Mark a note read-only. */
export const freezeCommand = register({
  name: "freeze",
  summary: "Mark a note read-only.",
  run({ args, shelf }) {
    return `freeze:${args.join(",") || String(shelf.size)}`;
  }
});
