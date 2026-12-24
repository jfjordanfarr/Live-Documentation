// Run with node --test. Checks owner-prompts.mts on small archives made here: what an answer shows, what it leaves out
// and says it leaves out, and that a judgement stays with its message when the record around it changes.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const tool = fileURLToPath(new URL('./owner-prompts.mts', import.meta.url));

/** An archive of `{ '2026-10-05': [[message, reply], …] }`, with the tool pointed at it. */
function place(t, days) {
  const root = mkdtempSync(join(tmpdir(), 'owner-prompts-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const judged = join(root, 'judged.txt');
  const write = (day, messages, name = `${day}.1.record.md`) => {
    const file = join(root, 'archive', day.slice(0, 4), day.slice(5, 7), day, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `# ${day}\n\n${messages.map(([text, reply], index) =>
      `## Turn ${index + 1}\n\n### User\n\n\`\`\`\`\`text\n${text}\n\`\`\`\`\`\n\n### Root\n\n\`\`\`\`\`markdown\n${reply ?? 'Done.'}\n\`\`\`\`\`\n`).join('\n')}`);
  };
  for (const [day, messages] of Object.entries(days)) write(day, messages);
  const run = (args, input) => {
    const result = spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), tool, ...args, '--archive', join(root, 'archive'), '--judged', judged], { encoding: 'utf8', input });
    return { ...result, out: result.stdout };
  };
  /** The id of the message that holds these words. */
  const id = words => {
    const found = run(['unjudged']).out.split(/\n(?=[0-9a-f]{8} · )/u).find(block => block.includes(words));
    assert.ok(found, `no unjudged message holds "${words}"`);
    return found.slice(0, 8);
  };
  const judge = (words, subjects) => {
    const result = run(['judge'], `${id(words)} ${subjects}\n`);
    assert.equal(result.status, 0, result.stderr);
  };
  return { run, judge, id, write, judged, archive: join(root, 'archive') };
}

const days = text => [...text.matchAll(/^(\d{4}-\d\d-\d\d) · /gmu)].map(match => match[1]);

test('look gives project messages newest first, counts what only runs the session, and always shows the unjudged', t => {
  const at = place(t, {
    '2026-10-05': [['Keep the wires bunched until they part.']],
    '2026-10-06': [['Close the chat and write the wires summary.']],
    '2026-10-07': [['These wires look better.']]
  });
  at.judge('Keep the wires', 'screen');
  at.judge('Close the chat', 'session');

  const { out } = at.run(['look', 'wires']);
  assert.deepEqual(days(out), ['2026-10-07', '2026-10-05']);
  assert.match(out, /2026-10-07 · [0-9a-f]{8} · NOT JUDGED · /u);
  assert.match(out, /1 not judged yet, which are always shown/u);
  assert.match(out, /Left out: 1 that only run the session/u);
  assert.deepEqual(days(at.run(['look', 'wires', '--wide']).out), ['2026-10-07', '2026-10-06', '2026-10-05']);
  assert.deepEqual(days(at.run(['look', '--about', 'session']).out), ['2026-10-07', '2026-10-06']);
  assert.deepEqual(days(at.run(['look', '--about', 'screen,session']).out), ['2026-10-07'], 'several subjects narrow');
  assert.match(at.run(['look', '--about', 'building']).out, /Readers part over "building"/u);
  assert.doesNotMatch(out, /Readers part/u);
  assert.deepEqual(days(at.run(['look', '--until', '2026-10-05']).out), ['2026-10-05']);
  assert.deepEqual(days(at.run(['look', '--since', '2026-10-07', '--until', '2026-10']).out), ['2026-10-07']);
});

