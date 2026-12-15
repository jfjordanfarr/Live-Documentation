// Run with node --test. Check the archive CLI against a real Git diff, including links split across CRLF lines.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('./check-record-links.mts', import.meta.url));

test('check actual links, preserving code and reference context across added lines', async t => {
  const cwd = mkdtempSync(join(tmpdir(), 'record-links-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const write = lines => writeFileSync(join(cwd, 'record.md'), lines.join('\r\n') + '\r\n');
  const start = [
    '# A test', '# A test', '[old](gone.md)', '', '[target]: #a-test-1', '',
    '~~~~md', '## Hidden'
  ];
  git('init', '--quiet');
  write([...start, '~~~~', '', '[two lines](', '#a-test)']);
  git('add', 'record.md');
  const tree = git('write-tree');
  write([
    ...start, '[example](quoted.md)', '~~~~', '', '[two lines](', '#changed)',
    '`![](...)` [good](#a-test "title") [dup](#a-test-1) [line](#L1-L2)',
    '[path](record.md?revision#%61-test) [same][target] [outside](https://example.org)',
    '![real](absent.png) [hidden](#hidden)'
  ]);
  function check(args, ...expected) {
    const { status, stdout, stderr } = spawnSync(process.execPath,
      ['--import', import.meta.resolve('tsx'), checker, ...args, 'record.md'], { cwd, encoding: 'utf8' });
    assert.equal(stderr, '');
    assert.equal(status, expected.length > 1 ? 1 : 0);
    assert.deepEqual(stdout.trim().split(/\r?\n/), expected);
  }
  const added = [
    'record.md:12: no such heading: #changed',
    'record.md:16: no such file: absent.png',
    'record.md:16: no such heading: #hidden'
  ];
  await t.test('whole record', () => check([],
    'record.md:3: no such file: gone.md', ...added, '9 links checked, 4 broken'));
  await t.test('added lines', () => check(['--since', tree], ...added, '8 links checked, 3 broken'));
  const references = [
    '# A test', '[old][prior]', '[fixed][GOOD]', '[bad][]', '[shortcut]', '', '[prior]: gone.md'
  ];
  write([...references, '[good]: gone.md', '[bad]: record.md', '[shortcut]: record.md', '[prior]: ignored.md']);
  git('add', 'record.md');
  const before = git('write-tree');
  write([...references, '[good]: #a-test', '[bad]: gone.md', '[shortcut]: #missing', '[prior]: changed.md']);
  await t.test('only references whose effective destination was edited', () => check(['--since', before],
    'record.md:4: no such file: gone.md', 'record.md:5: no such heading: #missing', '3 links checked, 2 broken'));
  write(['[bad encoding](missing%ZZ.md)', '[unknown][undefined]']);
  await t.test('bad encoding and missing definition', () => check([],
    'record.md:1: no such file: missing%ZZ.md', 'record.md:2: no such reference: undefined',
    '2 links checked, 2 broken'));
  write(['`![](...)`', '[real](record.md) [line](#L1)']);
  await t.test('clean record', () => check([], '2 links checked, 0 broken'));
});
