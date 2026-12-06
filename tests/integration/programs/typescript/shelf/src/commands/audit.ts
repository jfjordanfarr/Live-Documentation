import { register } from "./core/registry";

/** Check notes for missing metadata. */
export const auditCommand = register({
  name: "audit",
  summary: "Check notes for missing metadata.",
  run({ args, shelf }) {
    return `audit:${args.join(",") || String(shelf.size)}`;
  }
});
