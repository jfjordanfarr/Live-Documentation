#:package Microsoft.CodeAnalysis.CSharp@4.12.0
#:property Nullable=enable
#:property InvariantGlobalization=true
#:property PublishAot=false

// The C# oracle for the C# reader: the compiler's own binding, Roslyn, over a folder's C# files. One compilation for
// each project (a .csproj folder; its .cs files not under a nested project folder, bin or obj), each referencing the
// compilations of the projects it references; no framework or package references, so a name reached only through a
// framework type does not bind. Every simple name in a file is bound, and a source symbol declared in another file of
// the folder is an edge to each file declaring it (every part of a partial type), named by whether a type or only a
// member carried it. A namespace is no edge: every file that opens one declares it.
//
// The projects' references come on standard input as JSON, {"references": {"<project>": ["<project>", ...] | null}},
// the paths relative to the folder given as the only argument: MSBuild's evaluation, as the caller asked it. A project
// given null is one MSBuild could not evaluate, and its references are its XML's <ProjectReference> elements, read by
// System.Xml, so that a comment is no element, every condition taken as met. Every project's XML elements are printed
// too, so that the caller can tell a reference under a condition the default configuration does not meet.
//
// It prints, as JSON: the tool, the projects with how each one's references were read, the counts of names bound, every
// edge, every file's declared type names (simple, without type parameters), by which the caller tells a namesake, and
// every documentation comment's `cref` (on whatever element carries it) with the compiler's resolution of it: the
// symbol's kind and name, the files that declare it and the file and line of each declaration (and of its type's, for
// a member), every candidate where it cannot choose, or none; with the line of the declaration the comment documents,
// and as `unparsed` a `cref` the compiler's grammar does not take. A `cref` in a section the preprocessor symbols above
// leave inactive is not parsed, and is not among them. Added on 2026-11-22, so that an author's documentation
// reference, which the owner asked to be honoured, is measured before a reader draws it; its declarations the same
// day, when an independent review showed that file pairs hide a wrong overload and every reference within one file.
// Written on 2026-11-21 from the November 19 probe's compiler-edges program (Probes/dotnet-gaps), whose references were
// read by a pattern that took a commented-out reference for a real one.
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

var root = Path.GetFullPath(args[0]);
// With `--signatures`, every type a declaration's signature writes is bound too and printed as `signatures` (below).
var withSignatures = args.Skip(1).Contains("--signatures");
string Rel(string p) => Path.GetRelativePath(root, p).Replace('\\', '/');
bool Skipped(string p) => p.Contains("/.git/") || p.Contains("/.live-documentation/") || p.Contains("/obj/") || p.Contains("/bin/") || p.Contains("/node_modules/") || p.Contains("/expected/");

var input = JsonDocument.Parse(Console.In.ReadToEnd()).RootElement.GetProperty("references");
var projectFiles = Directory.EnumerateFiles(root, "*.csproj", SearchOption.AllDirectories).Where(p => !Skipped(p)).OrderBy(p => p, StringComparer.Ordinal).ToList();
var projectDirs = projectFiles.Select(p => Path.GetDirectoryName(p)!).ToHashSet();
var csFiles = Directory.EnumerateFiles(root, "*.cs", SearchOption.AllDirectories).Where(p => !Skipped(p)).OrderBy(p => p, StringComparer.Ordinal).ToList();
string? ProjectOf(string file)
{
    var d = Path.GetDirectoryName(file);
    while (d != null && d.Length >= root.Length) { if (projectDirs.Contains(d)) return d; d = Path.GetDirectoryName(d); }
    return null;
}
var filesByProject = csFiles.GroupBy(f => ProjectOf(f) ?? root).ToDictionary(g => g.Key, g => g.ToList());

// A project's <ProjectReference> elements by System.Xml: a comment is no element, and every condition is taken as met.
List<string> XmlReferences(string projectFile)
{
    var found = new List<string>();
    try
    {
        foreach (var element in XDocument.Load(projectFile).Descendants().Where(e => e.Name.LocalName == "ProjectReference"))
        {
            var include = element.Attribute("Include")?.Value;
            if (include != null) found.Add(Rel(Path.GetFullPath(Path.Combine(Path.GetDirectoryName(projectFile)!, include.Replace('\\', '/')))));
        }
    }
    catch (System.Xml.XmlException) { }
    return found.Distinct().OrderBy(r => r, StringComparer.Ordinal).ToList();
}

