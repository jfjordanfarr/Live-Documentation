import { register } from "./core/registry";

/** Append text to an existing note. */
export const appendCommand = register({
  name: "append",
  summary: "Append text to an existing note.",
  run({ args, shelf }) {
    return `append:${args.join(",") || String(shelf.size)}`;
  }
});
