// Collects every row the patched composer hands over and writes them when the scan ends.
const fs = require("node:fs");
const rows = [];
globalThis.__fieldTypesSink = (row) => rows.push(row);
process.on("exit", () => { if (process.env.FIELD_TYPES_OUT) fs.writeFileSync(process.env.FIELD_TYPES_OUT, JSON.stringify(rows)); });
