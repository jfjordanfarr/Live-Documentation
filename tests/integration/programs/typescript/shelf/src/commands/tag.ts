import { register } from "./core/registry";

/** Tag a note. */
export const tagCommand = register({
  name: "tag",
  summary: "Tag a note.",
  run({ args, shelf }) {
    const note = shelf.get(args[0]);
    if (note) note.tags.push(args[1]);
    return note ? "tagged" : "no such note";
  }
});
