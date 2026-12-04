import { register } from "./core/registry";

/** Put a note away without removing it. */
export const archiveCommand = register({
  name: "archive",
  summary: "Put a note away without removing it.",
  run({ args, shelf }) {
    const note = shelf.get(args[0]);
    if (note) note.archived = true;
    return note ? "archived" : "no such note";
  }
});
