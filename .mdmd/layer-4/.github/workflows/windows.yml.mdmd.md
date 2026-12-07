# `.github/workflows/windows.yml`

## Metadata
- Layer: 4
- Archetype: unsupported
- Code Path: `.github/workflows/windows.yml`
- File Bytes: 13497
- Generated At: 2026-12-07T05:04:50.414Z

## Authored
### Purpose
The tool proved on GitHub's hosted Windows machine, beside the same steps on Linux, with no person's hands: the scanning page opened from disk in Edge and Chromium, the engine's own unit and integration tests, the command line over this repository, every sample folder and (on a schedule or on demand) the pinned real repositories, and every folder's stored form held byte for byte across both machines and every browser. Built on 2026-12-04, three or four days before the owner shows the page on a Windows machine at work, where it had never been opened ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1); [the builder's account](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/windows-proof/README.md)).

### Notes
_No reader handles this kind of file yet, so the generated sections are empty for that reason, not because the file exposes or uses nothing. Revisit this note when a reader arrives._

- Why a hosted runner: the owner declined a dry run on their own machine ("More example software that we can scan from out in the wild is generally preferred"), their bar is software "battle-tested against many others", and Docker here runs only Linux. The repository is public, so the minutes cost nothing.
- Four jobs: the page (Windows with Chromium and Edge, Linux with Chromium for its bytes), the command line (Windows and Linux), the engine's tests (Windows), and the comparison of bytes, which runs whatever the others did. It runs on a push to `main`, on demand and daily; it is never required for a merge, and `ci.yml` keeps its default without a browser by the owner's standing choice. The real repositories are not run on a push, by internal tooling's rule for that run.
- Every verdict is an annotation as well as a log line, since GitHub serves a public run's annotations to anyone and its log only to an account; [internal tooling](../../../layer-2/internal-tooling.mdmd.md#proven-on-windows) says how to read a run from its commit.
- The checkout is the clone without the record's pictures. The engine's tests take the whole history, as `ci.yml` does, for the history tests' renames.
- Every step after the install builds the packages first (`npm run build`), so the job does not rest on a fresh checkout running TypeScript sources it cannot resolve without a build.
- Actions are named by their major version, as the other workflows here name them, not pinned to commits.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-2/internal-tooling.mdmd.md`](../../../layer-2/internal-tooling.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
