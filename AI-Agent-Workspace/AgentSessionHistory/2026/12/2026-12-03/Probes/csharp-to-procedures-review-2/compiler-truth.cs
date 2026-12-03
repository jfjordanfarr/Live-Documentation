#:package Microsoft.CodeAnalysis.CSharp@4.12.0
#:package System.Data.SqlClient@4.9.0
#:property Nullable=enable
#:property InvariantGlobalization=true
#:property PublishAot=false

// The second review's oracle (2026-12-03): what the C# compiler makes of the fixture
// tests/integration/programs/csharp/procedures-review-2, with the framework and ADO.NET referenced, so that every name
// the reader's rules lean on is bound as a build binds it. `App/` is one compilation; `Binary/Lib` is compiled on its
// own and `Binary/Site` against Lib's built assembly, as Site's project file names it by a hint path. Each compilation
// is made twice, with no symbol and with DEBUG defined, since a section under `#if` is compiled by one and not the other.
// It prints, per file and configuration: each command made and each text given (its constant value as the compiler
// folds it, or the symbol it binds to), each call given `CommandType.StoredProcedure` (the method it binds to, and
// whether that method is virtual and overridden), what `CommandType` and `SqlHelper` bind to, and each signature's
// type with the file that declares it. Usage: dotnet run compiler-truth.cs -- <fixture folder>
using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

var root = Path.GetFullPath(args[0]);
string Rel(string path) => Path.GetRelativePath(root, path).Replace('\\', '/');

var framework = ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!).Split(Path.PathSeparator)
    .Select(path => (MetadataReference)MetadataReference.CreateFromFile(path)).ToList();
framework.Add(MetadataReference.CreateFromFile(typeof(System.Data.SqlClient.SqlCommand).Assembly.Location));

CSharpCompilation Compile(string name, IEnumerable<string> files, string[] symbols, IEnumerable<MetadataReference> extra)
{
    var options = new CSharpParseOptions(LanguageVersion.Latest, preprocessorSymbols: symbols);
    var trees = files.Select(file => CSharpSyntaxTree.ParseText(File.ReadAllText(file), options, file)).ToList();
    return CSharpCompilation.Create(name, trees, framework.Concat(extra), new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary));
}

string Where(ISymbol? symbol)
{
    if (symbol is null) return "(nothing)";
    var location = symbol.Locations.FirstOrDefault(candidate => candidate.IsInSource);
    return location is null ? $"{symbol.ToDisplayString()} [metadata: {symbol.ContainingAssembly?.Name}]" : $"{symbol.ToDisplayString()} [{Rel(location.SourceTree!.FilePath)}]";
}

string Value(SemanticModel model, ExpressionSyntax expression)
{
    var constant = model.GetConstantValue(expression);
    if (constant.HasValue) return $"constant \"{constant.Value}\"";
    var symbol = model.GetSymbolInfo(expression).Symbol;
    return symbol is null ? $"not constant: {expression}" : $"not constant: {expression} is {symbol.Kind} {Where(symbol)}";
}

