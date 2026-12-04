/** A note on the shelf. */
export interface Note {
  id: string;
  title: string;
  body: string;
  tags: string[];
  archived: boolean;
}

/** What a command is given: the words after its name, and the shelf it works on. */
export interface CommandInput {
  args: string[];
  shelf: Map<string, Note>;
}

/** A command the registry knows: its name, one line of help, and what it does. */
export interface Command {
  name: string;
  summary: string;
  run(input: CommandInput): string;
}
