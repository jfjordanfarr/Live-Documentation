#:package Microsoft.CodeAnalysis.CSharp@4.12.0
#:property Nullable=enable
#:property InvariantGlobalization=true
#:property PublishAot=false

// The compiler's own reading of the members a C# file declares that the C# reader draws: every method, constructor,
// property, field and event of a type (not of an enum) that is public, protected or internal, or stands in an
// interface, by name and by the line of its name, counted from 1. Parsed with no preprocessor symbol, so a member in a
// branch no symbol-less build compiles is not among them. One JSON line a file: {"folder", "path", "members": [[name, line]…]}.
// For the held measure of members in the census of files the readers could not read (README.md beside this).
//
// Usage: dotnet run roslyn-members.cs -- <folder> [<folder> ...]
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
        var members = new List<object[]>();
        foreach (var member in tree.GetRoot().DescendantNodes().OfType<MemberDeclarationSyntax>())
        {
            if (member.Parent is not TypeDeclarationSyntax owner) continue;
            var published = owner is InterfaceDeclarationSyntax || member.Modifiers.Any(m => m.IsKind(SyntaxKind.PublicKeyword) || m.IsKind(SyntaxKind.ProtectedKeyword) || m.IsKind(SyntaxKind.InternalKeyword));
            if (!published) continue;
            IEnumerable<SyntaxToken> names = member switch
            {
                MethodDeclarationSyntax m => new[] { m.Identifier },
                ConstructorDeclarationSyntax c => new[] { c.Identifier },
                PropertyDeclarationSyntax p => new[] { p.Identifier },
                EventDeclarationSyntax e => new[] { e.Identifier },
                BaseFieldDeclarationSyntax f => f.Declaration.Variables.Select(v => v.Identifier),
                _ => Array.Empty<SyntaxToken>()
            };
            foreach (var name in names) members.Add(new object[] { name.ValueText, name.GetLocation().GetLineSpan().StartLinePosition.Line + 1 });
        }
        if (members.Count == 0) continue;
        Console.WriteLine(JsonSerializer.Serialize(new { folder = root, path = Path.GetRelativePath(root, file).Replace('\\', '/'), members }));
    }
}