var projects = new List<object>();
var refs = new Dictionary<string, List<string>>();
var sdkStyle = new HashSet<string>();
foreach (var p in projectFiles)
{
    var rel = Rel(p);
    var xml = XmlReferences(p);
    List<string> taken;
    string readBy;
    if (input.TryGetProperty(rel, out var given) && given.ValueKind == JsonValueKind.Array)
    {
        taken = given.EnumerateArray().Select(e => e.GetString()!).ToList();
        readBy = "msbuild";
    }
    else
    {
        taken = xml;
        readBy = "xml";
    }
    // A reference's folder is found as Windows finds it, whatever its case: DNN's projects name `DotNetNuke.Log4Net`, a
    // folder spelled `DotNetNuke.Log4net`, and on a filesystem that tells case apart the reference is otherwise lost.
    var dir = Path.GetDirectoryName(p)!;
    refs[dir] = taken.Select(r => Path.GetDirectoryName(Path.Combine(root, r))!)
        .Select(d => projectDirs.Contains(d) ? d : projectDirs.FirstOrDefault(known => string.Equals(known, d, StringComparison.OrdinalIgnoreCase)) ?? d)
        .Where(projectDirs.Contains).Distinct().ToList();
    // An SDK-style project (`<Project Sdk="…">`) compiles against every project its references reach; a classic one only
    // against those it names. A folder holding one of each compiles as the SDK-style one.
    var sdk = IsSdkStyle(p);
    if (sdk) sdkStyle.Add(dir);
    projects.Add(new { project = rel, readBy, style = sdk ? "sdk" : "classic", references = taken, xmlReferences = xml });
}

bool IsSdkStyle(string projectFile)
{
    try
    {
        var project = XDocument.Load(projectFile).Root;
        return project?.Attribute("Sdk") != null || project?.Elements().Any(e => e.Name.LocalName == "Sdk") == true
            || project?.Elements().Any(e => e.Name.LocalName == "Import" && e.Attribute("Sdk") != null) == true;
    }
    catch (System.Xml.XmlException) { return false; }
}

// Documentation comments are parsed (not diagnosed), so that each `cref` is a node the semantic model resolves; the
// code's names are walked without descending into trivia, so the edges are those the code binds, as before.
var parseOptions = new CSharpParseOptions(LanguageVersion.Latest, DocumentationMode.Parse, SourceCodeKind.Regular, new[] { "DEBUG", "TRACE", "NET48", "NETFRAMEWORK" });
var compilations = new Dictionary<string, CSharpCompilation>();
var visiting = new HashSet<string>();
CSharpCompilation Build(string dir)
{
    if (compilations.TryGetValue(dir, out var done)) return done;
    visiting.Add(dir);
    var references = new List<MetadataReference>();
    foreach (var r in refs.GetValueOrDefault(dir) ?? new List<string>())
        if (!visiting.Contains(r) && filesByProject.ContainsKey(r)) references.Add(Build(r).ToMetadataReference());
    // An SDK-style project also sees the projects its references reach, as its references flow on to it; a classic one
    // does not, as csc is given only the assemblies it names. A compilation's metadata reference does not carry its own
    // references, so the reached ones are added here.
    if (sdkStyle.Contains(dir))
    {
        var seen = new HashSet<string>(refs.GetValueOrDefault(dir) ?? new List<string>());
        var queue = new Queue<string>(seen);
        while (queue.Count > 0)
            foreach (var further in refs.GetValueOrDefault(queue.Dequeue()) ?? new List<string>())
                if (further != dir && seen.Add(further))
                {
                    queue.Enqueue(further);
                    if (!visiting.Contains(further) && filesByProject.ContainsKey(further)) references.Add(Build(further).ToMetadataReference());
                }
    }
    var trees = (filesByProject.GetValueOrDefault(dir) ?? new List<string>()).Select(f => CSharpSyntaxTree.ParseText(File.ReadAllText(f), parseOptions, f)).ToList();
    var name = Regex.Replace(Rel(dir), "[^A-Za-z0-9_.]", "_");
    var compilation = CSharpCompilation.Create(name.Length == 0 ? "root" : name, trees, references, new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary, allowUnsafe: true));
    visiting.Remove(dir);
    compilations[dir] = compilation;
    return compilation;
}

long names = 0, bound = 0;
var edges = new List<object>();
var crefs = new List<object>();
var signatures = new List<object>();

