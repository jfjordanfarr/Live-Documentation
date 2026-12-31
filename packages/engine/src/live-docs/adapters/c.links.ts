/**
 * Where a C or C++ file leads beyond the headers it names: to the file that defines what it calls, and to the header further
 * in that declares what it uses.
 *
 * A caller includes a header and never the file behind it, so a map of includes alone shows no way from `main.c` to `store.c`.
 * What joins the two is the linker's rule, one definition for a name, and that rule can be followed in the text: the file
 * calls a name that a header within its reach declares, and one file of the scan defines it. Where several do, as programs of
 * one repository often have each their own, it is the one that reaches the same header. Where that leaves several still, none
 * is drawn, and the name is counted.
 *
 * Held against the compiler on 2026-12-31: every source compiled alone, what one object file lacks and another defines
 * (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-31/Research/many-languages).
 */
import { compareText } from "../../tooling/compareText";
import type { DependencyEntry } from "../core";

/** What a file says of the names in it, beside what it declares. All of it is of the code alone: no comment, no text. */
export interface Names {
  /** Every name the code uses, and not only declares. */
  used: Set<string>;
  /** Those it calls. */
  called: Set<string>;
  /** Names of its functions' own: what they take, and their variables. */
  own: Set<string>;
  /** Names that belong to this file alone: `static`, or in a namespace without a name. */
  hidden: Set<string>;
  /** What it calls of something: `queue.push()`, `queue->push()`; and `Queue::push()` with its type, as `Queue.push`. */
  members: Set<string>;
  /** Types it makes one of: `new Queue`, `Queue queue;`, `make_unique<Queue>()`. */
  made: Set<string>;
  /** What it defines for others: a function by its name, a type's by both, as `Queue.push`. */
  defines: Set<string>;
  /** The choices of its enumerations, each with the name of the enumeration, or none where that has no name. */
  choices: Map<string, string>;
  /** What its macros write, by the macro's name: who uses the macro uses these. */
  macros: Map<string, string[]>;
}
/** The names of a file in which nothing was found yet. */
export function noNames(): Names {
  return { used: new Set(), called: new Set(), own: new Set(), hidden: new Set(), members: new Set(), made: new Set(), defines: new Set(), choices: new Map(), macros: new Map() };
}

/** The same as plain lists, as the cache of a scan keeps them. */
export type PackedNames = { [K in keyof Names]: K extends "choices" ? [string, string][] : K extends "macros" ? [string, string[]][] : string[] };

/** Names as plain lists. */
export function packNames(names: Names): PackedNames {
  return { used: [...names.used], called: [...names.called], own: [...names.own], hidden: [...names.hidden], members: [...names.members], made: [...names.made], defines: [...names.defines], choices: [...names.choices], macros: [...names.macros] };
}

/** Names from plain lists. */
export function unpackNames(names: PackedNames): Names {
  return { used: new Set(names.used), called: new Set(names.called), own: new Set(names.own), hidden: new Set(names.hidden), members: new Set(names.members), made: new Set(names.made), defines: new Set(names.defines), choices: new Map(names.choices), macros: new Map(names.macros) };
}

/** What is needed of a file to follow it: its names, what it declares, and the files its includes lead to, in their order. */
export interface Linked {
  names: Names;
  declarations: readonly { name: string; kind: string; member: boolean; qualifiedName?: string }[];
  includes: readonly string[];
}
/** All files of a scan written in C or C++, and which of them define a name. */
export interface Program { files: ReadonlyMap<string, Linked>; definers: ReadonlyMap<string, readonly string[]>; reach: Map<string, readonly string[]> }

/** The files of a scan as one, each name led to the files that define it. */
export function programOf(files: ReadonlyMap<string, Linked>): Program {
  const definers = new Map<string, string[]>();
  for (const [file, { names }] of files) for (const name of names.defines) { const known = definers.get(name); if (known) known.push(file); else definers.set(name, [file]); }
  return { files, definers, reach: new Map() };
}

