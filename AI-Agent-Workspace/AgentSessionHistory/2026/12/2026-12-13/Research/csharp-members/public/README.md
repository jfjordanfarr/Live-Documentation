# Did a new property link cost a connection between files?

Both strict runs on the same [twenty public inputs](../../gate-time/readers.md) passed, once before [the method and property change](../README.md#what-changed-in-the-reader) and once after. The existing answer keys cover selected examples. [Comparing every outbound pair](comparison.tsv) still found 19 disappearances and no additions across 114,400 mapped file entries. The scans overlap. The new reader drew 25,040 named method-to-property pairs. That count measures how much changed. It is not a correctness score.

For every removed pair, [the compiler probe](bind.cjs) reports each matching identifier's chosen symbol or candidates in the calling file. The [classification](classification.tsv) looks for the former destination among the source declarations. This uses Roslyn 4.12 with the repository oracle's XML project references and no package or framework restore. It reports what resolves under that model. No software under study was executed.

| Input | Missing file pairs | What the compiler could establish |
| --- | ---: | --- |
| Appleseed | 2 | The inherited property and the type have the same name and type. In the same caller, `this.PortalSettings` is a property and `PortalSettings.CurrentUser` begins with a type. |
| DNN | 4 | `PortalSettings.Current` also starts from the named type, even in a subclass with an inherited property of that name. |
| Bitwarden | 1 | In IPricingClient, the inner alias `OrganizationPlan = Plan` uses the outer import of StaticStore. The neighbouring alias names Premium.Plan. |
| mojoPortal | 12 | Two distinct SmtpSettings classes were candidates. There was no unique binding for the earlier file choice. Leave the ambiguity visible. |

## Two small controls

[The first eight controls](control.cjs) separate the two failures from tempting overcorrections. [Roslyn](control.tsv) chooses the static property in Reader and Outer. The receiver in OtherReader is an instance property of a different Config, even though the simple type names match. The alias in Same cannot use a sibling import in the same scope. At `24ab26856` the scan drew none of the four connections to the static property. The two missing positive cases explain why restoring every old guess or recognising a repeated spelling would be wrong.

The [expanded tests](../../../../../../../../tests/integration/live-docs/csharp-members.test.ts) supply the twenty sample files directly. The first seventeen supply four expected static reads, including a repeated namespace and an enclosing block, plus the two different return types on IPricingClient. All three new tests failed on the first reader while the five existing tests passed.

The last three files isolate a wrong guess in the first repair at `ce03b2f3a`. A child namespace names Config through a second alias. Define the Config alias in the outer scope and the static getter belongs to Custom.Config. Move it beside the second alias and only the ordinary outer import of Features is visible. The first repair attributed both to Features. [The compiler output](control.tsv) distinguishes them. The additional regression failed before the next change.

## Which connections came back?

[The final reader](https://github.com/jfjordanfarr/Live-Documentation/commit/d781a7c68) restored **all seven** connections with a unique compiler binding. The [file comparison](final.tsv) shows the same paths across all 114,400 entries. The only difference in file pairs from the morning scan was the removal of the exact twelve ambiguous links to SmtpSettings. No new file neighbours appeared.

The repairs also named **32 more method and property pairs**. In BlogEngine the two overloads of `GetPostsByCategory` now point to `Blog.CurrentInstance` from separate rows. [All 32](new-reads.tsv) have matching names, declaration files and lines at both ends in [the compiler walk](../README.md#what-the-compiler-can-judge). The last column gives the use lines. A line repeated twice means two uses there. No named pair from the first change disappeared. The total is now 25,072. Only the 32 changes from the first member reader and the [earlier samples](../pairs.tsv) received this check.

| Project | New pairs since `24ab26856` | Corresponding reads |
| --- | ---: | ---: |
| DNN | 19 | 28 |
| Appleseed | 6 | 6 |
| BlogEngine | 7 | 8 |

The [comparison](new-reads.cjs) uses the scan's symbol identifiers to find changed pairs. The compiler match uses names and lines, which alone could not distinguish two declarations of the same name on one line. [The integration suite](../../../../../../../../tests/integration/live-docs/csharp-members.test.ts) includes that case. We also repeated the two payment variants, eShop and Subtext. All four rows in the earlier results matched.

One intermediate scan crossed an edit of the reader. An undefined helper prevented 166 Appleseed files from being mapped and the strict check lost three known procedure links. Discarded that run. Both final Linux checks used the same committed adapter, Git blob `e755183f8`, from 00:24 to 00:48 UTC on December 14. WebsitePanel's complete tree ran separately from the other 19 inputs. Both passed strict checks. Appleseed recovered all 6,625 files and the three links. The same 157 known misses in the procedure checks remain.

## Repeat

Keep three sets of generated scans under separate directories with one folder per corpus. The first comes from the morning reader. The second uses the C# change at `24ab26856`. The final set uses the reader at `d781a7c68`. Each variable points to a directory of runs. Reuse the same unmodified public checkouts for the compiler.

```sh
export TSX_TSCONFIG_PATH=./tsconfig.base.json
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Research/csharp-members/public
root="$HOME/.cache/live-documentation/real-repositories"
previous="$root/dec13-original/runs"
next="$root/dec13-member/runs"
out=$(mktemp -d)
node --max-old-space-size=6000 --import tsx "$p/compare.cjs" "$previous" "$next" "$out" $(tail -n +2 "$p/comparison.tsv" | cut -f1)
diff "$p/comparison.tsv" "$out/comparison.tsv"
node "$p/bind.cjs" "$out" "$root"
python3 "$p/classify.py" "$out" > "$out/classification.tsv"
diff "$p/classification.tsv" "$out/classification.tsv"
node "$p/control.cjs" "$out" > "$out/control.tsv"
diff "$p/control.tsv" "$out/control.tsv"
npm run -s live-documentation:generate -- --workspace "$out/sample" --stored-form "$out/reduced.fpk" --no-cache
```

For the last comparison set `final` to the directory of runs generated with that reader. Keep the same shell and temporary output directory.

```sh
final="$root/runs"
mkdir "$out/final"
names=$(tail -n +2 "$p/comparison.tsv" | cut -f1)
node --max-old-space-size=6000 --import tsx "$p/compare.cjs" "$previous" "$final" "$out/final" $names
diff "$p/final.tsv" "$out/final/comparison.tsv"
diff "$out/mojoportal.changes.tsv" "$out/final/mojoportal.changes.tsv"
node "$p/../measure.cjs" "$out" "dnn-platform=$root/dnn-platform" "appleseed=$root/appleseed" "blogengine=$root/blogengine"
node --max-old-space-size=6000 --import tsx "$p/new-reads.cjs" "$next" "$final" "$out" $names > "$out/new-reads.tsv"
diff "$p/new-reads.tsv" "$out/new-reads.tsv"
```
