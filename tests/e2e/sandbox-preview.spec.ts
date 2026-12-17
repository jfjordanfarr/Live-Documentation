/**
 * End-to-end regressions for Microsoft Teams / SharePoint iframe sandbox previews (`<iframe sandbox="allow-scripts">`
 * without `allow-same-origin`, producing an opaque `"null"` origin where `localStorage` and `history.replaceState`
 * throw `SecurityError`).
 *
 * Proves that both:
 * 1. A self-contained single-file Read-Only Share HTML loaded via `srcdoc` (`about:srcdoc`, opaque origin `"null"`)
 *    hydrates its embedded `.fpk` scan, board, external links, and bundled Markdown documents cleanly with zero
 *    uncaught errors and full interactive navigation.
 * 2. The hosted multi-file `dist/explorer` estate sample loaded inside `<iframe sandbox="allow-scripts">` renders the
 *    World Map and navigates into the Local Map cleanly with zero uncaught `SecurityError`s.
 */
import { expect, test } from "@playwright/test";
import fs from "node:fs";

import { renderBoard } from "../../packages/engine/src/live-docs/board";
import { scannerDataBlocks } from "../../packages/explorer/src/shared/scannerBuilder";
import { writeScan } from "../../packages/stored-form/src/storedForm";
import { SCANNER_HTML } from "./scanner-drop";

