// Run with node --test. Verifies historian-tools.mts across all four archive formats,
// quoted-objection classification, --own-only, --next, recursive directory walking, backlinks, and budget.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const tool = fileURLToPath(new URL('./historian-tools.mts', import.meta.url));

function runTool(cwd, args) {
  return spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), tool, ...args], {
    cwd,
    encoding: 'utf8'
  });
}

function writeText(root, relPath, lines, eol = '\n') {
  const full = join(root, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, lines.join(eol) + eol, 'utf8');
  return full;
}

test('owner parses all four historical archive formats and surfaces --next replies and follow-ups', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'historian-formats-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));

  await t.test('Format 1: legacy Copilot Copy-All (CRLF, unclosed paste fence, skips tool stubs in --next)', () => {
    writeText(cwd, '2025-10-16.md', [
      'jfjordanfarr: Can we map links across files?',
      '```powershell',
      'unclosed terminal snippet',
      'GitHub Copilot: Read [](file:///d:/repo/package.json)',
      'GitHub Copilot: Using "Apply Patch"',
      'GitHub Copilot: Yes, we can parse explicit Markdown links directly.',
      'User: Great, keep it local-first.',
      'Assistant: Understood, zero external network.'
    ], '\r\n');

    const res = runTool(cwd, ['owner', '2025-10-16.md', '--index', '--next']);
    assert.equal(res.stderr, '');
    assert.equal(res.status, 0);
    assert.match(res.stdout, /\(2 shown \/ 2 total\)/);
    assert.match(res.stdout, /Turn 1 \| 2025-10-16\.md#L1 \(L1-L3\)/);
    assert.match(res.stdout, /↳ Reply \(L6-L6\): Yes, we can parse explicit Markdown links directly\./);
    assert.match(res.stdout, /↳ Next owner \(Turn 2, L7-L7\): Great, keep it local-first\./);
    assert.match(res.stdout, /↳ Reply \(L8-L8\): Understood, zero external network\./);
  });

  await t.test('Format 2: September 2026 Claude Code transcripts (## Owner · ...)', () => {
    writeText(cwd, '2026-09-27.1.md', [
      '# Session',
      '',
      '## Owner · 2026-09-27 10:00 UTC',
      '',
      'Show the membrane boundaries cleanly.',
      '',
      '## Assistant · 2026-09-27 10:01 UTC',
      '',
      'Drawing nested boundaries with faint stroke.',
      '',
      '## Owner · 2026-09-27 10:05 UTC',
      '',
      'Good, keep single-file folders flat.'
    ]);

    const res = runTool(cwd, ['owner', '2026-09-27.1.md', '--turn', '1', '--next']);
    assert.equal(res.stderr, '');
    assert.equal(res.status, 0);
    assert.match(res.stdout, /\(1 shown \/ 2 total\)/);
    assert.match(res.stdout, /Show the membrane boundaries cleanly\./);
    assert.match(res.stdout, /\[Next · Reply\] 2026-09-27\.1\.md \(L9-L9\)/);
    assert.match(res.stdout, /Drawing nested boundaries with faint stroke\./);
    assert.match(res.stdout, /\[Next · Owner Owner · 2026-09-27 10:05 UTC\]/);
    assert.match(res.stdout, /Good, keep single-file folders flat\./);
  });

  await t.test('Format 3: agent-maintained records (direct fence, Received fallback, preamble+wrapper fence, whole-turn blockquote)', () => {
    writeText(cwd, '2026-12-10.1.record.md', [
      '# Session record',
      '',
      '## Turn 1',
      '',
      'Received 2026-12-10T00:00Z',
      '',
      '````text',
      'Received fallback turn works.',
      '````',
      '',
      '### Work notes',
      '- Internal root note skipped by --next.',
      '',
      '**Root reply to Turn 1**',
      '',
      '````markdown',
      'Delivered reply to Turn 1.',
      '````',
      '',
      '## Turn 2',
      '',
      '### User',
      '',
      'The owner attached screenshots and quoted the prior reply.',
      '',
      '````text',
      '>Quoted proposal about guitar strings.',
      '',
      'Keep bundles bunched until separation is needed.',
      '````',
      '',
      '## Turn 3 (2026-12-10T14:00Z)',
      '',
      '### Owner (verbatim)',
      '',
      '> @[Quote: Option A vs Option B]',
      '>',
      '> >Nested quoted rule from earlier.',
      '>',
      '> I think Option A is superior in our own words.'
    ]);

    const full = runTool(cwd, ['owner', '2026-12-10.1.record.md', '--turn', '1', '--next']);
    assert.equal(full.stderr, '');
    assert.equal(full.status, 0);
    assert.match(full.stdout, /Received fallback turn works\./);
    assert.match(full.stdout, /Delivered reply to Turn 1\./);
    assert.doesNotMatch(full.stdout, /Internal root note skipped/);
    assert.match(full.stdout, /Keep bundles bunched until separation is needed\./);

    // Preamble text must NOT leak into Turn 2's owner text; Turn 2's own words must classify as [OWN]
    const preambleCheck = runTool(cwd, ['owner', '2026-12-10.1.record.md', '--grep', 'owner attached screenshots']);
    assert.equal(preambleCheck.status, 0);
    assert.match(preambleCheck.stdout, /\(0 shown \/ 3 total;/);

    const ownBundle = runTool(cwd, ['owner', '2026-12-10.1.record.md', '--grep', 'bundles bunched', '--index']);
    assert.equal(ownBundle.status, 0);
    assert.match(ownBundle.stdout, /Turn 2 \[OWN\]/);

    const quotedGuitar = runTool(cwd, ['owner', '2026-12-10.1.record.md', '--grep', 'guitar strings', '--index']);
    assert.equal(quotedGuitar.status, 0);
    assert.match(quotedGuitar.stdout, /Turn 2 \[QUOTED:blockquote\]/);

    // Whole-turn `> ` container in Turn 3 unwraps cleanly while preserving inner `> >` and `@[Quote: ...]`
    const ownOptionA = runTool(cwd, ['owner', '2026-12-10.1.record.md', '--grep', 'Option A is superior', '--index']);
    assert.equal(ownOptionA.status, 0);
    assert.match(ownOptionA.stdout, /Turn 3 \[OWN\]/);

    const quotedOptionB = runTool(cwd, ['owner', '2026-12-10.1.record.md', '--grep', 'Option B', '--index']);
    assert.equal(quotedOptionB.status, 0);
    assert.match(quotedOptionB.stdout, /Turn 3 \[QUOTED:antigravity-quote\]/);

    const nestedQuoted = runTool(cwd, ['owner', '2026-12-10.1.record.md', '--grep', 'Nested quoted rule', '--index']);
    assert.equal(nestedQuoted.status, 0);
    assert.match(nestedQuoted.stdout, /Turn 3 \[QUOTED:blockquote\]/);
  });

  await t.test('Format 4: November 2025 Antigravity transcripts (### User Input, inner fences, empty skips, ### Planner Response)', () => {
    writeText(cwd, 'Refining Graph.md', [
      '# Chat Conversation',
      '',
      'Note: _Transcript export._',
      '',
      '### User Input',
      '',
      'That force graph is unbelievable. Here is a pasted log:',
      '```text',
      '*Edited relevant file*',
      'inside fence should stay inside turn',
      '```',
      '',
      '*Viewed [graph.ts](file:///d:/repo/graph.ts) *',
      '',
      '*Edited relevant file*',
      '',
      '### User Input',
      '',
      '*Edited relevant file*',
      '',
      '### User Input',
      '',
      'Looks great! I will commit now.',
      '',
      '*Edited relevant file*',
      '',
      '### Planner Response',
      '',
      'Happy committing! The map is ready.'
    ]);

    const res = runTool(cwd, ['owner', 'Refining Graph.md', '--index', '--next']);
    assert.equal(res.stderr, '');
    assert.equal(res.status, 0);
    assert.match(res.stdout, /\(2 shown \/ 2 total\)/);
    assert.match(res.stdout, /Turn 1 \| Refining Graph\.md#user-input \(L7-L11\)/);
    assert.match(res.stdout, /↳ Next owner \(Turn 2, L23-L23\): Looks great! I will commit now\./);
    assert.match(res.stdout, /Turn 2 \| Refining Graph\.md#user-input-2 \(L23-L23\)/);
    assert.match(res.stdout, /↳ Reply \(L29-L29\): Happy committing! The map is ready\./);

    const fenceCheck = runTool(cwd, ['owner', 'Refining Graph.md', '--grep', 'inside fence should stay', '--index']);
    assert.equal(fenceCheck.status, 0);
    assert.match(fenceCheck.stdout, /Turn 1 \[QUOTED:fenced-paste\]/);
  });
});

test('grep classification separates [OWN] from all four [QUOTED] kinds, honors --own-only, and validates CLI flags', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'historian-quotes-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));

  writeText(cwd, '2026-12-15.1.record.md', [
    '# December 15, 2026 · session 1',
    '',
    '## Turn 48 (2026-12-15T21:10:52Z)',
    '',
    '**Owner**',
    '',
    '`````text',
    '# Response annotations:',
    'Each item contains text selected from an earlier Codex response.',
    '<response-annotations>',
    '[{"id":"a1","text":"every interface can be opened to explain itself.","comment":"check boundary comment"}]',
    '</response-annotations>',
    '',
    '## My request:',
    '\\>(Annotation1)',
    '',
    'I think you missed security boundaries and Open in Code.',
    '`````',
    '',
    '**Codex root, 2026-12-15T21:10:58Z**',
    '',
    '````markdown',
    'I left both limits out of my recommendation.',
    '````',
    '',
    '## Turn 49 (2026-12-15T21:13:22Z)',
    '',
    '**Owner**',
    '',
    '`````text',
    'I watched the video and played with both experiments, and was generally underwhelmed.',
    '`````',
    '',
    '## Turn 50 (2026-12-15T21:20:00Z)',
    '',
    '**Owner**',
    '',
    '`````text',
    '@[Quote: Multiline proposal mentioning',
    'hover bundle and [link](file.md) details]',
    '',
    'Let us drop hover bundle here.',
    '',
    '````markdown',
    'Pasted assistant summary with secret-fenced-phrase.',
    '````',
    '',
    '>Quoted markdown line with matrix-phrase.',
    '`````'
  ]);

  await t.test('Dec 15 Turn 48 quoted objection tagged [QUOTED:codex-annotation] and paired with Turn 49 via --next', () => {
    const res = runTool(cwd, [
      'owner', '--grep', 'every interface can be opened', '--next', '2026-12-15.1.record.md'
    ]);
    assert.equal(res.stderr, '');
    assert.equal(res.status, 0);
    assert.match(res.stdout, /matches: 0 \[OWN\], 0 \[OWN\+QUOTED\], 1 \[QUOTED\]/);
    assert.match(res.stdout, /## Turn 48 \(2026-12-15T21:10:52Z\) \[QUOTED:codex-annotation\]/);
    assert.match(res.stdout, /\[Next · Reply\].*\n {2}I left both limits out of my recommendation\./);
    assert.match(res.stdout, /\[Next · Owner Turn 49[^\n]*\] [^\n]*\n {2}I watched the video and played with both experiments/);

    const ownOnly = runTool(cwd, [
      'owner', '2026-12-15.1.record.md', '--grep', 'every interface can be opened', '--own-only'
    ]);
    assert.equal(ownOnly.status, 0);
    assert.match(ownOnly.stdout, /\(0 shown \/ 3 total; 1 \[QUOTED\]-only skipped by --own-only\)/);
  });

  await t.test('escaped annotation marker and JSON comment field remain [OWN]', () => {
    const escaped = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--grep', 'Annotation1', '--index']);
    assert.equal(escaped.status, 0);
    assert.match(escaped.stdout, /Turn 48 \[OWN\]/);

    const comment = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--grep', 'check boundary comment', '--own-only', '--index']);
    assert.equal(comment.status, 0);
    assert.match(comment.stdout, /Turn 48 \[OWN\+QUOTED:codex-annotation\]/);
  });

  await t.test('multiline antigravity-quote, fenced-paste, blockquote, and [OWN+QUOTED] behave accurately', () => {
    const both = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--grep', 'hover bundle', '--own-only', '--index']);
    assert.equal(both.status, 0);
    assert.match(both.stdout, /Turn 50 \[OWN\+QUOTED:antigravity-quote\]/);

    const agOnly = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--grep', 'Multiline proposal', '--index']);
    assert.equal(agOnly.status, 0);
    assert.match(agOnly.stdout, /Turn 50 \[QUOTED:antigravity-quote\]/);

    const fenced = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--grep', 'secret-fenced-phrase', '--index']);
    assert.equal(fenced.status, 0);
    assert.match(fenced.stdout, /Turn 50 \[QUOTED:fenced-paste\]/);

    const bq = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--grep', 'matrix-phrase', '--index']);
    assert.equal(bq.status, 0);
    assert.match(bq.stdout, /Turn 50 \[QUOTED:blockquote\]/);
  });

  await t.test('CLI flag validation refuses mistyped options, missing --grep with --own-only, and invalid regex', () => {
    const badFlag = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--ownonly']);
    assert.equal(badFlag.status, 2);
    assert.match(badFlag.stderr, /Unknown option/);

    const ownNoGrep = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--own-only']);
    assert.equal(ownNoGrep.status, 2);
    assert.match(ownNoGrep.stderr, /--own-only requires --grep/);

    const badRegex = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--grep', '[unclosed']);
    assert.equal(badRegex.status, 2);
    assert.match(badRegex.stderr, /Invalid --grep regex/);
  });
});

test('owner <dir> walks recursively across formats, skips derived/duplicate files, and refuses silent 0/0', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'historian-dir-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));

  const hist = 'AI-Agent-Workspace/AgentSessionHistory';
  writeText(cwd, `${hist}/README.md`, ['# Archive README (should be skipped)']);
  writeText(cwd, `${hist}/old-paths.md`, ['# Old paths (should be skipped)']);
  writeText(cwd, `${hist}/2025/11/2025-11-19/Antigravity/run1/Graph.md`, [
    '# Chat Conversation',
    '### User Input',
    'Format four turn with target-latch.'
  ]);
  writeText(cwd, `${hist}/2026/10/2026-10-02/2026-10-02.1.record.md`, [
    '## Turn 1',
    '**Owner**',
    '````text',
    'Canonical record turn with target-latch.',
    '````'
  ]);
  writeText(cwd, `${hist}/2026/10/2026-10-02/2026-10-02.1.snapshot-1.md`, [
    '## Turn 1',
    '**Owner**',
    '````text',
    'Snapshot duplicate with target-latch.',
    '````'
  ]);
  writeText(cwd, `${hist}/2026/10/2026-10-02/2026-10-02.export.md`, [
    '## Turn 1',
    '**Owner**',
    '````text',
    'Export duplicate with target-latch.',
    '````'
  ]);
  writeText(cwd, `${hist}/2026/10/2026-10-02/commits-1.md`, ['# Commits log']);
  writeText(cwd, `${hist}/2026/10/2026-10-02/2026-10-02.1.images/README.md`, ['# Images README']);
  writeText(cwd, `${hist}/2026/10/Summarized/2026-10-02.1.SUMMARIZED.md`, ['# Summary with target-latch']);
  writeText(cwd, `${hist}/2026/10/2026-10-02/Probes/probe/README.md`, ['# Probe with target-latch']);
  writeText(cwd, `${hist}/2026/10/2026-10-02/Research/study/README.md`, ['# Research with target-latch']);
  writeText(cwd, `${hist}/2026/10/2026-10-02/Screenshots/README.md`, ['# Screenshots with target-latch']);

  const res = runTool(cwd, ['owner', hist, '--grep', 'target-latch', '--index']);
  assert.equal(res.stderr, '');
  assert.equal(res.status, 0);
  assert.match(res.stdout, /\(2 shown \/ 2 total across 2 files; matches: 2 \[OWN\], 0 \[OWN\+QUOTED\], 0 \[QUOTED\]\)/);
  assert.match(res.stdout, /Graph\.md#user-input/);
  assert.match(res.stdout, /2026-10-02\.1\.record\.md#turn-1/);
  assert.doesNotMatch(res.stdout, /snapshot-1/);
  assert.doesNotMatch(res.stdout, /\.export\.md/);
  assert.doesNotMatch(res.stdout, /SUMMARIZED/);

  // Explicit single-file path on a snapshot still works when asked directly
  const directSnap = runTool(cwd, ['owner', `${hist}/2026/10/2026-10-02/2026-10-02.1.snapshot-1.md`, '--index']);
  assert.equal(directSnap.status, 0);
  assert.match(directSnap.stdout, /\(1 shown \/ 1 total\)/);

  // Unrecognized non-empty primary file causes non-silent exit 1
  writeText(cwd, `${hist}/2026/10/2026-10-03/2026-10-03.1.record.md`, [
    '# Mystery transcript',
    'Someone spoke without any recognized speaker header.'
  ]);
  const bad = runTool(cwd, ['owner', hist, '--index']);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Parsed 0 owner turns from non-empty record .*2026-10-03\.1\.record\.md/);
});

test('backlinks and budget subcommands work cleanly on a minimal workspace', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'historian-meta-'));
  try {
    writeText(cwd, 'AGENTS.md', ['# Guide', 'See [vision](docs/vision.md#core).']);
    writeText(cwd, 'docs/vision.md', ['# Vision', '## Core', 'Simple map.']);
    writeText(cwd, 'AI-Agent-Workspace/Memory/owner.md', ['# Owner', 'Points at [vision](../../docs/vision.md#core).']);
    writeText(cwd, 'AI-Agent-Workspace/Memory/oversized.md', Array.from({ length: 755 }, (_, i) => `line ${i + 1}`));
    writeText(cwd, 'AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-16/2026-12-16.1.record.md', [
      '## Turn 1',
      '**Owner**',
      '````text',
      'Plain owner turn.',
      '````',
      '### Work notes',
      '- Checked [vision](../../../../../docs/vision.md#core).'
    ]);

    const blDefault = runTool(cwd, ['backlinks', 'docs/vision.md#core']);
    assert.equal(blDefault.stderr, '');
    assert.equal(blDefault.status, 0);
    assert.match(blDefault.stdout, /2 explicit link\(s\) found/);
    assert.match(blDefault.stdout, /AGENTS\.md:L2/);
    assert.match(blDefault.stdout, /AI-Agent-Workspace\/Memory\/owner\.md:L2/);

    const blAll = runTool(cwd, ['backlinks', 'docs/vision.md#core', '--include-records']);
    assert.equal(blAll.status, 0);
    assert.match(blAll.stdout, /3 explicit link\(s\) found/);

    const bud = runTool(cwd, ['budget']);
    assert.equal(bud.stderr, '');
    assert.equal(bud.status, 0);
    assert.match(bud.stdout, /\[OK {2}\].*AGENTS\.md/);
    assert.match(bud.stdout, /\[OVER\].*755\/750 L.*AI-Agent-Workspace\/Memory\/oversized\.md/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