void Report(CSharpCompilation compilation, string configuration)
{
    var errors = compilation.GetDiagnostics().Where(diagnostic => diagnostic.Severity == DiagnosticSeverity.Error).ToList();
    Console.WriteLine($"== {compilation.AssemblyName} ({configuration}): {errors.Count} errors");
    foreach (var error in errors) Console.WriteLine($"   error {error}");
    foreach (var tree in compilation.SyntaxTrees.OrderBy(tree => tree.FilePath, StringComparer.Ordinal))
    {
        var model = compilation.GetSemanticModel(tree);
        var lines = new List<string>();
        foreach (var node in tree.GetRoot().DescendantNodes())
        {
            var line = node.GetLocation().GetLineSpan().StartLinePosition.Line + 1;
            switch (node)
            {
                case BaseObjectCreationExpressionSyntax creation when model.GetTypeInfo(creation).Type is { } made && (made.Name.EndsWith("Command") || made.Name.EndsWith("DataAdapter")):
                    var first = creation.ArgumentList?.Arguments.FirstOrDefault();
                    lines.Add($"{line}: new {Where(made)}{(first is null ? "" : $" text {Value(model, first.Expression)}")}");
                    break;
                case AssignmentExpressionSyntax assignment when assignment.Left.ToString().EndsWith("CommandText") || assignment.Left.ToString().EndsWith("SelectCommand"):
                    lines.Add($"{line}: {assignment.Left} = {Value(model, assignment.Right)} (on {Where(model.GetSymbolInfo(assignment.Left).Symbol)})");
                    break;
                case InvocationExpressionSyntax call when call.ArgumentList.Arguments.Any(argument => argument.Expression.ToString().EndsWith("CommandType.StoredProcedure")):
                    var method = model.GetSymbolInfo(call).Symbol as IMethodSymbol;
                    var overridden = method is { IsVirtual: true } ? compilation.SyntaxTrees.SelectMany(other => other.GetRoot().DescendantNodes().OfType<MethodDeclarationSyntax>().Select(declaration => compilation.GetSemanticModel(other).GetDeclaredSymbol(declaration))).Where(candidate => candidate?.OverriddenMethod is { } over && SymbolEqualityComparer.Default.Equals(over, method)).Select(candidate => Where(candidate)).ToList() : new List<string>();
                    var receiver = call.Expression is MemberAccessExpressionSyntax access ? $" receiver {access.Expression} is {model.GetSymbolInfo(access.Expression).Symbol?.Kind} {Where(model.GetSymbolInfo(access.Expression).Symbol)}" : "";
                    lines.Add($"{line}: call {Where(method)}{receiver}{(overridden.Count > 0 ? $" overridden by {string.Join(", ", overridden)}" : "")}; arguments {string.Join(", ", call.ArgumentList.Arguments.Select(argument => Value(model, argument.Expression)))}");
                    break;
                case MemberAccessExpressionSyntax storedProcedure when storedProcedure.ToString() == "CommandType.StoredProcedure":
                    lines.Add($"{line}: CommandType is {Where(model.GetSymbolInfo(storedProcedure.Expression).Symbol)}");
                    break;
                case ParameterSyntax parameter when parameter.Type is not null && parameter.Parent?.Parent is MethodDeclarationSyntax:
                    lines.Add($"{line}: parameter {parameter.Identifier} type {Where(model.GetTypeInfo(parameter.Type).Type)}");
                    break;
                case MethodDeclarationSyntax declaration:
                    lines.Add($"{line}: {declaration.Identifier} returns {Where(model.GetTypeInfo(declaration.ReturnType).Type)}");
                    break;
                case BaseTypeSyntax baseType:
                    lines.Add($"{line}: base {baseType.Type} is {Where(model.GetTypeInfo(baseType.Type).Type)}");
                    break;
            }
        }
        if (lines.Count == 0) continue;
        Console.WriteLine($"-- {Rel(tree.FilePath)}");
        foreach (var line in lines) Console.WriteLine($"   {line}");
    }
}

IEnumerable<string> CSharpFiles(string folder) => Directory.EnumerateFiles(Path.Combine(root, folder), "*.cs", SearchOption.AllDirectories).OrderBy(file => file, StringComparer.Ordinal);

foreach (var symbols in new[] { Array.Empty<string>(), new[] { "DEBUG" } })
{
    var configuration = symbols.Length == 0 ? "no symbol" : string.Join(",", symbols);
    Report(Compile("App", CSharpFiles("App"), symbols, []), configuration);
    var lib = Compile("Lib", CSharpFiles("Binary/Lib"), symbols, []);
    using var built = new MemoryStream();
    var emitted = lib.Emit(built);
    Console.WriteLine($"== Lib ({configuration}) built: {emitted.Success}");
    Report(Compile("Site", CSharpFiles("Binary/Site"), symbols, [MetadataReference.CreateFromImage(built.ToArray())]), configuration);
}

// The value an interpolation with an alignment gives, as `InterpolationAlignment.cs` writes it.
const string Kind = "Aligned";
Console.WriteLine($"== $\"Review{{Kind,8}}\" with Kind = \"Aligned\" is \"{$"Review{Kind,8}"}\"");
