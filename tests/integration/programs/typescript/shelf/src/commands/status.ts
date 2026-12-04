import { register } from "./core/registry";

/** Count the notes, archived and not. */
export const statusCommand = register({
  name: "status",
  summary: "Count the notes, archived and not.",
  run({ args, shelf }) {
    const archived = [...shelf.values()].filter(note => note.archived).length;
    return `${shelf.size - archived} on the shelf, ${archived} archived`;
  }
});
