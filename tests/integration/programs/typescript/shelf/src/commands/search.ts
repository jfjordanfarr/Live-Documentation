import { register } from "./core/registry";

/** Find notes by a word. */
export const searchCommand = register({
  name: "search",
  summary: "Find notes by a word.",
  run({ args, shelf }) {
    return [...shelf.values()].filter(note => note.body.includes(args[0])).map(note => note.id).join(" ");
  }
});
