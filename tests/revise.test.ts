import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { makeBackup, readBackup, restoreBackup, type Backup } from '../src/backup/file';
import { answer, dueNow, firstTime, nextTime } from '../src/revise/plan';
import { openStore } from '../src/store/db';
import { runUpdate } from '../src/sync/update';

const day = (d: number, hour = 0, month = 11) => new Date(2026, month, d, hour).getTime();
const id = (n: number) => `video${String(n).padStart(6, '0')}`;

test('asked the next day, then after 7 and 30 days, and then never again', () => {
  let r = firstTime(id(1), 'Loops repeat', day(1, 23));
  expect(r).toEqual({ id: id(1), line: 'Loops repeat', times: 0, due: day(2), when: day(1, 23) });
  r = answer(r, true, day(2, 9));
  expect(r).toMatchObject({ times: 1, due: day(9), when: day(2, 9) });
  r = answer(r, true, day(12, 9)); // three days late: the days count from the answer
  expect(r).toMatchObject({ times: 2, due: day(42) });
  r = answer(r, true, day(42, 9));
  expect(r).toEqual({ id: id(1), line: 'Loops repeat', times: 3, when: day(42, 9) });
});
test('forgotten: it starts again the next day', () => {
  const r = { id: id(1), line: 'x', times: 2, due: day(5), when: 0 };
  expect(answer(r, false, day(6, 12))).toMatchObject({ times: 0, due: day(7) });
});
test('due from midnight on, the longest waiting first, and known ones never', () => {
  const list = [{ id: 'b', line: 'x', times: 0, due: day(5), when: 2 }, { id: 'a', line: 'x', times: 0, due: day(4), when: 1 }, { id: 'c', line: 'x', times: 0, due: day(6), when: 0 }, { id: 'd', line: 'x', times: 3, when: 0 }];
  expect(dueNow(list, day(5)).map((r) => r.id)).toEqual(['a', 'b']);
  expect(dueNow(list, day(5) - 1).map((r) => r.id)).toEqual(['a']);
});
test('says when it comes back', () => {
  const r = firstTime(id(1), 'x', day(1));
  expect(nextTime(r, day(1, 20))).toBe('It comes back tomorrow.');
  expect(nextTime(answer(r, true, day(2)), day(2, 20))).toBe('It comes back in 7 days.');
  expect(nextTime({ id: 'x', line: 'x', times: 3, when: 0 }, day(2))).toBe('You know this one now. It does not come back.');
});

const note = (n: number, more = {}) => ({ id: `note-${n}` as const, video: id(n), at: 60 * n, text: `Note ${n}`, when: n, ...more });
test('notes and lines are kept, changed and deleted', async () => {
  const s = await openStore('revise-1');
  await s.saveNoteOf(note(1));
  await s.saveNoteOf(note(1, { text: 'New', when: 5 }));
  await s.saveNoteOf(note(2));
  expect(await s.notesOf()).toEqual([note(1, { text: 'New', when: 5 }), note(2)]);
  await s.deleteNoteOf('note-1');
  expect(await s.notesOf()).toEqual([note(2)]);
  const r = firstTime(id(1), 'x', 1);
  await s.saveRevise(r);
  expect(await s.revise()).toEqual([r]);
  await s.deleteRevise(id(1));
  expect(await s.revise()).toEqual([]);
});
test('are in the backup, and the newest change wins', async () => {
  const a = await openStore('revise-2'), b = await openStore('revise-3'), now = day(30);
  await a.saveNoteOf(note(1, { text: 'Changed later', when: 9 }));
  await a.saveNoteOf(note(2, { text: 'Older', when: 1 }));
  await a.saveRevise({ id: id(1), line: 'Older', times: 0, due: day(2), when: 1 });
  await a.saveRevise({ id: id(2), line: 'Known', times: 3, when: 4 });
  await b.saveNoteOf(note(1));
  await b.saveNoteOf(note(2));
  await b.saveRevise({ id: id(1), line: 'Newer', times: 1, due: day(9), when: 2 });
  await restoreBackup(b, readBackup(JSON.stringify(await makeBackup(a, now)), now) as Backup);
  expect(await b.notesOf()).toEqual([note(1, { text: 'Changed later', when: 9 }), note(2)]);
  expect(await b.revise()).toEqual([{ id: id(1), line: 'Newer', times: 1, due: day(9), when: 2 }, { id: id(2), line: 'Known', times: 3, when: 4 }]);
});
test('damaged or strange notes in a file do no harm', () => {
  const now = day(30), read = (o: object) => readBackup(JSON.stringify({ app: 'chuno', version: 1, ...o }), now) as Backup;
  expect(read({})).toMatchObject({ notes: [], revise: [] });
  expect(read({ notes: [note(1), { ...note(2), id: '__proto__' }, { ...note(3), text: ' ' }, { ...note(4), at: 'x' }, { ...note(5), video: 'x' }, { ...note(6), text: 'y'.repeat(900) }, { ...note(7), when: now * 9 }, 3] }).notes)
    .toEqual([note(1), note(6, { text: 'y'.repeat(500) }), note(7, { when: now })]);
  expect(read({ revise: [{ id: id(1), line: 'ok', times: 1, due: now * 9, when: 1, more: 1 }, { id: id(2), line: '', times: 0, due: 1, when: 1 }, { id: id(3), line: 'ok', times: 99, due: 1, when: 1 }, { id: id(4), line: 'ok', times: 1, when: 1 }, { id: 'x', line: 'ok', times: 0, due: 1, when: 1 }] }).revise)
    .toEqual([{ id: id(1), line: 'ok', times: 1, due: day(60), when: 1 }, { id: id(3), line: 'ok', times: 3, when: 1 }, { id: id(4), line: 'ok', times: 1, due: now, when: 1 }]);
});
test('the switch is in the backup', async () => {
  const s = await openStore('revise-4');
  await s.saveSettings({ key: 'k', privacyAt: 1, subjects: ['ai'], langs: ['english'], revise: false });
  expect((readBackup(JSON.stringify(await makeBackup(s, 1)), 1) as Backup).settings.revise).toBe(false);
});
test('the details of videos with notes are asked for again', async () => {
  const s = await openStore('revise-5');
  await s.saveSettings({ key: 'k', privacyAt: 1, subjects: ['ai'], langs: ['english'] });
  await s.saveNoteOf(note(8));
  await s.saveRevise(firstTime(id(9), 'x', 1));
  const asked: string[] = [];
  await runUpdate({ store: s, now: () => day(30), online: () => true, client: { get: async (path: string, p: Record<string, string>) => { if (path === 'videos') asked.push(...p.id!.split(',')); return { items: [] }; } } as never });
  expect(asked).toEqual(expect.arrayContaining([id(8), id(9)]));
});
