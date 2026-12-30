import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { makeBackup, readBackup, restoreBackup, type Backup } from '../src/backup/file';
import { PRACTICE } from '../src/catalog/practice';
import { SUBJECTS } from '../src/catalog/subjects';
import { inWeek, weekAt } from '../src/history/week';
import { makePlan } from '../src/plan/build';
import { openStore } from '../src/store/db';

const min = (n: number) => n * 60;
const c = (id: string, left: number, from = 0) => ({ id, left: min(left), from });

test('every ready-made step has a task, and no task is left over', () => {
  const ids = SUBJECTS.flatMap((s) => s.steps.map((x) => x.id));
  expect(new Set(ids).size).toBe(ids.length);
  expect(Object.keys(PRACTICE).sort()).toEqual([...ids].sort());
  for (const t of Object.values(PRACTICE)) { expect(t.length).toBeGreaterThan(40); expect(t.length).toBeLessThan(150); expect(t).toMatch(/\.$/); }
});

test('the first lesson, and then what still fits, in the order of the feed', () => {
  expect(makePlan(30, [c('a', 12), c('b', 25), c('c', 8), c('d', 9), c('e', 1)], [])).toEqual({ minutes: 30, revise: [], items: [{ id: 'a', from: 0, part: min(12) }, { id: 'c', from: 0, part: min(8) }, { id: 'd', from: 0, part: min(9) }, { id: 'e', from: 0, part: min(1) }] });
});
test('a lesson that is too long is planned in part, and nothing after it', () => {
  expect(makePlan(30, [c('a', 90, 720), c('b', 5)], []).items).toEqual([{ id: 'a', from: 720, part: min(30) }]);
});
test('time that is left over goes to a part of the next lesson, from 10 minutes on', () => {
  expect(makePlan(90, [c('a', 60), c('b', 70, 300), c('d', 80)], []).items).toEqual([{ id: 'a', from: 0, part: min(60) }, { id: 'b', from: 300, part: min(30) }]);
  expect(makePlan(60, [c('a', 51), c('b', 70)], []).items.map((i) => i.id)).toEqual(['a']);
});
test('a little too long is still whole', () => expect(makePlan(30, [c('a', 33)], []).items).toEqual([{ id: 'a', from: 0, part: min(33) }]));
test('revising comes first and takes at most a third', () => {
  const p = makePlan(15, [c('a', 9), c('b', 3)], ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7']);
  expect(p.revise).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
  expect(p.items.map((i) => i.id)).toEqual(['a']);
});
test('at most 4 videos, and none when there is nothing', () => {
  expect(makePlan(90, Array.from({ length: 9 }, (_, i) => c(`v${i}`, 5)), []).items).toHaveLength(4);
  expect(makePlan(30, [], [])).toEqual({ minutes: 30, revise: [], items: [] });
});

const day = (d: number, h = 0, m = 11, y = 2026) => new Date(y, m, d, h).getTime();
test('a week goes from Monday to Sunday', () => {
  expect(weekAt(day(31, 12), 0)).toEqual({ from: day(28), to: day(4, 0, 0, 2027), name: '28 December to 3 January' });
  expect(weekAt(day(28), 0).from).toBe(day(28));
  expect(weekAt(day(27, 23), 0).from).toBe(day(21));
  expect(weekAt(day(31), 1)).toMatchObject({ from: day(21), to: day(28), name: '21 to 27 December' });
});
test('what was finished in a week, by day, oldest first', () => {
  const w = weekAt(day(31), 0), list = [{ id: 'a', when: 1, doneAt: day(30, 9) }, { id: 'b', when: day(29) }, { id: 'c', when: 1, doneAt: day(28, 1) }, { id: 'd', when: 1, doneAt: day(27, 23) }, { id: 'e', when: 1, doneAt: day(30, 8) }];
  expect(inWeek(list, w).map((x) => x.id)).toEqual(['c', 'e', 'a']);
});

test('practice and today\'s plan are kept; only practice is in the backup', async () => {
  const a = await openStore('plan-1'), b = await openStore('plan-2');
  await a.savePractice({ id: 'ai|tools', doneAt: 5, when: 5 });
  await a.savePractice({ id: 'ai|understand', text: 'Mine', when: 3 });
  await b.savePractice({ id: 'ai|tools', text: 'Newer', when: 9 });
  await a.savePlan({ id: 'today', day: 'x', minutes: 30, revise: [], items: [{ id: 'v', from: 0, part: 60 }] });
  expect((await a.plan())!.minutes).toBe(30);
  const file = JSON.parse(JSON.stringify(await makeBackup(a, 10)));
  expect(file.plan).toBeUndefined();
  await restoreBackup(b, readBackup(JSON.stringify(file), 10) as Backup);
  expect(await b.practice()).toEqual([{ id: 'ai|tools', text: 'Newer', when: 9 }, { id: 'ai|understand', text: 'Mine', when: 3 }]);
  await a.forgetPlan();
  expect(await a.plan()).toBeNull();
});
test('damaged practice in a file does no harm', () => {
  const read = (practice: unknown) => (readBackup(JSON.stringify({ app: 'chuno', version: 1, practice }), 10) as Backup).practice;
  expect(read(undefined)).toEqual([]);
  expect(read([{ id: 'ai|tools', text: 'y'.repeat(900), when: 1 }, { id: 'cooking|x', when: 1 }, { id: 'ai', when: 1 }, { id: 'ai|tools2', when: 'x' }, { id: 'ai|grow', doneAt: 99 * 86_400_000, when: 1 }])).toEqual([{ id: 'ai|tools', text: 'y'.repeat(500), when: 1 }, { id: 'ai|grow', doneAt: 10, when: 1 }]);
});