/** The files a file reads in, the nearest first: its own includes, then theirs. */
export function reachOf(file: string, program: Program): readonly string[] {
  const known = program.reach.get(file); if (known) return known;
  const seen = new Set([file]), found: string[] = []; let next = [file];
  while (next.length > 0) { const further: string[] = []; for (const at of next) for (const to of program.files.get(at)?.includes ?? []) if (!seen.has(to)) { seen.add(to); found.push(to); further.push(to); } next = further; }
  program.reach.set(file, found); return found;
}

/** Whether a file means a name it uses as something from outside: not one of its functions' own, unless it calls it. */
export function meansOutside(name: string, { used, called, own, hidden }: Names): boolean {
  return used.has(name) && !hidden.has(name) && (called.has(name) || !own.has(name));
}

/** Whether a file is written for one system, as its name or its folder's says: `src/unix/tcp.c` and `src/win/tcp.c` define one function, and the build takes one of the two. */
const isForOneSystem = (file: string): boolean => file.toLowerCase().split(/[^a-z0-9]+/u).some((word) => SYSTEMS.has(word));
const SYSTEMS: ReadonlySet<string> = new Set("aix android apple bsd cygwin darwin dos freebsd haiku hpux hurd ibmi illumos ios linux mac macos mingw msvc netbsd openbsd freertos os2 os390 osx posix qnx rtos solaris sunos unix uwp vxworks wasi wasm win win32 win64 windows zephyr".split(" "));

const folderOf = (file: string): string => file.slice(0, file.lastIndexOf("/") + 1);

/** A file's names with those that the macros it uses write in its place, one inside another as far as they go. */
function written(file: string, names: Names, program: Program): Names {
  const readers = [file, ...reachOf(file, program)].map((one) => program.files.get(one)?.names.macros).filter((one) => one !== undefined && one.size > 0) as ReadonlyMap<string, string[]>[];
  if (readers.length === 0) return names;
  const more = new Set<string>(); let next = [...names.used];
  while (next.length > 0) {
    const further: string[] = [];
    for (const name of next) for (const macros of readers) for (const inner of macros.get(name) ?? []) if (!names.used.has(inner) && !more.has(inner)) { more.add(inner); further.push(inner); }
    next = further;
  }
  return more.size === 0 ? names : { ...names, used: new Set([...names.used, ...more]), called: new Set([...names.called, ...more]) };
}

/** Why a name leads nowhere that more than one file could answer. */
export const SEVERAL_DEFINE = "names several C or C++ files define, left unlinked";

/** What a file leads to beyond the headers it names itself, and the names it leaves open. */
export function linksOf(file: string, program: Program): { dependencies: DependencyEntry[]; open: string[] } {
  const self = program.files.get(file); if (!self) return { dependencies: [], open: [] };
  const names = written(file, self.names, program), links = new Map<string, Set<string>>(), open = new Set<string>();
  const link = (to: string, name: string): void => { if (to === file) return; const known = links.get(to); if (known) known.add(name); else links.set(to, new Set([name])); };
  const reach = reachOf(file, program), direct = new Set(self.includes);
  /** The file that defines a name; where several do, the one that reads the header that declares it; and each, where each does it for another system. */
  const definersOf = (key: string, header: string): readonly string[] => {
    const all = program.definers.get(key) ?? []; if (all.includes(file)) return [];
    const reads = all.length > 1 ? all.filter((one) => one === header || reachOf(one, program).includes(header)) : all;
    // Programs of one repository each keep their own of it in their own folder.
    const near = reads.length > 1 ? reads.filter((one) => folderOf(one) === folderOf(file)) : reads;
    if (near.length === 1) return near;
    if (reads.length > 1 && reads.every(isForOneSystem)) return reads;
    if (reads.length > 1) open.add(key); return [];
  };
  const settled = new Set<string>();
  for (const header of [file, ...reach]) {
    const read = program.files.get(header); if (!read) continue;
    for (const { name, kind, member, qualifiedName } of read.declarations) {
      if (member) {
        // A member by its type's name, which this file writes too: `Queue` and `.push()`.
        const type = qualifiedName?.split(".").at(-2); if (header === file || !type) continue;
        const called = names.members.has(`${type}.${name}`) || (names.members.has(name) && names.used.has(type)) || (kind === "constructor" && names.made.has(type));
        if (called) for (const to of definersOf(`${type}.${name}`, header)) link(to, name);
        continue;
      }
      if (settled.has(name) || !meansOutside(name, names) || OF_THE_LIBRARY.has(name)) continue;
      const answers = kind === "function" || kind === "variable";
      if (header === file && (!answers || names.defines.has(name))) continue;
      const to = answers ? definersOf(name, header) : [];
      if (to.length > 0) for (const one of to) link(one, name);
      // What the file's own include declares is said on that include; a header further in is named only for what nothing else answers.
      else if (header !== file && !direct.has(header)) {
        link(header, name);
        // A type each system has its own of, as `uv_buf_t` of libuv, stands in all of their headers.
        if (isForOneSystem(header)) for (const other of reach) if (other !== header && !direct.has(other) && isForOneSystem(other) && program.files.get(other)?.declarations.some((one) => !one.member && one.name === name)) link(other, name);
      }
      if (to.length > 0 || header !== file) settled.add(name);
    }
    if (header !== file && !direct.has(header)) for (const [choice, type] of read.names.choices) if (!settled.has(choice) && meansOutside(choice, names)) { settled.add(choice); link(header, type); }
  }
  const dependencies = [...links].sort(([a], [b]) => compareText(a, b)).map(([to, found]): DependencyEntry => ({ specifier: to, resolvedPath: to, symbols: [...found].filter(Boolean).sort(), kind: "import" }));
  return { dependencies, open: [...open].sort() };
}

