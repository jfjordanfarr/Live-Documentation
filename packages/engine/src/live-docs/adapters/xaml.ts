/**
 * Windows of WPF, WinUI, MAUI and Avalonia (`.xaml`, `.axaml`): the code behind a window with the methods its controls call,
 * the windows and controls of the project it is built from, the pictures and styles it shows, and its named controls.
 */
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText, throwIfMachineFailure } from "../../tooling/sourceText";
import type { DependencyEntry, PublicSymbolEntry, SourceAnalysisResult } from "../core";
import { joinWorkspacePath, workspaceFile } from "./dotnetPaths";
import { withoutHtmlComments } from "./html";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";

const ATTRIBUTE = /([\w:.]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gu;

/** The files of a scan by their name without its ending, in small letters, once a run. */
const names = new WeakMap<WorkspaceFileIndex, ReadonlyMap<string, readonly string[]>>();
function filesNamed(name: string, files: WorkspaceFileIndex): readonly string[] {
  let known = names.get(files);
  if (!known) { const all = new Map<string, string[]>(); for (const file of files) if (/\.(?:a?xaml|cs)$/iu.test(file) && !/\.a?xaml\.cs$/iu.test(file)) { const key = file.slice(file.lastIndexOf("/") + 1).replace(/\.(?:a?xaml|cs)$/iu, "").toLowerCase(); const same = all.get(key); if (same) same.push(file); else all.set(key, [file]); } known = all; names.set(files, all); }
  return known.get(name.toLowerCase()) ?? [];
}

/** Language adapter for XAML: named controls as symbols; the code behind, the project's own controls, pictures and styles as dependencies. */
export const xamlAdapter: LanguageAdapter = {
  id: "xaml",
  extensions: [".xaml", ".axaml"],
  async analyze({ absolutePath, workspaceRoot, fileIndex }): Promise<SourceAnalysisResult | null> {
    const text = withoutHtmlComments(await readSourceText(absolutePath, fileIndex)), file = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)), folder = path.posix.dirname(file) === "." ? "" : path.posix.dirname(file);
    const symbols: PublicSymbolEntry[] = [], links = new Map<string, Set<string>>(), missing = new Set<string>(), lineAt = (at: number): number => text.slice(0, at).split("\n").length;
    const link = (to: string, name?: string): void => { const known = links.get(to) ?? new Set<string>(); links.set(to, known); if (name) known.add(name); };
    const behind = fileIndex ? workspaceFile(`${file}.cs`, fileIndex) : undefined; let code = "";
    if (behind) { link(behind); try { code = await readSourceText(path.join(workspaceRoot, behind), fileIndex); } catch (error) { throwIfMachineFailure(error); } }
    const declared = new Set([...code.matchAll(/\b(\w+)\s*\([^()]*\)\s*(?:\{|=>)/gu)].map((one) => one[1]));
    for (const element of text.matchAll(/<([A-Za-z_][\w.:-]*)((?:\s+[\w:.]+\s*=\s*(?:"[^"]*"|'[^']*'))*)/gu)) {
      const [, tag, attributes] = element, own = /^([A-Za-z_]\w*):(\w+)$/u.exec(tag);
      // `<local:ModuleBaseDlg>` is a class of the project, where one file carries its name.
      if (own && fileIndex && !/^(?:x|d|mc)$/u.test(own[1])) { const homes = filesNamed(own[2], fileIndex).filter((one) => one !== file); if (homes.length === 1) link(homes[0], own[2]); }
      for (const [, name, double, single] of attributes.matchAll(ATTRIBUTE)) {
        const value = double ?? single ?? "";
        if (name === "x:Name" || name === "Name") symbols.push({ name: value, kind: "variable", location: { line: lineAt(element.index), character: 1 } });
        else if (behind && declared.has(value)) link(behind, value);
        else if (fileIndex && /^(?:Source|Icon|ImageSource|UriSource)$/u.test(name) && /\.\w{2,5}$/u.test(value) && !/^[a-z]+:\/\//iu.test(value)) {
          const asked = value.replace(/^\/?[\w.]+;component\//u, "").replace(/^\//u, ""), found = [joinWorkspacePath(folder, asked), ...folder.split("/").map((_, i, all) => joinWorkspacePath(all.slice(0, all.length - 1 - i).join("/"), asked))].map((one) => (one ? workspaceFile(one, fileIndex) : undefined)).find((one) => one !== undefined);
          if (found) link(found); else missing.add(value);
        }
      }
    }
    const dependencies = [...links].sort(([left], [right]) => compareText(left, right)).map(([to, used]): DependencyEntry => ({ specifier: to, resolvedPath: to, symbols: [...used].sort(compareText), kind: "import" }));
    return { symbols, dependencies, ...(missing.size > 0 ? { notices: [...missing].sort(compareText).map((subject) => ({ reason: "paths no file in the workspace holds, left unlinked", subject, path: subject })) } : {}) };
  }
};
