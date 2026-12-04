import { register } from "./core/registry";

/** List the notes on the shelf. */
export const listCommand = register({
  name: "list",
  summary: "List the notes on the shelf.",
  run({ args, shelf }) {
    return [...shelf.values()].filter(note => !note.archived).map(note => note.title).join("\n");
  }
});