test('finding nothing says what was looked at, and never that the owner did not say it', t => {
  const at = place(t, { '2026-04-01': [['Draw the folders.']], '2026-09-26': [['Look at `log`:\n\n> the hexagon trial\n\nFine.', 'The hexagon grid is ready.'], ['Yes, build it.']] });
  at.write('2026-09-27', [], '2026-09-27.1.record.md');
  const { out } = at.run(['look', 'hexagon']);
  assert.match(out, /^0 messages of 3 messages/u);
  assert.match(out, /does not say that the owner never spoke of it/u);
  assert.match(out, /3 messages in 2 records, 2026-04-01 to 2026-09-26/u);
  assert.match(out, /nothing recorded between 2026-04-01 to 2026-09-26/u);
  assert.match(out, /COULD NOT READ 2026\/09\/2026-09-27\/2026-09-27\.1\.record\.md/u);
  assert.match(out, /1 that only paste or quote these words, 1 that answer a reply which used them/u);
  assert.equal(days(at.run(['look', 'hexagon', '--wide']).out).length, 2);
});

test('a word is found in its other forms and a phrase with its words apart, but not inside another word', t => {
  const at = place(t, {
    '2026-10-01': [['The guitar-string wires again.']],
    '2026-10-02': [['Strings like those of a guitar.']],
    '2026-10-03': [['Collapsing the roads was too much.']],
    '2026-10-04': [['A broad roadmap, and nothing on the way.']],
    '2026-10-05': [[`A guitar, ${'and then something else, '.repeat(8)} and a string.`]]
  });
  assert.deepEqual(days(at.run(['look', 'guitar strings']).out), ['2026-10-02', '2026-10-01']);
  assert.deepEqual(days(at.run(['look', 'collapse']).out), ['2026-10-03']);
  const roads = at.run(['look', 'road']).out;
  assert.deepEqual(days(roads), ['2026-10-03']);
  assert.match(roads, /Not taken: roadmap 1/u);
  assert.deepEqual(days(at.run(['look', 'road*']).out), ['2026-10-04', '2026-10-03']);
});

test('of a long message every passage that holds the words is shown, however late it comes', t => {
  const filler = 'Nothing of note stands in this sentence at all. '.repeat(40);
  const at = place(t, { '2026-12-22': [[`Thick wires would help here. ${filler}The layout would then weigh how steady the roads are. ${filler}`]] });
  const { out } = at.run(['look', 'wires', 'layout']);
  assert.match(out, /Thick wires would help here\./u);
  assert.match(out, /weigh how steady the roads are\./u);
  assert.match(out, /\[…\]/u);
  assert.match(out, /part of 4 KB/u);
  assert.ok(out.length < 3_000);
});

test('of many messages none goes missing in silence', t => {
  const many = Array.from({ length: 28 }, (_, index) => `2026-10-${String(index + 1).padStart(2, '0')}`);
  const at = place(t, Object.fromEntries(many.map(day => [day, Array.from({ length: 10 }, (_, n) => [`On ${day} the wires, ${n}. ${'Some more words on it. '.repeat(20)}`])])));
  const { out } = at.run(['look', 'wires']);
  assert.ok(out.length < 30_000, `${out.length}`);
  const shown = days(out);
  const left = Number(/^(\d+) older messages not shown/mu.exec(out)?.[1]);
  assert.equal(shown.length + left, 280);
  assert.deepEqual(shown, [...shown].sort().reverse());
  // The day it names to go on from is the one where it stopped.
  const next = /--until (\S+)\.$/mu.exec(out)?.[1];
  assert.equal(days(at.run(['look', 'wires', '--until', next]).out)[0], next);
  assert.ok(next <= shown.at(-1));
  assert.equal(days(at.run(['look', 'wires', '--whole']).out).length, 280);
});

