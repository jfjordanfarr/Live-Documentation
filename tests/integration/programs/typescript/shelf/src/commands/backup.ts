import { register } from "./core/registry";

/** Save a snapshot of the shelf. */
export const backupCommand = register({
  name: "backup",
  summary: "Save a snapshot of the shelf.",
  run({ args, shelf }) {
    return `backup:${args.join(",") || String(shelf.size)}`;
  }
});
