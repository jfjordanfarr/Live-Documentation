import { register } from "./core/registry";

/** Replace the body of a note. */
export const editCommand = register({
  name: "edit",
  summary: "Replace the body of a note.",
  run({ args, shelf }) {
    return `edit:${args.join(",") || String(shelf.size)}`;
  }
});
