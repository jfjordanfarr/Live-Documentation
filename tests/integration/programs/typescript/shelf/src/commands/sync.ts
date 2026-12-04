import { register } from "./core/registry";

/** Say how many notes would be sent. */
export const syncCommand = register({
  name: "sync",
  summary: "Say how many notes would be sent.",
  run({ args, shelf }) {
    return `${shelf.size} notes to send`;
  }
});
