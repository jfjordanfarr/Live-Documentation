/** Embed the unmodified archive pictures and script for a single offline copy of the pilot. */
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { createHash } = require("node:crypto");
const read = name => readFileSync(join(__dirname,name));
const source = read("reader.js").toString().replace(/"(\.\.\/[^"]+\.png)"/g,
  (_,file) => '"data:image/png;base64,' + read(file).toString("base64") + '"');
const hash = createHash("sha256").update(source).digest("base64");
const html = read("reader.html").toString()
  .replace("script-src 'self'", "script-src 'sha256-"+hash+"'")
  .replace('<script src="reader.js"></script>', () => "<script>"+source+"</script>");
writeFileSync(process.argv[2], html, {flag:"wx"});
