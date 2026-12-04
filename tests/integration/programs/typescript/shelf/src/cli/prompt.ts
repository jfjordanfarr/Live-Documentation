import { allCommands } from "../commands/core/registry";

/** Asks a question on the terminal, offering the commands' names as completions. */
export async function ask(question: string): Promise<string> {
  const names = allCommands().map(command => command.name);
  process.stdout.write(`${question}(${names.join(", ")}) `);
  for await (const line of process.stdin) return String(line).trim();
  return "";
}
