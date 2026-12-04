// The scanning page's scan worker run offline (2026-12-04, before the browser lane was free): the page's one executable
// script is run in a Node context with a worker's globals and no document, asked to scan a folder, and its questions
// are answered from the disk as the page's host answers them (entries sorted by code unit, bytes, first bytes, and the
// grammars from the page's own gzipped blocks). Prints what it got and writes the stored form's bytes.
//
//   node worker-sim.mjs <page.html> <folder> [out.fpk]
//
// Every answer is made an object of the context's own realm, as a real worker's structured clone makes it: answered
// with the host realm's Uint8Array, the tree-sitter loader took the grammar's bytes for a URL and every PowerShell file
// failed to map.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";

const [htmlPath, folder, outPath] = process.argv.slice(2);
const html = fs.readFileSync(htmlPath, "utf8");
const blocks = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const text = blocks.find((m) => !/type=/.test(m[1]))[2];
const grammars = new Map(blocks.filter((m) => /data-grammar="/.test(m[1])).map((m) => [/data-grammar="([^"]+)"/.exec(m[1])[1], m[2].trim()]));

const names = ["URL", "Blob", "TextDecoder", "TextEncoder", "WebAssembly", "performance", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "structuredClone", "atob", "btoa", "console", "Response", "Request", "Headers", "fetch", "DecompressionStream", "CompressionStream", "ReadableStream", "MessageChannel", "crypto", "AbortController", "Event", "EventTarget", "MessageEvent"];
const sandbox = {};
for (const name of names) if (name in globalThis) sandbox[name] = globalThis[name];
sandbox.self = sandbox;
sandbox.location = { href: "blob:null/sim" };
sandbox.navigator = { userAgent: "worker", hardwareConcurrency: 4 };
let listener;
sandbox.addEventListener = (type, fn) => { if (type === "message") listener = fn; };
const inRealm = (v) => v instanceof Uint8Array ? new (vm.runInContext("Uint8Array", sandbox))(v) : Array.isArray(v) ? v.map(inRealm) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, inRealm(x)])) : v;
const toWorker = (data) => setImmediate(() => listener({ data: inRealm(structuredClone(data)) }));

const ROOT = "/ws";
const local = (p) => path.join(folder, path.relative(ROOT, p));
const failure = (error) => ({ name: error.name, message: error.message, errno: error.errno, code: error.code, syscall: error.syscall, path: error.path });
const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
let asks = 0;
const started = Date.now();
const done = new Promise((resolve) => {
  sandbox.postMessage = (news) => {
    if (news.kind === "ask") {
      asks++;
      try {
        let value;
        if (news.op === "read") value = new Uint8Array(fs.readFileSync(local(news.path)));
        else if (news.op === "head") value = new Uint8Array(fs.readFileSync(local(news.path))).slice(0, news.bytes);
        else if (news.op === "entries") {
          const entries = fs.readdirSync(local(news.path), { withFileTypes: true });
          value = { files: entries.filter((e) => e.isFile()).map((e) => e.name).sort(byCodeUnit), folders: entries.filter((e) => e.isDirectory()).map((e) => e.name).sort(byCodeUnit) };
        } else value = new Uint8Array(zlib.gunzipSync(Buffer.from(grammars.get(news.op === "runtime" ? "runtime" : news.name), "base64")));
        toWorker({ kind: "answer", id: news.id, ok: true, value });
      } catch (error) {
        toWorker({ kind: "answer", id: news.id, ok: false, failure: failure(error) });
      }
    } else if (news.kind === "done" || news.kind === "failed") resolve(news);
  };
});
vm.createContext(sandbox);
new vm.Script(text, { filename: "page-script.js" }).runInContext(sandbox);
toWorker({ kind: "scan", workspaceRoot: ROOT, list: "", ignoreCase: true, ownOutput: [".live-documentation"], scanner: "live-documentation 0.0.0", leftOut: [] });
const news = await done;
console.log(news.kind, news.kind === "done" ? `${news.bytes.length} bytes` : news.message, `${asks} questions`, `${Date.now() - started} ms`);
if (news.kind === "done" && outPath) fs.writeFileSync(outPath, news.bytes);
