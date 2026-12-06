import { register } from "./core/registry";

/** Diagnose shelf storage health. */
export const doctorCommand = register({
  name: "doctor",
  summary: "Diagnose shelf storage health.",
  run({ args, shelf }) {
    return `doctor:${args.join(",") || String(shelf.size)}`;
  }
});
