// Run with node --test. Holds the transcript hook to what Claude Code gives it: the right session and no other, every
// message whole, a transcript that history tools can read back, and a failure that is said and never stops the session.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./claude-code-transcript.mjs', import.meta.url));
const history = fileURLToPath(new URL('./historian-tools.mts', import.meta.url));

let made = 0;
const entry = (minute, fields) => ({ uuid: `u${made += 1}`, timestamp: `2026-12-22T02:${String(minute).padStart(2, '0')}:00.000Z`, ...fields });
const owner = (minute, content) => entry(minute, { type: 'user', origin: { kind: 'human' }, message: { content } });
const steering = (minute, prompt) => entry(minute, { type: 'attachment', attachment: { type: 'queued_command', origin: { kind: 'human' }, prompt } });
const claude = (minute, text, stop_reason) => entry(minute, { type: 'assistant', message: { model: 'claude-test', stop_reason, content: [{ type: 'text', text }] } });
const tool = minute => entry(minute, { type: 'assistant', message: { model: 'claude-test', stop_reason: 'tool_use', content: [{ type: 'thinking', thinking: 'PRIVATE' }, { type: 'tool_use', name: 'Bash', input: { command: 'SECRET' } }] } });

function place(t) {
  const root = mkdtempSync(join(tmpdir(), 'transcript-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const day = join(root, '2026', '12', '2026-12-22');
  return {
    root, day,
    log(name, entries) {
      const file = join(root, `${name}.jsonl`);
      writeFileSync(file, entries.map(each => `${JSON.stringify(each)}\n`).join(''));
      return file;
    },
    hook(input, ...more) {
      return spawnSync(process.execPath, [script, '--hook', ...more, '--out', root], { input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, TMPDIR: root, TEMP: root } });
    },
    read: name => readFileSync(join(day, name), 'utf8')
  };
}

test('the hook writes the session it is told about, closing replies apart from notes on the way', t => {
  const at = place(t);
  at.log('other', [owner(1, 'Another chat.'), claude(2, 'Another answer.', 'end_turn')]);
  const log = at.log('mine', [
    owner(1, 'First question.'), claude(2, 'Looking now.', 'tool_use'), tool(3), steering(4, 'One more thing.'),
    claude(5, 'The answer.', 'end_turn'), owner(6, 'Second question.'), claude(7, 'The second answer.', 'end_turn')
  ]);
  const ran = at.hook({ transcript_path: log, last_assistant_message: 'The second answer.' });
  assert.deepEqual([ran.status, ran.stdout, ran.stderr], [0, '', '']);
  assert.deepEqual(readdirSync(at.day), ['2026-12-22.1.md']);
  const text = at.read('2026-12-22.1.md');
  assert.deepEqual(text.match(/^## .*$/gmu), [
    '## Owner · 2026-12-22 02:01 UTC',
    '## Claude (claude-test) · 2026-12-22 02:02 UTC',
    '## Owner · 2026-12-22 02:04 UTC · sent while Claude was working',
    '## Claude (claude-test) · 2026-12-22 02:05 UTC · closing reply',
    '## Owner · 2026-12-22 02:06 UTC',
    '## Claude (claude-test) · 2026-12-22 02:07 UTC · closing reply'
  ]);
  assert.doesNotMatch(text, /PRIVATE|SECRET|Another/u);
});

test('while Claude is at work it is written too, and not again at once', t => {
  const at = place(t), words = [owner(1, 'A long job.'), claude(2, 'Looking now.', 'tool_use'), tool(3), steering(4, 'One more thing.')];
  const ran = at.hook({ transcript_path: at.log('mine', words) }, '--at-most-every', '60'); assert.deepEqual([ran.status, ran.stdout, ran.stderr], [0, '', '']);
  assert.match(at.read('2026-12-22.1.md'), /One more thing\./u);
  at.hook({ transcript_path: at.log('mine', [...words, steering(5, 'And another.')]) }, '--at-most-every', '60'); assert.doesNotMatch(at.read('2026-12-22.1.md'), /And another/u);
  at.hook({ transcript_path: at.log('mine', [...words, steering(5, 'And another.')]) }, '--at-most-every', '0'); assert.match(at.read('2026-12-22.1.md'), /And another/u);
});

test('a later reply renews the same transcript, and another session of that day gets its own', t => {
  const at = place(t);
  const first = [owner(1, 'Question.'), claude(2, 'Answer.', 'end_turn')];
  at.hook({ transcript_path: at.log('a', first), last_assistant_message: 'Answer.' });
  // Begun in the same minute, which is all that older transcripts say of a session.
  at.hook({ transcript_path: at.log('b', [owner(1, 'Elsewhere.'), claude(2, 'There.', 'end_turn')]), last_assistant_message: 'There.' });
  at.hook({ transcript_path: at.log('a', [...first, owner(3, 'More?'), claude(4, 'More.', 'end_turn')]), last_assistant_message: 'More.' });
  assert.deepEqual(readdirSync(at.day), ['2026-12-22.1.md', '2026-12-22.2.md']);
  assert.match(at.read('2026-12-22.1.md'), /Question\.[\s\S]*More\./u);
  assert.match(at.read('2026-12-22.2.md'), /Elsewhere\./u);
});

test('the number of a day agrees with the records of other harnesses and with its own notes', t => {
  const at = place(t);
  mkdirSync(at.day, { recursive: true });
  writeFileSync(join(at.day, '2026-12-22.1.record.md'), '## Turn 1\n\n**Owner**\n\nA Codex chat, kept by hand.\n');
  at.hook({ transcript_path: at.log('a', [owner(1, 'Hello.')]) });
  assert.ok(existsSync(join(at.day, '2026-12-22.2.md')), 'never the number of a session kept by hand');
  writeFileSync(join(at.day, '2026-12-22.3.record.md'), 'The conversation is in the [transcript](2026-12-22.3.md).\n');
  at.hook({ transcript_path: at.log('b', [owner(5, 'Hello again.')]) });
  assert.match(at.read('2026-12-22.3.md'), /Hello again\./u);
});

test('a line separator inside a message neither stops the reading nor splits the message', t => {
  const at = place(t);
  const log = at.log('a', [owner(1, 'Before\u2028after\u2029end.'), claude(2, 'Kept\u2028whole.', 'end_turn')]);
  const ran = at.hook({ transcript_path: log, last_assistant_message: 'Kept\u2028whole.' });
  assert.equal(ran.stdout, '');
  assert.match(at.read('2026-12-22.1.md'), /Before\u2028after\u2029end\.[\s\S]*Kept\u2028whole\./u);
});

test('trouble is one line on the screen, never a stopped session, and leaves the last transcript standing', t => {
  const at = place(t);
  const said = ran => { assert.equal(ran.status, 0); return JSON.parse(ran.stdout).systemMessage; };
  assert.match(said(at.hook({})), /did not say where/u);
  assert.match(said(at.hook({ transcript_path: join(at.root, 'gone.jsonl') })), /not up to date: ENOENT/u);

  const log = at.log('a', [owner(1, 'Question.'), claude(2, 'Answer.', 'end_turn')]);
  at.hook({ transcript_path: log, last_assistant_message: 'Answer.' });
  const whole = at.read('2026-12-22.1.md');
  assert.match(said(at.hook({ transcript_path: log, last_assistant_message: 'A reply the log never got.' })), /does not hold the last reply/u);
  assert.equal(at.read('2026-12-22.1.md'), whole);

  // The last line may be half written while Claude Code is at work; a broken line before it is an error.
  writeFileSync(log, `${readFileSync(log, 'utf8')}{"uuid":"half`);
  assert.equal(at.hook({ transcript_path: log, last_assistant_message: 'Answer.' }).stdout, '');
  writeFileSync(log, `{"uuid":"half\n${JSON.stringify(owner(3, 'Later.'))}\n`);
  assert.match(said(at.hook({ transcript_path: log })), /line 1 of the log is not JSON/u);
  assert.equal(at.read('2026-12-22.1.md'), whole);
});

test('a session the owner never spoke in writes nothing', t => {
  const at = place(t);
  const ran = at.hook({ transcript_path: at.log('a', [claude(1, 'A helper at work.', 'end_turn')]), last_assistant_message: 'A helper at work.' });
  assert.equal(ran.stdout, '');
  assert.ok(!existsSync(at.day));
});

test('a quote of the session before is said to be from there, and one found nowhere from the editor', t => {
  const at = place(t);
  const earlier = join(at.root, '2026', '12', '2026-12-19');
  mkdirSync(earlier, { recursive: true });
  writeFileSync(join(earlier, '2026-12-19.1.md'), '## Claude\n\nAn older day also said the sea was calm that night.\n');
  writeFileSync(join(earlier, '2026-12-19.2.md'), '## Claude\n\n- **Still open:** is one distance worth it?\n');
  at.hook({ transcript_path: at.log('a', [
    owner(1, '> Still open: is one distance worth it?\n\nNo.'), owner(2, '> Words that nobody can find again.\n\nHm.'),
    owner(3, '> the sea was calm that night\n\nTwo sessions back.')
  ]) });
  const said = at.read('2026-12-22.1.md').match(/^_Quoted below: .*$/gmu);
  assert.match(said[0], /from the session before this one, in \[its transcript\]\(\.\.\/2026-12-19\/2026-12-19\.2\.md\)/u);
  assert.match(said[1], /words the editor showed/u);
  assert.match(said[2], /words the editor showed/u);
});

test('an entry it does not know is named in the transcript, once a kind', t => {
  const at = place(t);
  at.hook({ transcript_path: at.log('a', [owner(1, 'Hi.'), entry(2, { type: 'system', subtype: 'novelty' }), entry(3, { type: 'system', subtype: 'novelty' })]) });
  assert.match(at.read('2026-12-22.1.md'), /^- Not recognised in the log, and so not shown: system entry of subtype novelty \(2 times\)\.$/mu);
});

test('pasted headings and open code blocks cannot break the outline, and history tools read the words back whole', t => {
  const at = place(t);
  const pasted = 'Look at this:\n\n## Turn 9\n\n```js\nleft open';
  const log = at.log('a', [
    owner(1, pasted), claude(2, 'Reading it.', 'tool_use'), tool(3), claude(4, '# Found\n\n```\nalso left open', 'end_turn'),
    owner(5, 'Thanks, that is the needle.'), claude(6, 'Welcome.', 'end_turn')
  ]);
  at.hook({ transcript_path: log, last_assistant_message: 'Welcome.' });
  assert.equal(at.read('2026-12-22.1.md').match(/^## (?:Owner|Claude) /gmu).length, 5);

  // The record beside it holds notes alone: a search of the archive reads the transcript and does not stop at the notes.
  writeFileSync(join(at.day, '2026-12-22.1.record.md'), '# December 22\n\n[Transcript](2026-12-22.1.md).\n\n## Turn 1\n\nNotes on the work.\n\n## Resumption\n\nNext: mend the map.\n');
  const tools = (...args) => spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), history, ...args], { cwd: at.root, encoding: 'utf8' });
  const all = tools('owner', '.');
  assert.equal(all.status, 0, all.stderr);
  assert.match(all.stdout, /2 shown \/ 2 total/u);
  assert.ok(all.stdout.includes(pasted));
  assert.match(tools('owner', '2026/12/2026-12-22/2026-12-22.1.record.md', '--turn', '1', '--next').stdout, /### Found/u);

  const resumed = tools('resume', '2026/12/2026-12-22/2026-12-22.1.record.md').stdout;
  const order = ['left open', '### Found', 'needle', 'Welcome.', 'Next: mend the map.'].map(words => resumed.indexOf(words));
  assert.ok(order.every((place, i) => place > (order[i - 1] ?? 0)), `in the order they were said: ${order}`);
  assert.doesNotMatch(resumed, /Reading it|Notes on the work/u);
});
