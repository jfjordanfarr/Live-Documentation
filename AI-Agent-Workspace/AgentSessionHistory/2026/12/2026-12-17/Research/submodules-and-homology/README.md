# Submodules, nested repositories, and homology (2026-12-17)

- **Record:** [2026-12-17.1.record.md](../../2026-12-17.1.record.md) ([T7](../../2026-12-17.1.record.md#turn-7-2026-12-17t143052z), [T8](../../2026-12-17.1.record.md#turn-8-2026-12-17t144032z), [T9](../../2026-12-17.1.record.md#turn-9-2026-12-17t145914z), [T10](../../2026-12-17.1.record.md#turn-10-2026-12-17t151824z), [T11](../../2026-12-17.1.record.md#turn-11-2026-12-17t153250z)). Aligned on **Option 1** (T11); implemented and visually signed off ([signoff.md](signoff.md)).

## 1. Premise check & provenance (Turns 7–8)

- **`gitUtils.ts` wording corrected:** `packages/engine/src/live-docs/gitUtils.ts:25–28` (*"a submodule's path is never named"*) means omission from `filesAgainstLastCommit()`'s `changed` set vs. `git status` — not a secrecy ban on tracked, non-left-out submodules. The rule came from Dec 16's lockdown (`0afa2aeab`, `gitRunner.ts:10–18`) blocking `git status` recursion RCE via `filter.*.clean`.
- **Divergence & fail-open:** `discovery.ts` still called `runGit` in nested repos while `gitUtils.ts:137` silently skipped `160000` gitlinks and `history` replayed outer trees only (`history/git.ts:992–1016`) — crashing `checkHead()` on clean submodules and reporting dirty ones clean in `--changed`. `packages/engine/src/tooling/gitIgnored.ts:129` calls `fs.statSync` (follows `.git` symlinks), and `packages/engine/src/live-docs/discoveryCore.ts:524–536` fails open to root-only `.gitignore` when git leaves a nested repo unjudged (`safe.directory`). Browser scanning already walks submodules via plain-text `.gitignore`.
- **`discovery.test.ts:460` (`0` owner requests):** 3 agent commits on `2026-11-20` (`0f43620ba` → `e4f75e58c` → `145571401`) patching `.claude/worktrees/` slowdowns and `git check-ignore` on submodules; the 3rd started calling `git` inside nested `.git` dirs.
- **Pre-1.0 backwards compatibility (`0%` / `-50%`):**
  - [2026-12-15 T50](../../../2026-12-15/2026-12-15.1.record.md#L2868): *"The product is not released. Backwards compat is 0% our concern. Indeed, it is -50% our concern, as backwards compat concerns add technical debt to our current software."*
  - [2026-12-08 T9](../../../2026-12-08/2026-12-08.1.record.md#L525): *"Backwards compat is not an issue. ... You know how many stars are on this project on github? Zero. ... Write the correct thing and remove the incorrect."*
  - Reaffirmed `2026-12-14` T20 (`L1032`) & `2026-12-06` T11 (`L443`); only caveat: compatibility with the product's *future* self (`2026-03-23`, `L3523`).
- **Turn 8 peer split:** All rejected `git -C <nested>`. Astra: one folder-first `scan.fpk` (splitting scope, Git history, authored system). Systems Builder: strict 1-repo-1-scan via `lstat`. Explorer Builder: lift `estateGraph.ts:487–489` to wire across nested `EstateScan`s (risks a 2nd import resolver).

## 2. Empirical prevalence (Turn 9)

Checked cached working trees (`~/.cache/live-documentation/real-repositories/`) and `git ls-tree -r HEAD` (mode `160000` survives `fetch.ts:195`'s non-recursive `--depth 1`) across all **20** entries (**17** unique URLs) in [corpora.json](../../../../../../../scripts/real-repositories/corpora.json):

| Check | Count | Notes |
| --- | :---: | --- |
| Active `160000` gitlinks in `HEAD` | **`0 / 20`** | Also `0` in this repo. |
| Nested `.git` on disk | **`0 / 20`** | No stray nested clones. |
| `.gitmodules` in tree/disk | **`1 / 20`** | `utplsql/.gitmodules` (`01a89eae1b`) — **0 B** (empty blob `e69de29bb2`). |
| Unquoted `[OWN]` turns (`submodule\|gitmodule\|subtree\|nested repo\|nested git\|nested project`) | **`3 / 4,098`** | 189 files (+4 `[QUOTED]`-only): [2026-09-30.2 T20](../../../../09/2026-09-30/2026-09-30.2.record.md#turn-20), [2026-10-03.2 T2](../../../../10/2026-10-03/2026-10-03.2.record.md#turn-2), T9 (`0` between). |

*Caveat:* Mostly `.NET`/PowerShell/SQL/PL-SQL enterprise repos (`websitepanel` ×3, `bitwarden/server` ×2 via `path`), not C/C++/embedded/game/Hugo. **Multi-solution monorepos and copied release branches** (TFS `Dev/`, WebsitePanel) dominate here.

**Five shapes:** (1) vendored 3rd-party dep (`third_party/openssl`, Hugo themes), (2) shared internal lib/contracts (`libs/shared-auth`, per-consumer pin), (3) umbrella/meta-repo (`superproject/` pinning `frontend/`, `api/`, `worker/`), (4) separate-access/cadence folder (`docs/`, private plugin), (5) incidental nested repos (`C:\work\`, `.claude/worktrees/`).

**VCS ≠ architecture:** Per [2026-10-09 T4/T6](../../../../10/2026-10-09/2026-10-09.1.record.md#turn-4), `2026-12-11` T18, and `2026-12-16` T18–19 (owner's hand-authored work map), a World Map piece is a deployable/authored system or solution — not a `.git` repo. One repo can hold UI + DB; repos/branches were links attached *to* a node; [world-map.md:89](../../../../../../../docs/architecture/world-map.md#L89) lets `From:` carve subprojects onto the board.

## 3. Three independent peer visual metaphors (Turn 9)

All three peers judged existing spatial primitives adequate; two revised their Turn 8 designs when asked to hand-draw submodules without lying:

| Peer | Metaphor | World Map (`L0–L3`) | 3D / 2D Local Map | Outcome |
| --- | --- | --- | --- | --- |
| **Designer Astra** | **Double-rule + `─○─` glyph** | `0` new shapes, no fake road. `L1`: `─○─` beside name; `L2`: hover lists revisions; `L3`: popover. Compare pins `name · sha` tags. | 3D: skin + `~2 px` second contour + `─○─` (hollow if empty); no Flow membrane, hover illuminates spheres. 2D: double-rule border & `─○─`; direct wires. | **Baseline** — scales to 50–200 pieces; keeps roof (pins) & walls (doors) clean. |
| **Explorer Builder** | **Docked cartridge** | Recessed lower-step `tile` clipped onto footprint with double-hairline seam (hollow dashed if empty). | 3D: closed-by-default double-rim shell; Flow peeks imported files only. 2D: double-line seam + SHA header. | **Declined** — clutters dense silhouettes; blurs into `library` `tile`. |
| **Systems Builder** | **Sealed glass crate / portal** | Single shared `shared-contracts` piece with `dependency` wires carrying `@sha` badges. | 3D: glass crate/hatch (wall via `Door Pull` in Flow); click enters own room. 2D: portal stub card catching wires. | **Declined** — auto-sharing reads as a shared running service (Dec 16 overloading). |

- **History:** Never replay submodule commits on the parent timeline or blend today's checkout onto older commits; mark separate history and tick only on parent `160000` SHA flips.
- **Honesty:** Without `git -C <nested>`, only outer `160000` SHA and present/empty are known — not nested `HEAD` or dirty counts; hover copy must say so.

## 4. Material over Git: dependency vs. other system (Turn 10)

Designer Astra's unifying ruling (`L2194`):

> *"Give a submodule exactly the visual semantics it would receive if somebody had copied its contents into that directory yesterday. Then add its independent revision information. Git tells us how the material arrived and how it changes. The material tells us what it does."*

Classify relationships individually (preserve both if a repo is library + service). Keep normal role/kind colours (never paint deps grey — security audits may focus on them); rely on closed-until-opened shells.

- **Dependency** (compile/link refs: `ProjectReference`, `Cargo.toml` `path`, CMake `add_subdirectory`, workspace `package.json`; test-scoped if test-only): `Built on` / underside strand + navigable flat `tile`; ordinary 3D/2D folder/cards + `~2 px` contour / double-rule.
- **Other system** (converging exe + deploy config `Dockerfile`/Helm/Bicep/`Sdk.Web` + runtime interface HTTP/gRPC/WCF/queue/SQL): peer buildings joined by doors/roads (shared parent creates no road); 3D/2D calls end at wall aperture / exit portal.
- **Neither / unestablished** (gitlink or folder name like `vendor/` alone untrusted; or empty): quiet `─○─` glyph inside parent; hollow outline if uninitialized (never `0` files).

## 5. Homology & cryptographic tradeoff (Turns 9–11)

`Scan.name` hashes `HEAD`..`WIRES` (`DuplicateFolderScanError` refuses exact duplicates only); `deriveEstateGraph` keeps sibling copies separate in `unjoined`. Dec 16 ([grand-unification](../../../2026-12-16/Research/grand-unification/README.md#L12)): `75,352 / 75,448` (~99%) WebsitePanel resembling pairs were separate branch/release copies.

Two attacks break *unkeyed* deterministic token hashing: (1) **Offline `H(guess)` oracle** — public + deterministic hashes let any holder test candidate strings, secrets, or CVE snippets offline (fails IND-CPA; single tokens brute-force in `<1 s` on one GPU; shingles still confirm guesses). (2) **Frequency & syntax** — per-token `HMAC(k, token)` is a monoalphabetic substitution cipher over rigid grammar + known-plaintext files (`Startup.cs`). Using the **WASM AST** (T11) to strip punctuation/literals and α-rename private vars kills the keyword-frequency attack, **but** unkeyed `H(guess)` still confirms known identifiers and AST subtrees (OSS/CVE shapes).

| Scheme | Offline (no secret)? | Stops read? | Stops `H(guess)`? | Caveat |
| --- | :---: | :---: | :---: | --- |
| Unkeyed `SHA-256(token)` | Yes | No | No | GPU brute-force + syntax inversion. |
| Unkeyed `SHA-256(5–7 shingle)` / MinHash | Yes | Mostly | No | Confirms suspected lines/secrets. |
| Unkeyed `SHA-256(AST shape)` (α-renamed) | Yes | Hides names | Partial | Confirms known AST subtrees/CVEs. |
| Keyed `HMAC-SHA-256(k_org, 5–7 shingle)` | With `k_org` | Yes | Yes (w/o `k_org`) | Key mgmt; breaks across orgs; known-plaintext. |
| Interactive PSI / OPRF / MPC | No | Yes | Yes | Violates local-first, zero-network model. |
| **Existing public facts** (`symbol.kind + name`, `(relPath, fileBytes)`) | Yes | No extra | No extra | Coarse; [align.mts](../../../2026-12-15/Research/relations/align.mts) `16/16` across renames. |
| **Ephemeral local compare** (both on disk) | N/A | In memory | Yes | AST-subtree/GumTree; saves accepted links only. |

**Owner ruling (T11, L2237):** *"Secret management is not preferable for this software to worry about."* No `k_org`: shared `scan.fpk` compares only already-disclosed facts (`symbol.kind + name`, `(relPath, fileBytes)`); deep AST/body compare runs ephemerally when both folders are on disk, saving only accepted links, never raw token/AST hashes.

## 6. Clarifying questions (Turn 11)

Historical precedent supports asking clarifying questions to cement ambiguous World Map links (`L2241`; [relations/README.md:54](../../../2026-12-15/Research/relations/README.md#L54): *"Which system supplies this client's payment service here?"*, vaults, disabled pipelines, Dec 4 Knowledge Center). **Rule:** zero blocking modal onboarding wizards; draw proven structure first, and surface contextual, non-blocking clarifying questions (cross-system links, mixed/uninitialized submodules) in the Knowledge Center / authoring panel writing reversible `board.md` lines.

## 7. Aligned decision — Option 1 (pending implementation)

1. Drop `git -C <nested>`; detect nested `.git` via `lstat` (no symlink/`gitdir:` follow).
2. Fix `gitIgnored.ts:129` `statSync` + `discoveryCore.ts:524–536` `safe.directory` fail-open; unify plain-text `.gitignore` (`leftOutModel.ts`/`discoveryCore.ts`); outer-ignored nested repos stay in counted-never-named `leftOut`.
3. Record `nestedRepository` (`path`, `submodule | nested`, `initialized | empty`, outer `pinnedSha`) in `scan.fpk` so `checkHead()` skips honestly instead of crashing.
4. Check `160000` index-vs-`HEAD` in `--changed`; flag nested repos uninspected.
5. Render Astra's double-rule + `─○─` glyph + hollow uninitialized outline (`0` new World Map shapes); material evidence decides dependency vs. other system.
6. *Deferred:* Compare copies, optional kept-tree digest / `ScanHead`, repo-less `C:\work\` auto-board, local pinned-tree replay.