/** Functions of C's own library. A repository may hold its own of them for a machine without one, and who calls them does not mean those. */
const OF_THE_LIBRARY: ReadonlySet<string> = new Set(("abort abs acos asin assert atan atan2 atexit atof atoi atol bsearch calloc ceil close cos errno exit exp fabs fclose feof ferror fflush fgets floor fmod fopen fprintf fputc fputs fread free fseek ftell fwrite getc getchar getenv gets isalnum isalpha isdigit islower isprint isspace isupper isxdigit labs ldexp log log10 longjmp malloc memchr memcmp memcpy memmove memset modf open pow printf putc putchar puts qsort raise rand read realloc remove rename rewind scanf setjmp signal sin snprintf sprintf sqrt srand sscanf stat strcasecmp strcat strchr strcmp strcpy strcspn strdup strerror strlen strncasecmp strncat strncmp strncpy strpbrk strrchr strspn strstr strtod strtok strtol strtoul system tan time tolower toupper va_arg va_end va_start vfprintf vprintf vsnprintf vsprintf write").split(" "));
/**
 * Headers that come with the language or the system. `#include <string.h>` means the system's, whatever file of that name
 * lies in the repository; `#include <util/strings.h>` is looked for among its files, since much code writes its own headers so.
 */
const OF_THE_SYSTEM: ReadonlySet<string> = new Set(("assert complex ctype errno fenv float inttypes iso646 limits locale math setjmp signal stdalign stdarg stdatomic stdbool stddef stdint stdio stdlib string tgmath threads time uchar wchar wctype "
  + "aio cpio dirent dlfcn fcntl fmtmsg fnmatch ftw getopt glob grp iconv langinfo libgen malloc memory monetary mqueue ndbm netdb nl_types poll pthread pwd regex sched search semaphore spawn strings stropts syslog tar termios trace ulimit unistd utime utmpx values wordexp "
  + "windows winsock2 ws2tcpip io direct process conio crtdbg tchar intrin immintrin emmintrin xmmintrin x86intrin arm_neon cpuid byteswap endian execinfo ucontext alloca").split(" ").map((name) => `${name}.h`));
/** Whether an include in angle brackets means the language's or the system's own header, and no file of the repository. */
export function isOfTheSystem(specifier: string): boolean {
  return !/\.[A-Za-z]+$/u.test(specifier) || OF_THE_SYSTEM.has(specifier) || /^(?:sys|arpa|net|netinet|netinet6|linux|asm|asm-generic|mach|machine|bits|rpc|scsi|sound|video|X11|GL|GLES\d?|EGL|openssl|gtest|gmock|boost|gnu)\//u.test(specifier);
}
