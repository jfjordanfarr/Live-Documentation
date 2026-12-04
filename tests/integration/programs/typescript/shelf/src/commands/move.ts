import { register } from "./core/registry";

/** Move a note to another place on the shelf. */
export const moveCommand = register({
  name: "move",
  summary: "Move a note to another place on the shelf.",
  run({ args, shelf }) {
    const note = shelf.get(args[0]);
    if (!note) return "no such note";
    shelf.delete(args[0]);
    shelf.set(args[1], { ...note, id: args[1] });
    return "moved";
  }
});
