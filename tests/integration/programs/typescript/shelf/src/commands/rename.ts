import { register } from "./core/registry";

/** Give a note a new title. */
export const renameCommand = register({
  name: "rename",
  summary: "Give a note a new title.",
  run({ args, shelf }) {
    const note = shelf.get(args[0]);
    if (note) note.title = args[1];
    return note ? "renamed" : "no such note";
  }
});
