/** What a XAML window leads to. */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, expect, it } from "vitest";

import type { WorkspaceFileIndex } from "./index";
import { xamlAdapter } from "./xaml";

const made: string[] = [];
afterAll(async () => { for (const folder of made) await fs.rm(folder, { recursive: true, force: true }); });

it("leads a window to the methods behind it that its controls call, to the project's own controls, and to its pictures", async () => {
  const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "xaml-")); made.push(workspaceRoot);
  const files = {
    "App/Views/Main.xaml": "<local:BaseWindow x:Class=\"App.Main\" xmlns:local=\"clr-namespace:App\" Loaded=\"Main_Loaded\">\n  <!-- <Button Click=\"Gone_Click\"/> -->\n  <Button x:Name=\"save\" Content=\"Save_Click\" Click=\"Save_Click\"/>\n  <local:Gauge x:Name=\"gauge\"/>\n  <Image Source=\"/Resources/logo.png\"/>\n  <Image Source=\"gone.png\"/>\n  <TextBlock Text=\"Main_Loaded_not\"/>\n</local:BaseWindow>\n",
    "App/Views/Main.xaml.cs": "partial class Main { void Main_Loaded(object s, EventArgs e) { } void Save_Click(object s, EventArgs e) { } void Gone_Click(object s) { } }\n",
    "App/BaseWindow.cs": "class BaseWindow : Window { }\n", "App/Controls/Gauge.xaml": "<UserControl/>\n", "App/Controls/Gauge.xaml.cs": "partial class Gauge { }\n", "App/Resources/logo.png": ""
  };
  for (const [file, text] of Object.entries(files)) { await fs.mkdir(path.dirname(path.join(workspaceRoot, file)), { recursive: true }); await fs.writeFile(path.join(workspaceRoot, file), text); }
  const read = (await xamlAdapter.analyze({ absolutePath: path.join(workspaceRoot, "App/Views/Main.xaml"), workspaceRoot, fileIndex: new Set(Object.keys(files)) as WorkspaceFileIndex }))!;
  expect(Object.fromEntries(read.dependencies.map(({ resolvedPath, symbols }) => [resolvedPath, symbols]))).toEqual({ "App/BaseWindow.cs": ["BaseWindow"], "App/Controls/Gauge.xaml": ["Gauge"], "App/Resources/logo.png": [], "App/Views/Main.xaml.cs": ["Main_Loaded", "Save_Click"] });
  expect(read.symbols.map(({ name, location }) => [name, location!.line])).toEqual([["save", 3], ["gauge", 4]]); expect(read.notices?.map(({ subject }) => subject)).toEqual(["gone.png"]);
});
