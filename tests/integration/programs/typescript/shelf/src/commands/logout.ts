import { register } from "./core/registry";

/** Forget who is using the shelf. */
export const logoutCommand = register({
  name: "logout",
  summary: "Forget who is using the shelf.",
  run({ args, shelf }) {
    return "goodbye";
  }
});
