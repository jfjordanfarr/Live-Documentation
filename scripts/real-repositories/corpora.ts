/**
 * The pinned list of public repositories the standing run scans (`corpora.json`), and its rules.
 *
 * A list that breaks a rule is refused whole, with every problem named, before anything is fetched: a corpus whose
 * commit is a branch name or a short id would not be pinned, and a name in capitals could differ from another only by
 * case, and share its cache folder on Windows. Pure: it reads nothing and imports nothing.
 *
 * @module
 */

/** The machine the run imitates: the owner's work machine of 8 GB (2026-11-19), and how long a scan may take. */
export interface RunLimits {
  /** The resident memory, in megabytes, past which a scan's processes are stopped: the size of the owner's machine. */
  residentMegabytes: number;
  /** The heap Node is given, in megabytes: what V8 gives itself on a machine of that size. */
  heapMegabytes: number;
  /** The wall-clock ceiling of one scan, in seconds. */
  ceilingSeconds: number;
}

/** One public repository, pinned to one commit. */
export interface Corpus {
  /** The corpus's name in the table and its cache folder's name: lower-case letters, digits and hyphens. */
  name: string;
  /** Its public clone address, `https://` with no user, query or fragment. */
  url: string;
  /** The exact commit scanned: forty hexadecimal digits. */
  commit: string;
  /** Its licence, and the file in the repository that states it. */
  licence: string;
  /** Which of the owner's kinds of code it stands for. */
  standsFor: string;
  /** A folder of the checkout to scan in place of the whole, relative, with forward slashes. */
  path?: string;
}

/** The whole list: the limits and the corpora, in the order they are run. */
export interface CorpusList {
  about?: string;
  limits: RunLimits;
  corpora: Corpus[];
}

/** The list, or every problem that refuses it. */
export type CorpusListReading = { ok: true; list: CorpusList } | { ok: false; problems: string[] };

const LIST_KEYS = ["about", "limits", "corpora"];
const LIMIT_KEYS: Array<keyof RunLimits> = ["residentMegabytes", "heapMegabytes", "ceilingSeconds"];
const CORPUS_KEYS = ["name", "url", "commit", "licence", "standsFor", "path"];
const REQUIRED_TEXT: Array<keyof Corpus> = ["licence", "standsFor"];

/**
 * Reads a parsed `corpora.json` against its rules: every field present and of its form, no field the rules do not
 * know (so that a misspelt one is not silently ignored), names distinct and in lower case (so distinct without regard
 * to case), and each commit named once per address and folder.
 */
export function readCorpusList(input: unknown): CorpusListReading {
  const problems: string[] = [];
  if (!isRecord(input)) {
    return { ok: false, problems: ["the list is not a JSON object"] };
  }
  unknownKeys(input, LIST_KEYS, "the list", problems);
  if (input.about !== undefined && typeof input.about !== "string") {
    problems.push("about: not text");
  }

  const limits = readLimits(input.limits, problems);

  const corpora: Corpus[] = [];
  if (!Array.isArray(input.corpora) || input.corpora.length === 0) {
    problems.push("corpora: not a list of at least one corpus");
  } else {
    const names = new Set<string>();
    const pins = new Set<string>();
    input.corpora.forEach((entry: unknown, index: number) => {
      const corpus = readCorpus(entry, `corpora[${index}]`, problems);
      if (corpus === undefined) return;
      // Names are lower case by their rule, so two that differ only by case cannot both pass it.
      if (names.has(corpus.name)) {
        problems.push(`corpora[${index}].name: "${corpus.name}" is already the name of an earlier corpus`);
      }
      names.add(corpus.name);
      const pin = `${corpus.url.toLowerCase()} ${corpus.commit}${corpus.path === undefined ? "" : ` ${corpus.path}`}`;
      if (pins.has(pin)) {
        problems.push(`corpora[${index}]: the same address, commit and folder as an earlier corpus`);
      }
      pins.add(pin);
      corpora.push(corpus);
    });
  }

  if (problems.length > 0 || limits === undefined) {
    return { ok: false, problems };
  }
  return { ok: true, list: { ...(typeof input.about === "string" ? { about: input.about } : {}), limits, corpora } };
}

