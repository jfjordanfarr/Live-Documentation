import { lookup } from "../commands/core/registry";
import { ask } from "./prompt";

const shelf = new Map();

/** Runs the command named first on the command line, with the rest as its words. */
export function main(argv: string[]): string {
  const [name = "list", ...args] = argv;
  return lookup(name).run({ args, shelf });
}

/** Asks for a command when none was given. */
export async function interactive(): Promise<string> {
  return main((await ask("shelf> ")).split(" "));
}
