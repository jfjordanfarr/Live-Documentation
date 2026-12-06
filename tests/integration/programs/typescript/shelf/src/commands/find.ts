import { register } from "./core/registry";

/** Find notes by title prefix. */
export const findCommand = register({
  name: "find",
  summary: "Find notes by title prefix.",
  run({ args, shelf }) {
    return `find:${args.join(",") || String(shelf.size)}`;
  }
});
