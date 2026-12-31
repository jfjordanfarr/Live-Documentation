/** A board for a scan that has none: the scanned folder is the only building on it. */

/** A folder's name as a board takes it. */
const plain = (name: string): string => name.replace(/[^A-Za-z0-9_-]+/gu, "-").replace(/^-+|-+$/gu, "") || "folder";
/** A board with one folder on it, for a scan that has none. */
export function boardOf(name: string): { text: string; path: string } { const thing = plain(name); return { path: "board.md", text: `# ${thing}\n\n## Metadata\n- Layer: 3\n\n## Authored\n### Purpose\nA scan of ${thing}.\n\n## Declared\n\n### Things\n\n#### \`${thing}\`\n- From: \`.\`\n\n### Connections\n_No connections declared_\n` }; }
