const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../lib/today-core.js');

const NOW = Date.parse('2026-03-12T15:00:00Z');
const HOUR = 3600000;
const DAY = 24 * HOUR;

const SAMPLE = `# Monthly Goals
- Ship the new feature
- Exercise 3x per week

# This Week
- Review pull requests
- Prepare presentation
  > Add slides for Q3 metrics
  Goal: Ship the new feature

# Today
- Morning standup
- Fix login bug 2h

# Done
- ~~Update documentation~~ *2h ago*
- ~~Deploy to staging~~ *yesterday*
`;

test('parses the format shown in the README', () => {
  const parsed = core.parseMarkdown(SAMPLE, { now: NOW });
  assert.deepEqual(parsed.monthlyGoals.map((g) => g.text), ['Ship the new feature', 'Exercise 3x per week']);
  assert.deepEqual(parsed.tasks.week.map((t) => t.text), ['Review pull requests', 'Prepare presentation']);
  assert.equal(parsed.tasks.week[1].notes, 'Add slides for Q3 metrics');
  assert.equal(parsed.tasks.week[1].goalId, parsed.monthlyGoals[0].id);
  assert.deepEqual(parsed.tasks.today.map((t) => t.text), ['Morning standup', 'Fix login bug 2h']);
  assert.equal(parsed.tasks.done[0].text, 'Update documentation');
  assert.equal(parsed.tasks.done[0].completedAt, NOW - 2 * HOUR);
  assert.equal(parsed.tasks.done[1].completedAt, NOW - DAY);
  assert.deepEqual(parsed.tasks.someday, []);
});

test('a file written by the app reads back the same', () => {
  const first = core.parseMarkdown(SAMPLE, { now: NOW });
  first.tasks.today[0].links = [first.tasks.week[0].id];
  first.tasks.today[1].snoozedUntil = NOW + DAY;
  first.tasks.someday.push(core.createTask({ text: 'Learn Rust', createdAt: NOW - 3 * DAY }));
  const written = core.stateToMarkdown(first, { now: NOW });
  const second = core.parseMarkdown(written, { now: NOW });
  assert.equal(core.stateToMarkdown(second, { now: NOW }), written);

  assert.equal(second.tasks.today[0].id, first.tasks.today[0].id);
  assert.deepEqual(second.tasks.today[0].links, [first.tasks.week[0].id]);
  assert.equal(second.tasks.today[1].snoozedUntil, NOW + DAY);
  assert.equal(second.tasks.someday[0].createdAt, NOW - 3 * DAY);
  assert.equal(second.tasks.done[0].completedAt, NOW - 2 * HOUR);
});

test('a finished task keeps its goal', () => {
  const state = core.parseMarkdown(SAMPLE, { now: NOW });
  const task = state.tasks.week.pop();
  task.completedAt = NOW;
  state.tasks.done.unshift(task);
  const again = core.parseMarkdown(core.stateToMarkdown(state, { now: NOW }), { now: NOW });
  assert.equal(again.tasks.done[0].text, 'Prepare presentation');
  assert.equal(again.tasks.done[0].goalId, again.monthlyGoals[0].id);
});

test('the exact Completed stamp wins over the rounded "2h ago"', () => {
  const exact = NOW - 2 * HOUR - 17 * 60000;
  const md = `# Done\n- ~~Ship it~~ *2h ago*\n  Completed: ${new Date(exact).toISOString()}\n`;
  assert.equal(core.parseMarkdown(md, { now: NOW }).tasks.done[0].completedAt, exact);
});

