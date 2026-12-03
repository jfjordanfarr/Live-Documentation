import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * A folder made for the scanning page's progress cases: a .NET Framework solution and a Windows PowerShell module of
 * the owner's kind, written fresh into a temporary folder.
 *
 * @remarks
 * Made rather than taken from a public repository so that the suite needs no network and the folder's size is chosen:
 * enough C# and PowerShell that the two readers' tables built over every file of their language (C#'s types,
 * `buildTypeTable` in `adapters/csharp.ts`; PowerShell's workspace in `adapters/powershell.ts`) take seconds with the
 * processor slowed four times, which is what made the progress line stand still for two minutes on DNN Platform
 * (2026-12-03, `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/`). It is
 * honest for that purpose because the readers read it as they read real code: every file is valid C# or PowerShell,
 * with namespaces, `using` lines, base classes and calls across files, functions dot-sourced by a module and calling
 * one another, so that each table is built from real declarations and every file is read twice, once by each pass. Its
 * contents are not a fixture of what a reader finds; only the page's progress and its answering are asked of it.
 */
export function makeScannerSample(options: { projects?: number; filesPerProject?: number; scripts?: number } = {}): string {
  const projects = options.projects ?? 8;
  const filesPerProject = options.filesPerProject ?? 50;
  const scripts = options.scripts ?? 250;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "scanner-sample-"));
  const write = (relative: string, text: string): void => {
    const full = path.join(root, relative);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
  };

  const projectNames = Array.from({ length: projects }, (_, p) => `Contoso.Part${p}`);
  write("Contoso.sln", `Microsoft Visual Studio Solution File, Format Version 12.00\n${projectNames.map((name, p) => `Project("{FAE04EC0-301F-11D3-BF4B-00C04F79EFBC}") = "${name}", "${name}\\${name}.csproj", "{00000000-0000-0000-0000-${String(p).padStart(12, "0")}}"\nEndProject\n`).join("")}`);
  projectNames.forEach((name, p) => {
    const files: string[] = [];
    for (let f = 0; f < filesPerProject; f++) {
      const area = `Area${f % 5}`;
      const type = `Thing${p}x${f}`;
      const base = f > 0 ? `Thing${p}x${f - 1}` : "object";
      const other = p > 0 ? `Contoso.Part${p - 1}.Area${f % 5}.Thing${p - 1}x${f}` : "string";
      const relative = `${area}/${type}.cs`;
      files.push(relative);
      const methods = Array.from({ length: 8 }, (_, m) => `
        /// <summary>Does step ${m} of ${type}.</summary>
        /// <param name="input">What step ${m} works on.</param>
        public ${m % 2 ? "int" : "string"} Step${m}(${other} input, int count)
        {
            var local = new List<string>();
            for (var i = 0; i < count; i++) { local.Add(input?.ToString() ?? "${m}"); }
            return ${m % 2 ? "local.Count" : "string.Join(\",\", local)"};
        }`).join("\n");
      write(`${name}/${relative}`, `using System;
using System.Collections.Generic;
using System.Linq;
${p > 0 ? `using Contoso.Part${p - 1}.Area${f % 5};\n` : ""}
namespace ${name}.${area}
{
    /// <summary>${type}, a part of ${name}.</summary>
    public class ${type} : ${base === "object" ? "object" : base}
    {
        private readonly Dictionary<string, int> _counts = new Dictionary<string, int>();

        public ${type}() { }
${methods}
    }
}
`);
    }
    write(`${name}/${name}.csproj`, `<?xml version="1.0" encoding="utf-8"?>
<Project ToolsVersion="15.0" xmlns="http://schemas.microsoft.com/developer/msbuild/2003">
  <PropertyGroup>
    <OutputType>Library</OutputType>
    <RootNamespace>${name}</RootNamespace>
    <AssemblyName>${name}</AssemblyName>
    <TargetFrameworkVersion>v4.8</TargetFrameworkVersion>
  </PropertyGroup>
  <ItemGroup>
${files.map((file) => `    <Compile Include="${file.replace(/\//gu, "\\")}" />`).join("\n")}
  </ItemGroup>
${p > 0 ? `  <ItemGroup>\n    <ProjectReference Include="..\\Contoso.Part${p - 1}\\Contoso.Part${p - 1}.csproj" />\n  </ItemGroup>\n` : ""}</Project>
`);
  });

  const functions = Array.from({ length: scripts }, (_, s) => `Get-ContosoItem${s}`);
  functions.forEach((name, s) => {
    const calls = [functions[(s + 1) % scripts], functions[(s + 7) % scripts]];
    write(`ContosoTools/Public/${name}.ps1`, `function ${name} {
    <#
    .SYNOPSIS
    Gets item ${s} of the Contoso estate.
    .PARAMETER ComputerName
    The machine to ask.
    #>
    [CmdletBinding()]
    param(
        [Parameter(Mandatory = $true)]
        [string[]]$ComputerName,
        [int]$Retry = 3
    )
    process {
        foreach ($computer in $ComputerName) {
            $result = ${calls[0]} -ComputerName $computer -Retry ($Retry - 1)
            if ($null -eq $result) { $result = ${calls[1]} -ComputerName $computer }
            Write-Verbose "Item ${s} from $computer"
            [pscustomobject]@{ Computer = $computer; Item = ${s}; Result = $result }
        }
    }
}
`);
  });
  write("ContosoTools/ContosoTools.psm1", `$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Get-ChildItem -Path (Join-Path $here 'Public') -Filter '*.ps1' | ForEach-Object { . $_.FullName }
${functions.slice(0, 20).map((name) => `. "$here\\Public\\${name}.ps1"`).join("\n")}
Export-ModuleMember -Function *
`);
  write("ContosoTools/ContosoTools.psd1", `@{\n    RootModule = 'ContosoTools.psm1'\n    ModuleVersion = '1.0.0'\n    FunctionsToExport = @(${functions.slice(0, 20).map((name) => `'${name}'`).join(", ")})\n}\n`);
  write("build.ps1", `. "$PSScriptRoot\\ContosoTools\\Public\\${functions[0]}.ps1"\n${functions[0]} -ComputerName localhost\n`);
  return root;
}
