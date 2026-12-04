// For each pair the census proposes, the line of each side's naming attribute, to read by eye. It judges nothing.
// Usage: node places.mjs <folder> <proxyFile> <serviceFile>
import fs from "node:fs";
import path from "node:path";
const [root, proxy, service] = process.argv.slice(2);
const show = (file, pattern) => {
  const lines = fs.readFileSync(path.join(root, file), "utf8").split("\n");
  lines.forEach((line, index) => { if (pattern.test(line)) console.log(`${file}:${index + 1}: ${line.trim().slice(0, 200)}`); });
};
show(proxy, /WebServiceBinding|ServiceContract|class \w+ *: *[\w.]*(ClientProtocol|ClientBase)/);
if (service) show(service, /\[\s*(System\.Web\.Services\.)?WebService(Attribute)?\b|ServiceContract|^\s*public (partial )?(class|interface) /);
