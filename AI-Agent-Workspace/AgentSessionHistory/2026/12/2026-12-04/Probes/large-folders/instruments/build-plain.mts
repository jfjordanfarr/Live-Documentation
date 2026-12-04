// Builds the scanning page unminified, so that a profile of it names the functions.
import { buildScannerHtml } from "@live-documentation/explorer/shared/scannerBuilder";
await buildScannerHtml({ outputFile: process.argv[2], minify: false });
