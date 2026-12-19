// Run with node --test. Verifies historian-tools.mts across all four archive formats,
// quoted-objection classification, --own-only, --next, recursive directory walking, backlinks, and budget.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
    assert.match(ownOnly.stdout, /# Note: --own-only with --grep filters matches on quote-stripped text; full-turn output stays unstripped/);
    assert.doesNotMatch(res.stdout, /# Note: --own-only with --grep/);
  });

  await t.test('escaped annotation marker is [QUOTED:blockquote] while JSON comment field remains [OWN]', () => {
    const escaped = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--grep', 'Annotation1', '--index']);
    assert.equal(escaped.status, 0);
    assert.match(escaped.stdout, /Turn 48 \[QUOTED:blockquote\]/);

    const escapedOwnOnly = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--grep', 'Annotation1', '--own-only']);
    assert.equal(escapedOwnOnly.status, 0);
    assert.match(escapedOwnOnly.stdout, /\(0 shown \/ 3 total; 1 \[QUOTED\]-only skipped by --own-only\)/);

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

  await t.test('--own-only works without --grep, strips quoted segments, tags turns, and skips quote-only turns', () => {
    writeText(cwd, '2026-12-17.1.record.md', [
      '# December 17',
      '',
      '## Turn 1',
      '**Owner**',
      '`````text',
      'Pure own words here.',
      '`````',
      '',
      '## Turn 2',
      '**Owner**',
      '`````text',
      '@[Quote: Assistant suggestion to strip]',
      '',
      '> Blockquoted line to strip.',
      '',
      '````markdown',
      'Pasted reply body to strip.',
      '````',
      '',
      'Only my reaction survives.',
      '`````',
      '',
      '## Turn 3',
      '**Owner**',
      '`````text',
      '> Strictly quoted paste with zero owner comment.',
      '`````'
    ]);

    const res = runTool(cwd, ['owner', '2026-12-17.1.record.md', '--own-only']);
    assert.equal(res.stderr, '');
    assert.equal(res.status, 0);
    assert.match(res.stdout, /\(2 shown \/ 3 total; --own-only \(quoted segments stripped; 1 \[QUOTED\]-only skipped\)\)/);
    assert.doesNotMatch(res.stdout, /# Note: --own-only with --grep/);
    assert.match(res.stdout, /## Turn 1 \[OWN\]/);
    assert.match(res.stdout, /Pure own words here\./);
    assert.match(res.stdout, /## Turn 2 \[OWN\+QUOTED:antigravity-quote\+blockquote\+fenced-paste\]/);
    assert.match(res.stdout, /Only my reaction survives\./);
    assert.doesNotMatch(res.stdout, /Assistant suggestion to strip/);
    assert.doesNotMatch(res.stdout, /Blockquoted line to strip/);
    assert.doesNotMatch(res.stdout, /Pasted reply body to strip/);
    assert.doesNotMatch(res.stdout, /Strictly quoted paste/);
    assert.doesNotMatch(res.stdout, /## Turn 3/);

    // Also works with --index and preserves Codex annotation comments while stripping quoted text
    const dec15 = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--own-only', '--index']);
    assert.equal(dec15.status, 0);
    assert.match(dec15.stdout, /\(3 shown \/ 3 total; --own-only/);
    assert.match(dec15.stdout, /Turn 48 \[OWN\+QUOTED:codex-annotation\+blockquote\]/);
    assert.match(dec15.stdout, /check boundary comment/);
    assert.doesNotMatch(dec15.stdout, /every interface can be opened/);
  });

  await t.test('--own-only strips backslash-escaped Codex quotes and <pasted_content> blocks', () => {
    writeText(cwd, '2026-12-12.1.record.md', [
      '# December 12',
      '',
      '## Turn 1',
      '**Owner**',
      '`````text',
      '\\>Single-escaped assistant quote to strip.',
      '\\\\>Double-escaped assistant quote to strip.',
      '<pasted_content id="a340">',
      'Terminal pasted ticket body to strip.',
      '</pasted_content id="a340">',
      '<pasted_content>Plain pasted block to strip.</pasted_content>',
      'Actual owner reply survives.',
      '`````',
      '',
      '## Turn 2',
      '**Owner**',
      '`````text',
      '\\>Only escaped quoted text here.',
      '`````'
    ]);

    const res = runTool(cwd, ['owner', '2026-12-12.1.record.md', '--own-only']);
    assert.equal(res.stderr, '');
    assert.equal(res.status, 0);
    assert.match(res.stdout, /\(1 shown \/ 2 total; --own-only \(quoted segments stripped; 1 \[QUOTED\]-only skipped\)\)/);
    assert.match(res.stdout, /## Turn 1 \[OWN\+QUOTED:blockquote\+fenced-paste\]/);
    assert.match(res.stdout, /Actual owner reply survives\./);
    assert.doesNotMatch(res.stdout, /Single-escaped assistant quote/);
    assert.doesNotMatch(res.stdout, /Double-escaped assistant quote/);
    assert.doesNotMatch(res.stdout, /Terminal pasted ticket body/);
    assert.doesNotMatch(res.stdout, /Plain pasted block/);
    assert.doesNotMatch(res.stdout, /## Turn 2/);
  });

  await t.test('CLI flag validation refuses mistyped options and invalid regex', () => {
    const badFlag = runTool(cwd, ['owner', '2026-12-15.1.record.md', '--ownonly']);
    assert.equal(badFlag.status, 2);
    assert.match(badFlag.stderr, /Unknown option/);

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
    writeText(cwd, 'AI-Agent-Workspace/Roles/ok-role.md', ['# Ok Role', 'Short role file.']);
    writeText(cwd, 'AI-Agent-Workspace/Roles/over-role.md', ['# Over Role', 'x'.repeat(4010)]);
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
    assert.match(bud.stdout, /## Role Contracts \(4,000 B cap\)/);
    assert.match(bud.stdout, /\[OK {2}\].*\/4000 B.*AI-Agent-Workspace\/Roles\/ok-role\.md/);
    assert.match(bud.stdout, /\[OVER\].*\/4000 B.*AI-Agent-Workspace\/Roles\/over-role\.md/);
    assert.match(bud.stdout, /\[OVER\].*755\/750 L.*AI-Agent-Workspace\/Memory\/oversized\.md/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

function writeBin(root, relPath, buf) {
  const full = join(root, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, buf);
}

function makePng(w, h) {
  const buf = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(w, 16);
  buf.writeUInt32BE(h, 20);
  return buf;
}

function makeJpeg(w, h, marker = 0xc0) {
  // SOI + dummy APP1 (len 6) + SOFn (len 11) + EOI
  const buf = Buffer.alloc(2 + 2 + 6 + 2 + 11 + 2);
  let o = 0;
  buf[o++] = 0xff; buf[o++] = 0xd8;
  buf[o++] = 0xff; buf[o++] = 0xe1; buf.writeUInt16BE(6, o); o += 6;
  buf[o++] = 0xff; buf[o++] = marker; buf.writeUInt16BE(11, o);
  buf[o + 2] = 8;
  buf.writeUInt16BE(h, o + 3);
  buf.writeUInt16BE(w, o + 5);
  o += 11;
  buf[o++] = 0xff; buf[o++] = 0xd9;
  return buf;
}

function makeGif(w, h) {
  const buf = Buffer.alloc(13);
  buf.write('GIF89a', 0, 'ascii');
  buf.writeUInt16LE(w, 6);
  buf.writeUInt16LE(h, 8);
  return buf;
}

function makeWebpVp8x(w, h) {
  const buf = Buffer.alloc(30);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(22, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8X', 12, 'ascii');
  buf.writeUInt32LE(10, 16);
  const wm = w - 1;
  const hm = h - 1;
  buf[24] = wm & 0xff; buf[25] = (wm >> 8) & 0xff; buf[26] = (wm >> 16) & 0xff;
  buf[27] = hm & 0xff; buf[28] = (hm >> 8) & 0xff; buf[29] = (hm >> 16) & 0xff;
  return buf;
}

function makeWebpVp8(w, h) {
  const buf = Buffer.alloc(30);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(22, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8 ', 12, 'ascii');
  buf[23] = 0x9d; buf[24] = 0x01; buf[25] = 0x2a;
  buf.writeUInt16LE(w, 26);
  buf.writeUInt16LE(h, 28);
  return buf;
}

function makeWebpVp8l(w, h) {
  const buf = Buffer.alloc(25);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(17, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8L', 12, 'ascii');
  buf[20] = 0x2f;
  buf.writeUInt32LE(((h - 1) << 14) | (w - 1), 21);
  return buf;
}

test('media-index parses PNG/JPEG/GIF/WebP headers, WebM codecs, captions, view tags, --view, --json, and --out', async () => {
  const { readFileSync } = await import('node:fs');
  const cwd = mkdtempSync(join(tmpdir(), 'historian-media-'));
  try {
    const base = 'AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-16/Probes/sample';
    writeText(cwd, `${base}/README.md`, [
      '# Sample',
      '- `01-3d-chamber.png`: Clear glass terrarium view.',
      '- ![World estate](sub/02-world-map.jpg) — estate board overview.'
    ]);
    writeBin(cwd, `${base}/01-3d-chamber.png`, makePng(1280, 720));
    writeBin(cwd, `${base}/sub/02-world-map.jpg`, makeJpeg(1600, 900, 0xc2));
    writeBin(cwd, `${base}/03-2d-cards.webp`, makeWebpVp8x(1440, 1080));
    writeBin(cwd, `${base}/04-scanner-welcome.webp`, makeWebpVp8(800, 600));
    writeBin(cwd, `${base}/05-history-scrubber.webp`, makeWebpVp8l(1024, 512));
    writeBin(cwd, `${base}/06-pulse.gif`, makeGif(320, 240));
    writeBin(cwd, `${base}/07-corrupt.png`, Buffer.from('not-a-png'));
    writeBin(cwd, `${base}/08-sheet.pdf`, Buffer.from('%PDF-1.4\n'));
    writeBin(cwd, `${base}/09-walkthrough-3d.webm`, Buffer.from('\x1a\x45\xdf\xa3...V_VP8...'));
    writeBin(cwd, `${base}/10-legacy.webm`, Buffer.from('\x1a\x45\xdf\xa3...V_VP9...'));
    writeBin(cwd, `${base}/11-mystery.webm`, Buffer.from('\x1a\x45\xdf\xa3...nothing'));

    const summary = runTool(cwd, ['media-index', '--out', 'dist/out.json']);
    assert.equal(summary.stderr, '');
    assert.equal(summary.status, 0);
    assert.match(summary.stdout, /Total: 11 files/);
    assert.match(summary.stdout, /unreadable image dimensions: 1/);
    assert.match(summary.stdout, /V_VP8: 1 files/);
    assert.match(summary.stdout, /V_VP9: 1 files/);
    assert.match(summary.stdout, /Flagged V_VP9 WebM files \(1\)/);
    assert.match(summary.stdout, /10-legacy\.webm/);

    const written = JSON.parse(readFileSync(join(cwd, 'dist/out.json'), 'utf8'));
    assert.equal(written.totalFiles, 11);
    const byName = new Map(written.entries.map(e => [e.path.split('/').pop(), e]));

    assert.deepEqual(
      { w: byName.get('01-3d-chamber.png').width, h: byName.get('01-3d-chamber.png').height, v: byName.get('01-3d-chamber.png').viewTag, d: byName.get('01-3d-chamber.png').date },
      { w: 1280, h: 720, v: '3d', d: '2026-12-16' }
    );
    assert.match(byName.get('01-3d-chamber.png').caption, /Clear glass terrarium view/);
    assert.equal(byName.get('02-world-map.jpg').width, 1600);
    assert.equal(byName.get('02-world-map.jpg').height, 900);
    assert.equal(byName.get('02-world-map.jpg').viewTag, 'world');
    assert.match(byName.get('02-world-map.jpg').caption, /estate board overview/);
    assert.deepEqual([byName.get('03-2d-cards.webp').width, byName.get('03-2d-cards.webp').height, byName.get('03-2d-cards.webp').viewTag], [1440, 1080, '2d']);
    assert.deepEqual([byName.get('04-scanner-welcome.webp').width, byName.get('04-scanner-welcome.webp').height, byName.get('04-scanner-welcome.webp').viewTag], [800, 600, 'shell']);
    assert.deepEqual([byName.get('05-history-scrubber.webp').width, byName.get('05-history-scrubber.webp').height, byName.get('05-history-scrubber.webp').viewTag], [1024, 512, 'history']);
    assert.deepEqual([byName.get('06-pulse.gif').width, byName.get('06-pulse.gif').height], [320, 240]);
    assert.deepEqual([byName.get('07-corrupt.png').width, byName.get('07-corrupt.png').height], [null, null]);
    assert.equal(byName.get('08-sheet.pdf').viewTag, 'print');
    assert.equal(byName.get('09-walkthrough-3d.webm').webmCodec, 'V_VP8');
    assert.equal(byName.get('10-legacy.webm').webmCodec, 'V_VP9');
    assert.equal(byName.get('11-mystery.webm').webmCodec, 'unknown');

    const filtered = runTool(cwd, ['media-index', base, '--view', '3d', '--json']);
    assert.equal(filtered.status, 0);
    const parsed = JSON.parse(filtered.stdout);
    assert.equal(parsed.totalFiles, 2);
    assert.deepEqual(parsed.entries.map(e => e.path.split('/').pop()), ['01-3d-chamber.png', '09-walkthrough-3d.webm']);

    const badView = runTool(cwd, ['media-index', '--view', 'bogus']);
    assert.equal(badView.status, 2);
    assert.match(badView.stderr, /--view must be one of/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('resume prints verbatim owner turns, final non-interim closing replies, and trailing Resumption', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'hist-resume-'));
  try {
    const rec = 'AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-17/sample.1.record.md';
    writeText(cwd, rec, [
      '# Session record',
      '',
      '## Coverage',
      'Metadata line omitted from resume slice.',
      '',
      '## Turn 1 (2026-12-17T01:00:00Z)',
      '',
      '**Owner** *(inline `@[Quote]` expanded)*',
      '',
      '`````text',
      '@[Quote: Prior context]',
      'First owner message.',
      '## Not a real heading inside fence',
      '**Root (Antigravity), interim update (2026-12-17T01:00:01Z)**',
      '`````',
      '',
      '**Root (Antigravity), reply to Turn 1 (2026-12-17T01:01:00Z)**',
      '',
      '````markdown',
      'Earlier non-interim reply superseded by closing reply.',
      '````',
      '',
      '**Root (Antigravity), interim update (2026-12-17T01:02:00Z)**',
      '',
      '````markdown',
      'Waiting on task-123...',
      '````',
      '',
      '**Root (Antigravity), reply (final) (2026-12-17T01:05:00Z)**',
      '',
      '````markdown',
      'Final Turn 1 closing reply.',
      '````',
      '',
      '### Work notes, Turn 1',
      'Internal note omitted.',
      '',
      '## Turn 2 (2026-12-17T02:00:00Z)',
      '',
      '**Owner**',
      '',
      '`````text',
      'Second owner message.',
      '`````',
      '',
      '**Root (Antigravity), interim update (2026-12-17T02:01:00Z)**',
      '',
      '````markdown',
      'Only an interim ping on Turn 2.',
      '````',
      '',
      '## Turn 3 (2026-12-17T03:00:00Z)',
      '',
      '**Owner**',
      '',
      '`````text',
      'Third owner message.',
      '`````',
      '',
      '**Root reply to Turn 3 (and interim updates)**',
      '',
      'Dec 16 style reply kept.',
      '',
      '## Resumption',
      'Stale earlier resumption block.',
      '',
      '## Backfilled verbatim root replies (2026-12-17)',
      'Appendix omitted.',
      '',
      '## Resumption',
      '- Active branch: `day/2026-12-17`',
      '- Trailing resumption block kept.'
    ]);

    const res = runTool(cwd, ['resume', rec]);
    assert.equal(res.stderr, '');
    assert.equal(res.status, 0);

    const out = res.stdout;
    const actualBytes = Buffer.byteLength(out, 'utf8');
    const m = /^# Resume slice: .*?\(([\d,]+) B \/ ([\d,]+) B, .*? · (\d+) turns, (\d+) closing replies, (\d+) interim skipped, resumption: (yes|no)\)/u.exec(out);
    assert.ok(m, `unexpected header: ${out.split('\n')[0]}`);
    assert.equal(Number(m[1].replace(/,/gu, '')), actualBytes);
    assert.equal(Number(m[3]), 3);
    assert.equal(Number(m[4]), 2);
    assert.equal(Number(m[5]), 2);
    assert.equal(m[6], 'yes');

    assert.match(out, /First owner message\./);
    assert.match(out, /## Not a real heading inside fence/);
    assert.match(out, /Final Turn 1 closing reply\./);
    assert.doesNotMatch(out, /Earlier non-interim reply superseded/);
    assert.doesNotMatch(out, /Waiting on task-123/);
    assert.doesNotMatch(out, /Internal note omitted/);
    assert.match(out, /Second owner message\./);
    assert.doesNotMatch(out, /Only an interim ping on Turn 2/);
    assert.match(out, /Dec 16 style reply kept\./);
    assert.doesNotMatch(out, /Metadata line omitted/);
    assert.doesNotMatch(out, /Appendix omitted/);
    assert.doesNotMatch(out, /Stale earlier resumption block/);
    assert.match(out, /Trailing resumption block kept\./);

    const missing = runTool(cwd, ['resume', 'no-such-file.md']);
    assert.equal(missing.status, 2);
    assert.match(missing.stderr, /file not found/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('sync expands @[Quote] blocks, stays idempotent, ignores inline Resumption, scales fences, and guards leaks', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'hist-sync-'));
  try {
    const recRel = 'AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-17/2026-12-17.1.record.md';
    const recAbs = join(cwd, recRel);
    const logRel = 'transcript_full.jsonl';
    writeText(cwd, recRel, [
      '# Session record',
      '',
      '## Turn 1 (2026-12-17T01:00:00Z)',
      '',
      '**Owner**',
      '',
      '`````text',
      'First turn already recorded; mentions `## Resumption` inline.',
      'Also mentions `## Resumption` with a newline below inside fence:',
      '## Resumption',
      '`````',
      '',
      '**Root (Antigravity), reply to Turn 1 (2026-12-17T01:01:00Z)**',
      '',
      '<!-- 2026-12-17T01:01:00Z -->',
      '````markdown',
      'Reply 1 already recorded.',
      '````',
      '',
      '## Resumption',
      '',
      '- Keep synced (all visible root replies through `2026-12-17T01:01:00Z` synced).',
      '- Branch: `day/2026-12-17`'
    ]);

    const entries = [
      { type: 'SYSTEM_MESSAGE', timestamp: '2026-12-17T00:59:00Z', content: 'Ignored system notice' },
      { type: 'USER_INPUT', timestamp: '2026-12-17T01:00:00Z', content: '<USER_REQUEST>\nFirst turn already recorded\n</USER_REQUEST>' },
      { type: 'PLANNER_RESPONSE', timestamp: '2026-12-17T01:01:00Z', thinking: '<thought>secret</thought>', tool_calls: [{ name: 'secret' }], content: 'Reply 1 already recorded.' },
      { type: 'PLANNER_RESPONSE', timestamp: '2026-12-17T01:01:30Z', thinking: 'private reasoning only' },
      { type: 'CHECKPOINT', timestamp: '2026-12-17T01:02:00Z', content: 'Ignored checkpoint' },
      {
        type: 'USER_INPUT',
        timestamp: '2026-12-17T02:00:00Z',
        content: [
          '<USER_REQUEST>',
          '@[Quote]',
          'Yes — and keep $1 literal!',
          '',
          '@[Quote]',
          'Contains five backticks: `````end',
          '</USER_REQUEST>',
          '<ADDITIONAL_METADATA>',
          'The user has mentioned some items in the form @[ITEM]...',
          '',
          '@[Quote] is a [Text Block]:',
          'First quoted block with $1 & $$',
          '@[Quote] is a [Text Block]:',
          'Line A of second quote',
          'Line B of second quote',
          '@[foo.ts] is a [File]:',
          'Should NOT be swallowed into quote 2.',
          '</ADDITIONAL_METADATA>'
        ].join('\n')
      },
      {
        type: 'PLANNER_RESPONSE',
        timestamp: '2026-12-17T02:01:00Z',
        thinking: 'hidden secret',
        content: 'First reply to Turn 2 with six backticks: ``````code``````'
      },
      {
        type: 'PLANNER_RESPONSE',
        timestamp: '2026-12-17T02:02:00Z',
        content: 'Second visible root message.'
      },
      {
        type: 'USER_INPUT',
        timestamp: '2026-12-17T02:03:00Z',
        content: '<USER_REQUEST>\n<task-notification>should be skipped</task-notification>\n</USER_REQUEST>'
      }
    ];
    writeText(cwd, logRel, entries.map(e => JSON.stringify(e)));

    const beforeBytes = readFileSync(recAbs).byteLength;

    // 1. Dry-run does not modify the record.
    const dry = runTool(cwd, ['sync', logRel, recRel, '--dry-run']);
    assert.equal(dry.stderr, '');
    assert.equal(dry.status, 0);
    assert.match(dry.stdout, /Sync \(dry-run\): .*\(\+1 owner, \+2 root,/);
    assert.equal(readFileSync(recAbs).byteLength, beforeBytes);

    // 2. Real sync writes Turn 2 and two unclassified messages right before trailing ## Resumption.
    const run1 = runTool(cwd, ['sync', logRel, recRel]);
    assert.equal(run1.stderr, '');
    assert.equal(run1.status, 0);
    assert.match(run1.stdout, /Sync: .*\(\+1 owner, \+2 root, \+[1-9]\d* B, skipped 3, through 2026-12-17T02:02:00Z\)/);

    const after1 = readFileSync(recAbs, 'utf8');
    assert.match(after1, /## Turn 2 \(2026-12-17T02:00:00Z\)/);
    assert.match(after1, /\*\*Owner\*\* \*\(inline `@\[Quote\]` expanded verbatim from attached text blocks\)\*/);
    assert.match(after1, /@\[Quote: First quoted block with \$1 & \$\$\]/);
    assert.match(after1, /@\[Quote: Line A of second quote\nLine B of second quote\]/);
    assert.doesNotMatch(after1, /Should NOT be swallowed/);
    assert.match(after1, /``````text\n@\[Quote:/); // 6 backticks for 5-backtick owner body
    assert.match(after1, /\*\*Root \(Antigravity\), visible message \(2026-12-17T02:01:00Z\)\*\*/);
    assert.match(after1, /```````markdown\nFirst reply to Turn 2/); // 7 backticks for 6-backtick root body
    assert.match(after1, /\*\*Root \(Antigravity\), visible message \(2026-12-17T02:02:00Z\)\*\*/);
    assert.doesNotMatch(after1, /private reasoning only|hidden secret|Ignored system notice|should be skipped/);
    assert.match(after1, /all visible root replies through `2026-12-17T02:02:00Z` synced/);

    // Verify Turn 2 landed AFTER inline `## Resumption` / fenced `## Resumption` and BEFORE trailing `## Resumption`.
    const turn2Idx = after1.indexOf('## Turn 2 (2026-12-17T02:00:00Z)');
    const lastResIdx = after1.lastIndexOf('\n## Resumption\n');
    const firstResIdx = after1.indexOf('\n## Resumption\n');
    assert.ok(firstResIdx < turn2Idx && turn2Idx < lastResIdx);

    // 3. Re-run is 100% idempotent (0 new bytes, byte-identical file).
    const run2 = runTool(cwd, ['sync', logRel, recRel]);
    assert.equal(run2.stderr, '');
    assert.equal(run2.status, 0);
    assert.match(run2.stdout, /\+0 owner, \+0 root, \+0 B/);
    assert.equal(readFileSync(recAbs, 'utf8'), after1);

    // 4. --as-reply + --label customize subsequent root header cleanly.
    const log2Rel = 'transcript_2.jsonl';
    writeText(cwd, log2Rel, [
      JSON.stringify({ type: 'PLANNER_RESPONSE', timestamp: '2026-12-17T02:05:00Z', content: 'Explicit follow-up reply.' })
    ]);
    const run3 = runTool(cwd, ['sync', log2Rel, recRel, '--as-reply', '--label', 'Root (Codex)']);
    assert.equal(run3.status, 0);
    assert.match(readFileSync(recAbs, 'utf8'), /\*\*Root \(Codex\), reply to Turn 2 \(2026-12-17T02:05:00Z\)\*\*/);

    // 5. Refuses when `## Resumption` is missing.
    const noResRel = 'no-res.md';
    writeText(cwd, noResRel, ['# No resumption', '', '## Turn 1 (2026-12-17T01:00:00Z)', '```text', '## Resumption', '```']);
    const noRes = runTool(cwd, ['sync', logRel, noResRel]);
    assert.equal(noRes.status, 2);
    assert.match(noRes.stderr, /missing trailing '## Resumption'/);

    // 6. Refuses when newly synced content contains forbidden marker `<thought>` or `"thinking"`.
    const leakLogRel = 'leak.jsonl';
    writeText(cwd, leakLogRel, [
      JSON.stringify({ type: 'PLANNER_RESPONSE', timestamp: '2026-12-17T02:06:00Z', content: 'Oops <thought>leaked</thought>' })
    ]);
    const leakBefore = readFileSync(recAbs, 'utf8');
    const leak = runTool(cwd, ['sync', leakLogRel, recRel]);
    assert.equal(leak.status, 1);
    assert.match(leak.stderr, /forbidden marker "<thought>"/);
    assert.equal(readFileSync(recAbs, 'utf8'), leakBefore);

    // 7. visible-messages.mjs CLI still works standalone unchanged.
    const vmTool = fileURLToPath(new URL('./visible-messages.mjs', import.meta.url));
    const vmRes = spawnSync(process.execPath, [vmTool, join(cwd, logRel), '', '9999', 'index'], { encoding: 'utf8' });
    assert.equal(vmRes.status, 0);
    assert.match(vmRes.stdout, /2026-12-17T02:01:00Z\troot\t/);
    assert.doesNotMatch(vmRes.stdout, /hidden secret|private reasoning/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('sync without phase data leaves the closing reply to review, even when it lies between two updates', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'hist-review-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const rec = writeText(cwd, 'day.md', ['# Session', '', '## Resumption', '- Check the map'], '\r\n');
  const timestamp = '2026-12-18T00:02:00Z';
  const log = writeText(cwd, 'transcript_full.jsonl', [
    { type: 'USER_INPUT', timestamp: '2026-12-18T00:00:00Z', content: 'Where did the wires go?' },
    { type: 'PLANNER_RESPONSE', timestamp: '2026-12-18T00:01:00Z', content: 'Loading the map.' },
    { type: 'PLANNER_RESPONSE', timestamp, content: 'Hover the pin to follow a wire.' },
    { type: 'PLANNER_RESPONSE', timestamp: '2026-12-18T00:03:00Z', content: 'Still checking the build.' }
  ].map(e => JSON.stringify(e)));
  const sync = (...args) => runTool(cwd, ['sync', log, rec, ...args]);
  const resume = () => runTool(cwd, ['resume', rec]).stdout;
  assert.match(sync('--as-reply').stderr, /multiple new root messages/);
  assert.match(sync('--reply-at', 'bad-timestamp').stderr, /did not identify a visible root message/);
  assert.match(sync().stdout, /\+1 owner, \+3 root/);
  const original = readFileSync(rec, 'utf8');
  assert.match(original, /Loading the map\.[\s\S]+Hover the pin[\s\S]+Still checking/);
  assert.match(resume(), /0 closing replies, 0 interim skipped, 3 unclassified skipped/);
  assert.doesNotMatch(resume(), /Loading|Hover|Still checking/);
  assert.match(sync('--reply-at', timestamp, '--dry-run').stdout, /= root reply to Turn 1/);
  assert.equal(readFileSync(rec, 'utf8'), original);
  const reviewed = original.replace('visible message (' + timestamp, 'reply to Turn 1 (' + timestamp);
  for (let i = 0; i < 2; i++) {
    assert.equal(sync('--reply-at', timestamp).status, 0);
    assert.equal(readFileSync(rec, 'utf8'), reviewed);
  }
  const slice = resume();
  assert.match(slice, /1 closing replies, 0 interim skipped, 2 unclassified skipped/);
  assert.match(slice, /Where did the wires go\?[\s\S]+Hover the pin/);
  assert.doesNotMatch(slice, /Loading|Still checking/);
});

test('sync on a named Codex root uses only public messages and explicit phases across repeated captures', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'hist-codex-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const rec = writeText(cwd, 'day.md', ['# Session', '', '## Resumption', '- Check the map']);
  const meta = { type: 'session_meta', payload: { id: 'root-id', source: 'vscode' } };
  const owner = (timestamp, message) => ({ timestamp, type: 'event_msg', payload: { type: 'user_message', message } });
  const item = (timestamp, payload) => ({ timestamp, type: 'response_item', payload });
  const output = (timestamp, phase, text) => item(timestamp, {
    type: 'message', role: 'assistant', phase, content: [{ type: 'output_text', text }, { type: 'other', text: 'excluded' }]
  });
  const entries = [
    meta,
    item('2026-12-19T00:00:00Z', { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'excluded harness instructions' }] }),
    item('2026-12-19T00:01:00.000Z', { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'What changed?' }] }),
    owner('2026-12-19T00:01:00.001Z', 'What changed?'),
    output('2026-12-19T00:02:00Z', 'commentary', 'Checking the controls.'),
    output('2026-12-19T00:03:00Z', undefined, 'excluded unmarked phase'),
    item('2026-12-19T00:04:00Z', { type: 'function_call_output', output: 'excluded tool' }),
    { type: 'event_msg', payload: { type: 'agent_message', message: 'excluded duplicate' } },
    output('2026-12-19T00:05:00Z', 'final_answer', 'The map now names the target.'),
    meta,
    output('2026-12-19T00:06:00Z', 'commentary', 'Refreshing the preview.'),
    owner('2026-12-19T00:07:00Z', 'Show me the other view.\n'),
    output('2026-12-19T00:08:00Z', 'commentary', 'Following the wire.')
  ];
  const write = () => writeText(cwd, 'root.jsonl', entries.map(e => JSON.stringify(e)));
  const log = write();
  const sync = (...args) => runTool(cwd, ['sync', log, rec, ...args]);
  const capture = () => sync('--codex-root', 'root-id');
  assert.match(sync().stderr, /Supply --codex-root/);
  assert.match(sync('--codex-root', 'other-id').stderr, /named root session/);
  assert.equal(sync('--codex-root', 'root-id', '--as-reply').status, 2);
  assert.match(capture().stdout, /\+2 owner, \+4 root/);
  const full = readFileSync(rec, 'utf8');
  assert.match(full, /## Turn 1 \(2026-12-19T00:01:00\.000Z\)/);
  assert.match(full, /Show me the other view\.\n\n`````/);
  assert.doesNotMatch(full, /excluded/);
  assert.match(full, /Root \(Codex\), interim update[\s\S]+Checking the controls/);
  assert.match(full, /Root \(Codex\), reply to Turn 1[\s\S]+The map now names the target/);
  assert.match(capture().stdout, /\+0 owner, \+0 root, \+0 B/);
  const slice = runTool(cwd, ['resume', rec]).stdout;
  assert.match(slice, /2 turns, 1 closing replies, 3 interim skipped/);
  assert.match(slice, /What changed\?[\s\S]+The map now names the target[\s\S]+Show me the other view/);
  assert.doesNotMatch(slice, /Checking|Refreshing|Following/);
  entries.push(output('2026-12-19T00:09:00Z', 'final_answer', 'Here is the second view.'));
  write();
  assert.match(capture().stdout, /\+0 owner, \+1 root/);
  assert.match(runTool(cwd, ['resume', rec]).stdout, /reply to Turn 2[\s\S]+Here is the second view/);

  // Even a late mismatch invalidates the capture before a single message is written.
  const before = readFileSync(rec, 'utf8');
  entries.push(owner('2026-12-19T00:10:00Z', 'This must stay out.'));
  for (const payload of [{ id: 'root-id', source: { subagent: 'child' } }, { id: 'other-id', source: 'cli' }]) {
    entries.push({ type: 'session_meta', payload });
    write();
    assert.match(capture().stderr, /named root session/);
    assert.equal(readFileSync(rec, 'utf8'), before);
    entries.pop();
  }
});