// The types a signature writes, as the C# reader lists them (`typeReferencesOf` in adapters/csharp.ts): a name, a
// generic name and each of its type arguments, the last name of a qualified name (bound whole), and through nullable,
// array, pointer, ref and tuple types; `var`, keywords and other forms give none.
IEnumerable<(string name, TypeSyntax node)> WrittenTypes(TypeSyntax? type)
{
    switch (type)
    {
        case null: yield break;
        case IdentifierNameSyntax identifier: yield return (identifier.Identifier.Text, identifier); break;
        case GenericNameSyntax generic:
            yield return (generic.Identifier.Text, generic);
            foreach (var argument in generic.TypeArgumentList.Arguments) foreach (var inner in WrittenTypes(argument)) yield return inner;
            break;
        case QualifiedNameSyntax qualified:
            if (qualified.Right is GenericNameSyntax right)
            {
                yield return (right.Identifier.Text, qualified);
                foreach (var argument in right.TypeArgumentList.Arguments) foreach (var inner in WrittenTypes(argument)) yield return inner;
            }
            else yield return (qualified.Right.Identifier.Text, qualified);
            break;
        case AliasQualifiedNameSyntax alias: foreach (var inner in WrittenTypes(alias.Name)) yield return inner; break;
        case NullableTypeSyntax nullable: foreach (var inner in WrittenTypes(nullable.ElementType)) yield return inner; break;
        case ArrayTypeSyntax array: foreach (var inner in WrittenTypes(array.ElementType)) yield return inner; break;
        case PointerTypeSyntax pointer: foreach (var inner in WrittenTypes(pointer.ElementType)) yield return inner; break;
        case RefTypeSyntax reference: foreach (var inner in WrittenTypes(reference.Type)) yield return inner; break;
        case ScopedTypeSyntax scoped: foreach (var inner in WrittenTypes(scoped.Type)) yield return inner; break;
        case TupleTypeSyntax tuple: foreach (var element in tuple.Elements) foreach (var inner in WrittenTypes(element.Type)) yield return inner; break;
    }
}

