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

## Repeat

Keep the two sets of generated scans under separate directories with one folder per corpus. The first comes from the morning reader. The second uses the C# change at `24ab26856`. Previous and next each name a directory of runs. Reuse the same unmodified public checkouts for the compiler.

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
