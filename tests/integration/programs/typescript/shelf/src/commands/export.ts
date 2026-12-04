import { register } from "./core/registry";

/** Write the shelf out as JSON. */
export const exportCommand = register({
  name: "export",
  summary: "Write the shelf out as JSON.",
  run({ args, shelf }) {
    return JSON.stringify([...shelf.values()]);
  }
});
