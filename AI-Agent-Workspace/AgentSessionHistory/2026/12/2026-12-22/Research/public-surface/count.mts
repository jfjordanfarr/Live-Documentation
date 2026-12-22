/**
 * Counts, in saved scans, how much of the public surface another file is seen to use, and what C# connections name.
 * Usage: npx tsx --tsconfig tsconfig.base.json <this file> name=path/to/scan.fpk ...
 */
import { readFileSync } from "node:fs";
import { readScan } from "../../../../../../../packages/stored-form/src/storedForm.ts";

const TYPE_KINDS = /^(class|interface|enum|struct|record|delegate|type)/;

for (const argument of process.argv.slice(2)) {
  const [name, path] = argument.split("=");
  const read = await readScan(readFileSync(path));
  if (!read.ok) {
    console.log(`${name}: not readable`);
    continue;
  }
  const files = read.value.files;
  const kindOf = new Map<string, string>();
  for (const file of files) for (const symbol of file.symbols) if (symbol.slug) kindOf.set(`${file.codePath}#${symbol.slug}`, symbol.kind);

  const used = new Set<string>();
  const csharp = { connections: 0, endAtType: 0, endAtMember: 0, startAtMember: 0 };
  let lists = 0;
  let promises = 0;
  for (const file of files) {
    for (const line of file.dependencies) {
      if (!line.to || line.to === file.codePath) continue;
      const target = `${line.to}#${line.toSymbol}`;
      if (line.toSymbol) used.add(target);
      if (!file.codePath.endsWith(".cs") || !line.to.endsWith(".cs")) continue;
      csharp.connections++;
      if (line.from) csharp.startAtMember++;
      const kind = kindOf.get(target);
      if (kind) TYPE_KINDS.test(kind) ? csharp.endAtType++ : csharp.endAtMember++;
    }
    for (const symbol of file.symbols) for (const reference of symbol.references) {
      const types = reference.role === "Parameters" ? reference.parameters.flatMap((parameter) => parameter.types) : reference.types;
      for (const type of types) {
        if (type.array) lists++;
        if (type.promise) promises++;
        if (type.to && type.toSymbol && type.to !== file.codePath) used.add(`${type.to}#${type.toSymbol}`);
      }
    }
  }
  const symbols = files.reduce((sum, file) => sum + file.symbols.length, 0);
  const usedHere = [...kindOf.keys()].filter((key) => used.has(key)).length;
  const keys = [...kindOf].filter(([, kind]) => kind === "key");
  console.log(JSON.stringify({ name, files: files.length, symbols, used: usedHere, keys: keys.length, keysUsed: keys.filter(([key]) => used.has(key)).length, lists, promises, csharp }));
}
