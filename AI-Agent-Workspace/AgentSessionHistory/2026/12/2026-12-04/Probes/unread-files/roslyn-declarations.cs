#:package Microsoft.CodeAnalysis.CSharp@4.12.0
#:property Nullable=enable
#:property InvariantGlobalization=true
#:property PublishAot=false

// The compiler's own reading of every .cs file under the folders given, file by file, for the census of files the C#
// reader could not read (README.md beside this). For each file: how many syntax errors Roslyn's parser reports, the
// first of them, and how many type declarations (class, struct, interface, enum, record, delegate) its tree holds. No
// compilation and no preprocessor symbol: a declaration under `#if DEBUG` is inactive text here and is not counted,
// where the tree-sitter grammar reads every branch. One JSON line a file: {"path", "errors", "first", "types"}.
//
// Usage: dotnet run roslyn-declarations.cs -- <folder> [<folder> ...]
using System.Text.Json;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

var options = new CSharpParseOptions(LanguageVersion.Preview, DocumentationMode.None);
foreach (var folder in args)
{
    var root = Path.GetFullPath(folder);
    foreach (var file in Directory.EnumerateFiles(root, "*.cs", new EnumerationOptions { RecurseSubdirectories = true, IgnoreInaccessible = true, AttributesToSkip = 0 }).OrderBy(f => f, StringComparer.Ordinal))
    {
        string text;
        try { text = File.ReadAllText(file); } catch { continue; }
        var tree = CSharpSyntaxTree.ParseText(text, options);
        var errors = tree.GetDiagnostics().Where(d => d.Severity == DiagnosticSeverity.Error).ToList();
        var types = tree.GetRoot().DescendantNodes().Count(n => n is BaseTypeDeclarationSyntax || n is DelegateDeclarationSyntax);
        var first = errors.FirstOrDefault();
        Console.WriteLine(JsonSerializer.Serialize(new
        {
            path = Path.GetRelativePath(root, file).Replace('\\', '/'),
            folder = root,
            errors = errors.Count,
            first = first is null ? null : $"{first.Location.GetLineSpan().StartLinePosition.Line + 1}: {first.Id} {first.GetMessage()}",
            types
        }));
    }
}
