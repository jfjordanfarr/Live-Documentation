import { register } from "./core/registry";

/** Bring an archived note back. */
export const restoreCommand = register({
  name: "restore",
  summary: "Bring an archived note back.",
  run({ args, shelf }) {
    const note = shelf.get(args[0]);
    if (note) note.archived = false;
    return note ? "restored" : "no such note";
  }
});