test.describe("sandboxed iframe preview (opaque origin, Teams / SharePoint model)", () => {
  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) {
      throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run live-documentation:scanner\` or \`npm run e2e:bundles\`.`);
    }
  });

  test("single-file read-only HTML runs inside <iframe sandbox='allow-scripts' srcdoc> with bundled docs and zero SecurityErrors", async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(`pageerror:${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`console:${message.text()}`);
    });

    const scan = await writeScan({
      head: { root: ".live-documentation", scanner: "live-documentation 0.0.0", leftOut: [] },
      files: [
        {
          codePath: "docs/guide.md",
          archetype: "document",
          entries: [],
          authored: "### Purpose\nSandboxed deployment guide.\n",
          symbols: [],
          dependencies: []
        },
        {
          codePath: "src/app.ts",
          archetype: "implementation",
          entries: [{ reason: "module" }],
          authored: "### Purpose\nEntry point.\n",
          symbols: [
            {
              name: "start",
              slug: "symbol-start",
              kind: "function",
              flags: [],
              references: [],
              sections: [],
              documentation: []
            }
          ],
          dependencies: []
        }
      ]
    });
    if (!scan.ok) throw new Error(scan.reason);

    const board = {
      path: "board.md",
      text: renderBoard({
        title: "Sandbox Preview",
        layer: 3,
        authored: "### Purpose\nSee the [Sandboxed Guide](docs/guide.md) for deployment details.",
        things: [
          {
            name: "app",
            from: ".",
            serves: [],
            holds: [],
            links: [{ label: "Repository", url: "https://example.com/repo" }]
          }
        ],
        connections: [],
        legend: [],
        layout: []
      })
    };

    const filledBlocks = scannerDataBlocks({
      embedScan: {
        bytes: scan.value,
        meta: {
          folderName: "sandbox-app",
          source: "saved",
          readOnly: true,
          board
        }
      },
      embedBundledDocs: {
        bundledMarkdown: {
          "docs/guide.md": "# Sandboxed Guide\n\nRendered inside opaque srcdoc.\n"
        },
        bundledMarkdownTree: {
          name: "",
          path: "",
          type: "folder",
          children: [{ name: "guide.md", path: "docs/guide.md", type: "file" }]
        },
        relatedDocLinks: [{ sourceId: "src/app.ts", targetPath: "docs/guide.md", direction: "cites" }]
      },
      readOnly: true
    });

    const blankHtml = fs.readFileSync(SCANNER_HTML, "utf8");
    const singleFileHtml = blankHtml
      .replace(scannerDataBlocks({}).join("\n"), () => filledBlocks.join("\n"))
      .replace(/<script\b[^>]*\bid="live-docs-scan-worker"[^>]*>[\s\S]*?<\/script>\s*/gu, "")
      .replace(/<script\b[^>]*\bdata-grammar="[^"]+"[^>]*>[\s\S]*?<\/script>\s*/gu, "")
      .replace("<body ", '<body data-read-only-share="true" ');

    await page.route("**/__sandbox-host__", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: '<!DOCTYPE html><html><body style="margin:0"><iframe id="preview" sandbox="allow-scripts" style="width:1280px;height:800px;border:0"></iframe></body></html>'
      });
    });

    await page.goto("/__sandbox-host__");
    await page.evaluate((html) => {
      const iframe = document.getElementById("preview") as HTMLIFrameElement;
      iframe.srcdoc = html;
    }, singleFileHtml);

    const frame = page.frameLocator("#preview");
    await expect(frame.locator("#view-world")).toHaveClass(/active/u, { timeout: 20_000 });
    await expect(frame.locator('#world-root .w-piece[data-piece="app"]')).toBeVisible();
    await expect(frame.locator("#scanner-provenance-chip")).toHaveText("Read-only snapshot");

    const iframeHandle = await page.locator("#preview").elementHandle();
    const contentFrame = await iframeHandle?.contentFrame();
    expect(contentFrame).not.toBeNull();
    const sandboxFacts = await contentFrame!.evaluate(() => {
      let storageBlocked = false;
      try {
        void window.localStorage.getItem("probe");
      } catch (error) {
        storageBlocked = error instanceof DOMException && error.name === "SecurityError";
      }
      return {
        origin: window.origin,
        href: window.location.href,
        storageBlocked
      };
    });
    expect(sandboxFacts).toEqual({
      origin: "null",
      href: "about:srcdoc",
      storageBlocked: true
    });

    // Pin the piece, verify safe external link attributes, and open into Local Map.
    await frame.locator('.w-label[data-piece="app"] .w-name').click();
    const evidence = frame.locator("#view-world .world-evidence");
    await expect(evidence).toHaveClass(/pinned/u);
    const extLink = evidence.locator("a.world-external-link");
    await expect(extLink).toHaveAttribute("href", "https://example.com/repo");
    await expect(extLink).toHaveAttribute("target", "_blank");
    await expect(extLink).toHaveAttribute("rel", "noopener noreferrer");

    await evidence.locator('a[data-open="app"]').click();
    await expect(frame.locator("#view-map")).toHaveClass(/active/u, { timeout: 15_000 });
    await frame.getByRole("button", { name: "Open src", exact: true }).click();
    await expect(frame.locator("#view-map .node-card").first()).toBeVisible();

    // Return to World Map and verify bundled Markdown docs open inside the single-file srcdoc sandbox.
    await frame.locator("#frame-crumbs").getByRole("button", { name: "World Map", exact: true }).click();
    await expect(frame.locator("#view-world")).toHaveClass(/active/u);
    await frame.getByRole("button", { name: "Read Sandbox Preview" }).click();
    await expect(frame.getByText("See the")).toBeVisible();
    await frame.getByRole("link", { name: "Sandboxed Guide" }).click();
    await expect(frame.getByText("Rendered inside opaque srcdoc.")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("hosted dist/explorer renders interactively inside <iframe sandbox='allow-scripts'> with zero SecurityErrors", async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(`pageerror:${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`console:${message.text()}`);
    });

    // Allow opaque-origin fetch of static bundle data as a CORS-enabled static host does.
    await page.route("**/samples/estate/**", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "access-control-allow-origin": "*"
        }
      });
    });

    await page.route("**/__sandbox-hosted__", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: '<!DOCTYPE html><html><body style="margin:0"><iframe id="preview" sandbox="allow-scripts" src="/samples/estate/index.html?view=world" style="width:1280px;height:800px;border:0"></iframe></body></html>'
      });
    });

    await page.goto("/__sandbox-hosted__");
    const frame = page.frameLocator("#preview");
    await expect(frame.locator("#view-world")).toHaveClass(/active/u, { timeout: 20_000 });
    await expect(frame.locator('#world-root .w-piece[data-piece="portal"]')).toBeVisible({ timeout: 20_000 });

    const iframeHandle = await page.locator("#preview").elementHandle();
    const contentFrame = await iframeHandle?.contentFrame();
    expect(contentFrame).not.toBeNull();
    const sandboxFacts = await contentFrame!.evaluate(() => {
      let storageBlocked = false;
      try {
        void window.localStorage.getItem("probe");
      } catch (error) {
        storageBlocked = error instanceof DOMException && error.name === "SecurityError";
      }
      return {
        origin: window.origin,
        storageBlocked
      };
    });
    expect(sandboxFacts).toEqual({
      origin: "null",
      storageBlocked: true
    });

    // Pin a piece on the World Map and step inside into the Local Map without triggering history SecurityErrors.
    await frame.locator('.w-label[data-piece="portal"] .w-name').click();
    const evidence = frame.locator("#view-world .world-evidence");
    await expect(evidence).toHaveClass(/pinned/u);
    await evidence.locator('a[data-open="portal"]').click();
    await expect(frame.locator("#view-map")).toHaveClass(/active/u, { timeout: 15_000 });
    await expect(frame.locator("#map-container .node-card").first()).toBeVisible();

    expect(errors).toEqual([]);
  });
});
