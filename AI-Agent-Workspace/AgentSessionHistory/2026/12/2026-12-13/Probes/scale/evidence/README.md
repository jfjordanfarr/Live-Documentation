# What is hanging under Sky?

[The owner asked](../../../2026-12-13.1.record.md#turn-20) whether the material underneath was measured. **1,543 of the original 1,544 file and label pairs have a corresponding declaration in the named manifest.** One was the scanner saying it had withheld a path. Removing it leaves 417 labels summed across the three boards. A useful name for the measure is **manifest references**. The two views count distinct labels and distinct pairs of manifest and label, respectively.

[The source check](check.py) reads the Git blobs for 113 DNN, 93 Bitwarden and 69 WebsitePanel project and package files at the pinned commits. It reads XML, JSON and TOML independently of the scanner. It checks both the label and the path, including paths beyond the first file the board shows. Each cell below gives **labels / pairs**.

| Scan | Assembly references | NuGet requests | npm requests | Cargo requests | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| DNN | 39 / 366 | 70 / 106 | 143 / 554 | — | 252 / 1,026 |
| Bitwarden | — | 87 / 102 | 17 / 25 | 6 / 6 | 110 / 133 |
| WebsitePanel trunk | 55 / 384 | — | — | — | 55 / 384 |

There is no overlap between the four families for any one label **in these inputs**. The [categories](categories.tsv) come from the corresponding source fields. The text of a label alone cannot supply them.

- Every WebsitePanel pair comes from a .NET assembly reference. That includes [MySql.Data](https://github.com/ShaneMcC/websitepanel/blob/eccd6a10beb988b6fec884e8e8ef1b078c15a516/WebsitePanel/Trunk/Sources/WebsitePanel.Providers.DNS.PowerDNS/WebsitePanel.Providers.DNS.PowerDNS.csproj#L55). Its version is absent from the board label. Calling all of these framework assemblies would go too far.
- A DNN [NuGet request](https://github.com/dnnsoftware/Dnn.Platform/blob/9bc6b06f4f15d11f6e52446505ec3117a7c84200/Build/Build.csproj#L38) gives only the name. A [separate file](https://github.com/dnnsoftware/Dnn.Platform/blob/9bc6b06f4f15d11f6e52446505ec3117a7c84200/Directory.Packages.props#L64) gives a version. Of the 554 npm pairs, 489 are development requests and seven are peer requests.
- Bitwarden's [Cargo file](https://github.com/bitwarden/server/blob/72b095edc6e012c1d1ff8da1341430603ef7c57c/util/RustSdk/rust/Cargo.toml#L14-L22) includes a build dependency and a Git revision. The board label for the latter is just `bitwarden-crypto`.
- Two [identical System.Numerics rows](https://github.com/dnnsoftware/Dnn.Platform/blob/9bc6b06f4f15d11f6e52446505ec3117a7c84200/DNN%20Platform/Dnn.AuthServices.Jwt/Dnn.AuthServices.Jwt.csproj#L48-L49) make one pair. Different spellings (`System.XML`, `System.Xml`) and different version requests (`react@^16.14.0`, `react@^16.4.2`) make separate labels.

[Source rows](fields.tsv) count literal declarations in all these files, including tests. Matching rows have a pair on the board. Repeated rows in one file count once in the final column. Project links and evidence set aside as tests need not appear among the external references. None of Bitwarden's sixteen [FrameworkReference](https://github.com/bitwarden/server/blob/72b095edc6e012c1d1ff8da1341430603ef7c57c/src/HttpExtensions/HttpExtensions.csproj#L4) rows appear here. This verifies the listed references. Completeness, installation, execution and transitive dependencies remain unmeasured.

## The extra row

DNN’s Facebook authentication project has fourteen assembly references, one project reference and an additional counted omission in the scan. The [original projection](marker.json) dropped the `left out` qualifier on the edge. The board treated its label as a name. That label reached both the CLI and the World Map model. Across scans it could even link to a project with that literal name.

[After the repair](marker-after.json) the edge identifies the omission and the file still counts it. No path is recovered. All 20 boards were compared [before](before.tsv) and [after](after.tsv) on the same scans. The final column is a SHA-256 of the complete board join. Only DNN changed, from 253 labels to 252. All eleven marked rows in those scans lacked targets. Just one belonged to a manifest.

## Repeat

From the repository root use the [original scans](../counts.tsv), their local source caches, Python 3.11 or newer and the installed tools for this repository. No public-project code runs.

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/scale
e="$p/evidence"
cache="$HOME/.cache/live-documentation/real-repositories"
root="$cache/dec13-original/runs"
out="$(mktemp -d)"
node --import tsx "$p/census.cjs" "$out" "$root"/{dnn-platform,bitwarden-whole,websitepanel-trunk}/scan.fpk
node --import tsx "$p/manifests.cjs" "$root" "$out"
python3 "$e/check.py" "$cache" "$out" > "$out/categories.tsv"
node --import tsx "$e/marker.cjs" "$root/dnn-platform/scan.fpk" > "$out/marker.json"
node --import tsx "$e/sweep.cjs" "$root"/*/scan.fpk > "$out/sweep.tsv"
cmp "$e/after.tsv" "$out/sweep.tsv"
cmp "$e/marker-after.json" "$out/marker.json"
cmp "$e/fields.tsv" "$out/fields.tsv"
awk -F '\t' '$3 != "withheld"' "$e/categories.tsv" | cmp - "$out/categories.tsv"
```

To reproduce the earlier result, run the same scripts from a checkout of `7b2cfac88` with `e` pointing to this evidence directory. Add `--before` to the checker and marker commands. Compare against `before.tsv`, `marker.json` and the complete `categories.tsv`, which keeps the single withheld row for the original [Sky study](../README.md#what-casts-a-shadow).
