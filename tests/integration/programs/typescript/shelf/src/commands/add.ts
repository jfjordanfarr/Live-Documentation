import { register } from "./core/registry";

/** Put a new note on the shelf. */
export const addCommand = register({
  name: "add",
  summary: "Put a new note on the shelf.",
  run({ args, shelf }) {
    const [title, ...body] = args;
    const id = String(shelf.size + 1);
    shelf.set(id, { id, title, body: body.join(" "), tags: [], archived: false });
    return id;
  }
});