// Each signature of a declaration: its line (the declared name's), and the types it writes with where each sits:
// `base` (a base list), `constraint`, `returns`, or a parameter's name.
IEnumerable<(int line, string place, TypeSyntax type)> SignatureTypes(MemberDeclarationSyntax member)
{
    int LineOf(SyntaxToken token) => token.GetLocation().GetLineSpan().StartLinePosition.Line + 1;
    IEnumerable<(int, string, TypeSyntax)> Parameters(int line, ParameterListSyntax? list) =>
        (list?.Parameters ?? default).Where(p => p.Type != null).Select(p => (line, p.Identifier.Text, p.Type!));
    switch (member)
    {
        case BaseTypeDeclarationSyntax type:
        {
            var line = LineOf(type.Identifier);
            foreach (var entry in type.BaseList?.Types ?? default) yield return (line, "base", entry.Type);
            if (type is TypeDeclarationSyntax declared)
            {
                foreach (var clause in declared.ConstraintClauses)
                    foreach (var constraint in clause.Constraints.OfType<TypeConstraintSyntax>()) yield return (line, "constraint", constraint.Type);
                foreach (var p in Parameters(line, declared.ParameterList)) yield return p;
            }
            break;
        }
        case MethodDeclarationSyntax method:
        {
            var line = LineOf(method.Identifier);
            yield return (line, "returns", method.ReturnType);
            foreach (var p in Parameters(line, method.ParameterList)) yield return p;
            break;
        }
        case ConstructorDeclarationSyntax constructor:
            foreach (var p in Parameters(LineOf(constructor.Identifier), constructor.ParameterList)) yield return p;
            break;
        case DelegateDeclarationSyntax @delegate:
        {
            var line = LineOf(@delegate.Identifier);
            yield return (line, "returns", @delegate.ReturnType);
            foreach (var p in Parameters(line, @delegate.ParameterList)) yield return p;
            break;
        }
    }
}
var declared = new SortedDictionary<string, string[]>(StringComparer.Ordinal);
foreach (var dir in filesByProject.Keys.OrderBy(d => d, StringComparer.Ordinal))
{
    var compilation = Build(dir);
    foreach (var tree in compilation.SyntaxTrees)
    {
        var model = compilation.GetSemanticModel(tree, ignoreAccessibility: true);
        var from = Rel(tree.FilePath);
        declared[from] = tree.GetRoot().DescendantNodes().OfType<BaseTypeDeclarationSyntax>().Select(t => t.Identifier.Text)
            .Concat(tree.GetRoot().DescendantNodes().OfType<DelegateDeclarationSyntax>().Select(d => d.Identifier.Text)).Distinct().OrderBy(n => n, StringComparer.Ordinal).ToArray();
        var byTarget = new SortedDictionary<string, (SortedSet<string> type, SortedSet<string> member)>(StringComparer.Ordinal);
        foreach (var node in tree.GetRoot().DescendantNodes().OfType<SimpleNameSyntax>())
        {
            names++;
            var info = model.GetSymbolInfo(node);
            var symbol = info.Symbol ?? (info.CandidateSymbols.Length == 1 ? info.CandidateSymbols[0] : null);
            if (symbol == null) continue;
            bound++;
            if (symbol is INamespaceSymbol) continue;
            if (symbol is IMethodSymbol { ReducedFrom: not null } reduced) symbol = reduced.ReducedFrom;
            if (symbol is IMethodSymbol { MethodKind: MethodKind.Constructor } ctor) symbol = ctor.ContainingType;
            if (symbol is INamedTypeSymbol named && !SymbolEqualityComparer.Default.Equals(named, named.OriginalDefinition)) symbol = named.OriginalDefinition;
            var isType = symbol is INamedTypeSymbol;
            foreach (var reference in symbol.DeclaringSyntaxReferences)
            {
                var to = reference.SyntaxTree.FilePath;
                if (string.IsNullOrEmpty(to) || to == tree.FilePath) continue;
                var key = Rel(to);
                if (!byTarget.TryGetValue(key, out var sets)) byTarget[key] = sets = (new SortedSet<string>(StringComparer.Ordinal), new SortedSet<string>(StringComparer.Ordinal));
                (isType ? sets.type : sets.member).Add(isType ? symbol.Name : $"{symbol.ContainingType?.Name}.{symbol.Name}");
            }
        }
        foreach (var (to, sets) in byTarget) edges.Add(new { from, to, type = sets.type, member = sets.member });

        // Every type a signature writes, bound where it is written: the files that declare the type the compiler takes
        // (every part of a partial type; none for a type outside the folder), or, where it cannot choose, every
        // candidate's, with the reason.
        if (withSignatures)
        {
            foreach (var member in tree.GetRoot().DescendantNodes().OfType<MemberDeclarationSyntax>())
            {
                foreach (var (line, place, type) in SignatureTypes(member))
                {
                    foreach (var (written, node) in WrittenTypes(type))
                    {
                        var info = model.GetSymbolInfo(node);
                        var found = info.Symbol != null ? new[] { info.Symbol } : info.CandidateSymbols.ToArray();
                        // A type parameter (`T` of `Get<T>`) is declared by its own signature, not by a type: it names no file.
                        var typeParameter = info.Symbol is ITypeParameterSymbol;
                        var files = typeParameter ? Array.Empty<string>() : found.Select(s => s is INamedTypeSymbol named ? named.OriginalDefinition : s)
                            .SelectMany(s => s.DeclaringSyntaxReferences.Select(r => r.SyntaxTree.FilePath))
                            .Where(f => !string.IsNullOrEmpty(f)).Select(Rel).Distinct().OrderBy(f => f, StringComparer.Ordinal).ToArray();
                        var outcome = typeParameter ? "type parameter" : info.Symbol != null ? "bound" : found.Length > 0 ? info.CandidateReason.ToString() : "unbound";
                        signatures.Add(new { from, line, place, written, at = node.GetLocation().GetLineSpan().StartLinePosition.Line + 1, outcome, files });
                    }
                }
            }
        }

        // Every documentation reference: a `cref` on any element of a documentation comment, resolved as the compiler
        // resolves it for its documentation file. A symbol the compiler cannot choose among (`cref="M"` with overloads,
        // its warning CS0419) is kept with every candidate; a reference it resolves to nothing (CS1574) has no symbol.
        // Each answer names its declarations, the file and line of each name the symbol is declared by (every part of a
        // partial type), and for a member the declarations of the type that holds it; and each reference names the line
        // of the declaration its comment documents, so that it is matched with the reader's, reference by reference.
        // A `cref` the compiler's grammar does not take (`L::Calc`) is no cref node but an ordinary attribute: it is kept
        // too, as `unparsed`, so that a reader that links one is told apart from one in an inactive section.
        foreach (var attribute in tree.GetRoot().DescendantNodes(descendIntoTrivia: true).OfType<XmlAttributeSyntax>().Where(a => a is XmlCrefAttributeSyntax || a.Name.ToString() == "cref"))
        {
            if (attribute.FirstAncestorOrSelf<DocumentationCommentTriviaSyntax>() == null) continue;
            var element = attribute.Parent switch
            {
                XmlElementStartTagSyntax start => start.Name.ToString(),
                XmlEmptyElementSyntax empty => empty.Name.ToString(),
                _ => "?"
            };
            var documented = attribute.Ancestors().OfType<MemberDeclarationSyntax>().FirstOrDefault();
            SyntaxToken? name = documented switch
            {
                BaseTypeDeclarationSyntax t => t.Identifier,
                DelegateDeclarationSyntax d => d.Identifier,
                MethodDeclarationSyntax m => m.Identifier,
                ConstructorDeclarationSyntax c => c.Identifier,
                DestructorDeclarationSyntax d => d.Identifier,
                PropertyDeclarationSyntax p => p.Identifier,
                EventDeclarationSyntax e => e.Identifier,
                BaseFieldDeclarationSyntax f => f.Declaration.Variables[0].Identifier,
                EnumMemberDeclarationSyntax e => e.Identifier,
                _ => null
            };
            int? on = name is { } token ? token.GetLocation().GetLineSpan().StartLinePosition.Line + 1 : null;
            var line = attribute.GetLocation().GetLineSpan().StartLinePosition.Line + 1;
            if (attribute is not XmlCrefAttributeSyntax crefAttribute)
            {
                var text = attribute is XmlTextAttributeSyntax textAttribute ? string.Concat(textAttribute.TextTokens.Select(t => t.Text)) : attribute.ToString();
                crefs.Add(new { from, line, on, element, written = text, outcome = "unparsed", resolved = Array.Empty<object>() });
                continue;
            }
            var info = model.GetSymbolInfo(crefAttribute.Cref);
            var found = info.Symbol != null ? new[] { info.Symbol } : info.CandidateSymbols.ToArray();
            object[] Declarations(ISymbol s) => s.Locations.Where(l => l.IsInSource && !string.IsNullOrEmpty(l.SourceTree?.FilePath))
                .Select(l => (file: Rel(l.SourceTree!.FilePath), line: l.GetLineSpan().StartLinePosition.Line + 1)).Distinct()
                .OrderBy(d => d.file, StringComparer.Ordinal).ThenBy(d => d.line).Select(d => (object)new { d.file, d.line }).ToArray();
            var resolved = found.Select(s =>
            {
                if (s is INamedTypeSymbol named && !SymbolEqualityComparer.Default.Equals(named, named.OriginalDefinition)) s = named.OriginalDefinition;
                if (s is IMethodSymbol method && !SymbolEqualityComparer.Default.Equals(method, method.OriginalDefinition)) s = method.OriginalDefinition;
                var files = s.DeclaringSyntaxReferences.Select(r => r.SyntaxTree.FilePath).Where(f => !string.IsNullOrEmpty(f)).Select(Rel).Distinct().OrderBy(f => f, StringComparer.Ordinal).ToArray();
                var holder = s is INamedTypeSymbol || s is INamespaceSymbol || s.ContainingType == null ? Array.Empty<object>() : Declarations(s.ContainingType.OriginalDefinition);
                return new { kind = s.Kind.ToString(), symbol = s.ToDisplayString(), files, declarations = Declarations(s), holder };
            }).OrderBy(r => r.symbol, StringComparer.Ordinal).ToArray();
            crefs.Add(new
            {
                from,
                line,
                on,
                element,
                written = crefAttribute.Cref.ToString(),
                outcome = info.Symbol != null ? "resolved" : found.Length > 0 ? info.CandidateReason.ToString() : "unresolved",
                resolved
            });
        }
    }
}

var version = typeof(CSharpCompilation).Assembly.GetName().Version;
if (withSignatures) Console.WriteLine(JsonSerializer.Serialize(new { tool = $"Microsoft.CodeAnalysis.CSharp {version}", projects, files = csFiles.Count, names, bound, edges, declared, crefs, signatures }));
else Console.WriteLine(JsonSerializer.Serialize(new { tool = $"Microsoft.CodeAnalysis.CSharp {version}", projects, files = csFiles.Count, names, bound, edges, declared, crefs }));
