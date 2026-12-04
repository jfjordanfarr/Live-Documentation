// Can the scanning page's own script run in a worker made from its text? Opens the page from disk, makes a worker from
// its one executable script, and reports the first error the worker meets and where in the script it stands.
import { chromium } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = "/workspaces/Live-Documentation/.claude/worktrees/agent-af3860b0c473f0cc7";
const { browserLaunchOptions } = await import(pathToFileURL(path.join(REPO, "tests/e2e/browser-launch.ts")).href);
const browser = await chromium.launch(browserLaunchOptions());
const page = await browser.newPage();
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(pathToFileURL(path.join(REPO, "dist/scanner/live-documentation-scanner.html")).href);
await page.waitForSelector("#scanner-drop-zone");
const result = await page.evaluate(async () => {
  const script = [...document.querySelectorAll("script")].find((s) => !s.type || s.type === "text/javascript" || s.type === "module")!;
  const text = script.textContent ?? "";
  const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
  const lines = text.split("\n");
  return await new Promise((resolve) => {
    const worker = new Worker(url);
    const started = performance.now();
    worker.onerror = (event) => {
      event.preventDefault();
      const line = lines[event.lineno - 1] ?? "";
      resolve({ message: event.message, lineno: event.lineno, colno: event.colno, lines: lines.length, chars: text.length, near: line.slice(Math.max(0, event.colno - 160), event.colno + 80), ms: performance.now() - started });
    };
    setTimeout(() => resolve({ message: "no error within 8 s", lines: lines.length, chars: text.length, ms: performance.now() - started }), 8000);
  });
});
console.log(JSON.stringify({ result, errors }, null, 2));
await browser.close();