test('keeps what the app does not own: front matter and unknown sections', () => {
  const md = `---
tags: [planning]
---

# Monthly Goals
- One goal

# This Week
- A task

# Scratchpad
Some free text I keep in the same file.
- a list that is not a task

# Today

# Done
`;
  const parsed = core.parseMarkdown(md, { now: NOW });
  assert.equal(parsed.preamble, '---\ntags: [planning]\n---');
  assert.match(parsed.extra, /^# Scratchpad\nSome free text/);
  assert.equal(parsed.tasks.week.length, 1);
  assert.equal(parsed.tasks.today.length, 0);

  const written = core.stateToMarkdown(parsed, { now: NOW });
  assert.ok(written.startsWith('---\ntags: [planning]\n---\n\n# Monthly Goals\n'));
  assert.ok(written.includes('# Scratchpad\nSome free text I keep in the same file.\n- a list that is not a task\n'));
  assert.equal(core.stateToMarkdown(core.parseMarkdown(written, { now: NOW }), { now: NOW }), written);
});

test('pasted newlines cannot split a task in two', () => {
  const state = core.parseMarkdown('# Today\n', { now: NOW });
  state.tasks.today.push(core.createTask({ text: 'one\n- two', notes: 'a\nb', createdAt: NOW }));
  const again = core.parseMarkdown(core.stateToMarkdown(state, { now: NOW }), { now: NOW });
  assert.equal(again.tasks.today.length, 1);
  assert.equal(again.tasks.today[0].text, 'one - two');
  assert.equal(again.tasks.today[0].notes, 'a b');
});

test('reads Windows line endings and an empty file', () => {
  const parsed = core.parseMarkdown('# Today\r\n- A task\r\n  > note\r\n', { now: NOW });
  assert.equal(parsed.tasks.today[0].text, 'A task');
  assert.equal(parsed.tasks.today[0].notes, 'note');
  assert.deepEqual(core.parseMarkdown('', { now: NOW }).tasks.today, []);
});

test('time estimates', () => {
  assert.deepEqual(core.parseEstimate('Fix login bug 2h'), { text: 'Fix login bug', minutes: 120 });
  assert.deepEqual(core.parseEstimate('Write tests 30m'), { text: 'Write tests', minutes: 30 });
  assert.deepEqual(core.parseEstimate('Plan launch 1h30m'), { text: 'Plan launch', minutes: 90 });
  assert.deepEqual(core.parseEstimate('Review 1.5h'), { text: 'Review', minutes: 90 });
  assert.equal(core.parseEstimate('Morning standup'), null);
  assert.equal(core.parseEstimate('2h'), null);
  assert.equal(core.parseEstimate('Buy a 30m cable today'), null);
  assert.equal(core.parseEstimate('Upgrade to v2h'), null);
  assert.equal(core.formatMinutes(150), '2h 30m');
  assert.equal(core.formatMinutes(120), '2h');
  assert.equal(core.formatMinutes(45), '45m');
  assert.equal(
    core.sumEstimates([{ text: 'a 2h' }, { text: 'b 30m' }, { text: 'c' }, { text: 'd 1h', snoozedUntil: NOW }]),
    150
  );
});

test('fuzzy search', () => {
  assert.ok(core.fuzzyScore('login', 'Fix login bug') > 0);
  assert.ok(core.fuzzyScore('flb', 'Fix login bug') > 0);
  assert.ok(core.fuzzyScore('prs', 'Review pull requests') > 0);
  assert.equal(core.fuzzyScore('xyz', 'Fix login bug'), null);
  assert.equal(core.fuzzyScore('', 'Fix login bug'), null);
  assert.ok(core.fuzzyScore('login', 'Fix login bug') > core.fuzzyScore('lgn', 'Fix login bug'));
  assert.ok(core.fuzzyScore('flb', 'Fix login bug') > core.fuzzyScore('flb', 'baffle a lamb'));
});

test('only Done tasks older than a week are filed', () => {
  const done = [
    { text: 'new', completedAt: NOW - DAY },
    { text: 'old', completedAt: NOW - 8 * DAY },
    { text: 'undated', completedAt: null }
  ];
  const { keep, archive } = core.splitArchivable(done, NOW);
  assert.deepEqual(keep.map((t) => t.text), ['new', 'undated']);
  assert.deepEqual(archive.map((t) => t.text), ['old']);
});

test('the archive is a log by day, newest first, and nothing is lost', () => {
  const goals = [{ id: 'g1', text: 'Ship the new feature' }];
  const day = (iso) => new Date(iso + 'T12:00:00').getTime();
  let file = core.appendToArchive('', [
    { text: 'Deploy to staging', completedAt: day('2026-03-02'), notes: 'went fine', goalId: 'g1' },
    { text: 'Update docs', completedAt: day('2026-03-03') }
  ], { now: NOW, goals });

  assert.equal(file, `# Archive

## 2026-03-03
- Update docs

## 2026-03-02
- Deploy to staging
  > went fine
  Goal: Ship the new feature
`);

  file = core.appendToArchive(file, [
    { text: 'Second thing that day', completedAt: day('2026-03-03') },
    { text: 'Later work', completedAt: day('2026-03-09') }
  ], { now: NOW, goals });

  assert.equal(file, `# Archive

## 2026-03-09
- Later work

## 2026-03-03
- Second thing that day
- Update docs

## 2026-03-02
- Deploy to staging
  > went fine
  Goal: Ship the new feature
`);

  assert.equal(core.appendToArchive(file, [], { now: NOW }), file);
});