function readLimits(input: unknown, problems: string[]): RunLimits | undefined {
  if (!isRecord(input)) {
    problems.push("limits: not an object");
    return undefined;
  }
  unknownKeys(input, LIMIT_KEYS, "limits", problems);
  const limits: Partial<RunLimits> = {};
  for (const key of LIMIT_KEYS) {
    const value = input[key];
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
      problems.push(`limits.${key}: not a whole number above zero`);
    } else {
      limits[key] = value;
    }
  }
  if (limits.heapMegabytes !== undefined && limits.residentMegabytes !== undefined && limits.heapMegabytes > limits.residentMegabytes) {
    problems.push("limits.heapMegabytes: larger than the machine's memory, limits.residentMegabytes");
  }
  return LIMIT_KEYS.every((key) => limits[key] !== undefined) ? (limits as RunLimits) : undefined;
}

function readCorpus(input: unknown, where: string, problems: string[]): Corpus | undefined {
  if (!isRecord(input)) {
    problems.push(`${where}: not an object`);
    return undefined;
  }
  const before = problems.length;
  unknownKeys(input, CORPUS_KEYS, where, problems);

  const { name, url, commit, path } = input;
  if (typeof name !== "string" || !/^[a-z0-9][a-z0-9-]{0,62}$/u.test(name)) {
    problems.push(`${where}.name: not lower-case letters, digits and hyphens, beginning with a letter or digit`);
  }
  if (typeof url !== "string" || urlProblem(url) !== undefined) {
    problems.push(`${where}.url: ${typeof url === "string" ? urlProblem(url) : "not text"}`);
  }
  if (typeof commit !== "string" || !/^[0-9a-f]{40}$/u.test(commit)) {
    problems.push(`${where}.commit: not a full commit id of forty lower-case hexadecimal digits`);
  }
  for (const key of REQUIRED_TEXT) {
    const value = input[key];
    if (typeof value !== "string" || value.trim() === "") {
      problems.push(`${where}.${key}: missing or empty`);
    }
  }
  if (path !== undefined && (typeof path !== "string" || pathProblem(path) !== undefined)) {
    problems.push(`${where}.path: ${typeof path === "string" ? pathProblem(path) : "not text"}`);
  }

  if (problems.length > before) return undefined;
  return {
    name: name as string,
    url: url as string,
    commit: commit as string,
    licence: input.licence as string,
    standsFor: input.standsFor as string,
    ...(path !== undefined ? { path: path as string } : {})
  };
}

/** Why an address is not one to fetch anonymously, or `undefined` when it is. */
function urlProblem(text: string): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    return "not an address";
  }
  if (parsed.protocol !== "https:") return "not an https:// address";
  if (parsed.username !== "" || parsed.password !== "") return "names a user or a password, and a fetch carries neither";
  if (parsed.search !== "" || parsed.hash !== "") return "has a query or a fragment";
  if (text.trim() !== text || text.includes("\\")) return "has spaces at its ends or a backslash";
  return undefined;
}

/** Why a folder is not a plain relative folder of the checkout, or `undefined` when it is. */
function pathProblem(text: string): string | undefined {
  if (text === "" || text.startsWith("/") || /^[A-Za-z]:/u.test(text)) return "not a relative folder";
  if (text.includes("\\")) return "has a backslash; write folders with forward slashes";
  if (text.split("/").some((segment) => segment === "" || segment === "." || segment === "..")) {
    return "has an empty, \".\" or \"..\" segment";
  }
  return undefined;
}

function unknownKeys(input: Record<string, unknown>, known: readonly string[], where: string, problems: string[]): void {
  for (const key of Object.keys(input)) {
    if (!known.includes(key)) {
      problems.push(`${where}: "${key}" is not a field the list knows (${known.join(", ")})`);
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
