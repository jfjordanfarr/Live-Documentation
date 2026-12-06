import { register } from "./core/registry";

/** Clone a note with its tags. */
export const cloneCommand = register({
  name: "clone",
  summary: "Clone a note with its tags.",
  run({ args, shelf }) {
    return `clone:${args.join(",") || String(shelf.size)}`;
  }
});