test('a judgement stays with its message when lines shift, a link is re-pointed or a picture is described', t => {
  const at = place(t, { '2026-10-05': [['![pasted](a.png)\n\nThe [map](old/map.md) looks right.'], ['Continue.'], ['Continue.']] });
  at.judge('looks right', 'screen seen');
  const ids = at.run(['unjudged']).out.match(/^[0-9a-f]{8}(?= · )/gmu);
  assert.equal(new Set(ids).size, 1);
  assert.equal(at.run(['judge'], `${ids[0]} session\n`).status, 0);
  assert.match(at.run(['unjudged']).out, /Every message has been judged/u);
  const before = readFileSync(at.judged, 'utf8');
  assert.match(before, /~2 session$/mu, 'the same words sent twice are kept apart');

  at.write('2026-10-05', [['A message put in before the others.'], ['![The map after the change](b.png)\n\nThe [map](new/map.md)\nlooks right.'], ['Continue.'], ['Continue.']]);
  const waiting = at.run(['unjudged']).out;
  assert.match(waiting, /put in before/u);
  assert.doesNotMatch(waiting, /looks right/u);
  assert.match(at.run(['look', 'map', '--about', 'seen']).out, /· screen seen · /u);

  at.write('2026-10-05', [['The map looks wrong.']]);
  assert.match(at.run(['unjudged']).out, /looks wrong/u, 'other words are another message');
  assert.match(at.run([]).out, /3 judgements match no message/u);
});

test('judge takes all or nothing, and a second judgement replaces the first', t => {
  const at = place(t, { '2026-10-05': [['Draw it round.']] });
  const id = at.id('Draw it');
  for (const bad of [`${id} screen\n${id} colour\n`, '00000000 screen\n', `${id}\n`]) {
    const refused = at.run(['judge'], bad);
    assert.equal(refused.status, 2);
    assert.match(refused.stderr, /Nothing was written/u);
    assert.throws(() => readFileSync(at.judged));
  }
  at.run(['judge'], `${id} session\n`);
  at.run(['judge'], `${id} seen screen\n`);
  assert.match(readFileSync(at.judged, 'utf8'), new RegExp(`\n2026-10-05\n${id} screen seen\n$`, 'u'));
});

test('a sample is the same for the same seed and does not give the subjects away', t => {
  const at = place(t, { '2026-10-05': Array.from({ length: 12 }, (_, n) => [`Message ${n}.`]) });
  at.run(['judge'], at.run(['unjudged']).out.match(/^[0-9a-f]{8}(?= · )/gmu).map(id => `${id} purpose`).join('\n'));
  const first = at.run(['sample', '4', '7']).out;
  const ids = first.match(/^[0-9a-f]{8}/gmu);
  assert.equal(ids.length, 4);
  assert.match(first, /^4 messages drawn by seed 7\./u);
  assert.match(first, /\nEnd of 4 messages drawn by seed 7\.\n$/u);
  assert.equal(at.run(['sample', '4', '7']).out, first);
  assert.notEqual(at.run(['sample', '4', '8']).out, first);
  assert.doesNotMatch(first, /purpose/u);
  assert.deepEqual(at.run(['sample', '4', '7', '--subjects']).out.trim().split('\n'), ids.map(id => `${id} purpose`));
});

test('show gives the message whole with what it answered, what came back, and what was said next', t => {
  const at = place(t, { '2026-10-05': [['Start.', 'Shall the wires part early?'], [`Yes. ${'And more. '.repeat(400)}The end.`, 'Built.'], ['Too early, I think.']] });
  const { out } = at.run(['show', at.id('And more')]);
  const order = ['Shall the wires part early?', 'Yes. And more.', 'The end.', 'Built.', 'Too early, I think.'].map(words => out.indexOf(words));
  assert.ok(order.every((spot, index) => spot > (order[index - 1] ?? 0)), `${order}`);
  assert.equal(at.run(['show', '00000000']).status, 2);
});

test('a question it cannot take is refused, not answered with something else', t => {
  const at = place(t, { '2026-10-05': [['Draw it round.']] });
  for (const args of [['look', '--about', 'colour'], ['look', '--since', 'October'], ['look', '--about'], ['look', '--all'], ['find', 'round'], ['sample', '3']]) {
    const refused = at.run(args);
    assert.equal(refused.status, 2, args.join(' '));
    assert.equal(refused.out, '');
  }
});

test('in this workspace the owner’s request for this program is found under both the project and the session', () => {
  const result = spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), tool, 'look', 'road consistency', '--about', 'screen,session', '--since', '2026-12-24', '--until', '2026-12-24'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^2026-12-24 · [0-9a-f]{8} · screen session /mu);
});
