// On paper, not built: what a narrower reading of "a string of SQL" would keep and lose. The narrower reading takes a
// string as SQL only when its own text begins (after blanks, comments, `(` and `;`) with a word that begins a T-SQL
// statement, and an UPDATE only when a SET follows. It is measured on the census's places of SQL with a verb: those
// that name an object the scan creates and are drawn today (a line the narrowing could lose), and those that name
// nothing the scan creates (a kept name, for C#, or nothing, for PowerShell).
// Usage: node statement-start.mjs <census.json>...
import fs from "node:fs";

const STARTS = /^(?:SELECT|INSERT|UPDATE|DELETE|MERGE|EXEC|EXECUTE|WITH|TRUNCATE|CREATE|ALTER|DROP|DECLARE|SET|IF|BEGIN|USE|GRANT|DENY|REVOKE|PRINT|RAISERROR|THROW|WHILE|RETURN|OPEN|FETCH|CLOSE|DEALLOCATE|BULK|BACKUP|RESTORE|DBCC|WAITFOR|COMMIT|ROLLBACK)\b/iu;
function statementLike(value) {
  const text = value.replace(/^(?:\s|--[^\n]*\n|\/\*[\s\S]*?\*\/|[(;])+/u, "");
  if (!STARTS.test(text)) return false;
  if (/^UPDATE\b/iu.test(text) && !/\bSET\b/iu.test(text)) return false;
  return true;
}
const tally = {};
for (const file of process.argv.slice(2)) {
  for (const [name, census] of Object.entries(JSON.parse(fs.readFileSync(file, "utf8")))) {
    for (const place of census.all) {
      if (place.form !== "SQL with a verb") continue;
      const kind = place.class === "created in the scan" && place.drawnToday ? "drawn today" : place.class === "not created in the scan" ? "names nothing the scan creates" : undefined;
      if (!kind) continue;
      const row = ((tally[name] ??= {})[kind] ??= { places: 0, statementLike: 0, lost: [] });
      row.places++;
      if (statementLike(place.value)) row.statementLike++;
      else if (row.lost.length < 12) row.lost.push(`${place.file}:${place.line} ${place.value.slice(0, 90).replace(/\n/gu, " ")}`);
    }
  }
}
for (const [name, kinds] of Object.entries(tally)) {
  for (const [kind, row] of Object.entries(kinds)) {
    console.log(`${name} | ${kind} | ${row.places} | statement-like ${row.statementLike} | not ${row.places - row.statementLike}`);
    if (kind === "drawn today") for (const lost of row.lost) console.log(`    lost: ${lost}`);
  }
}
