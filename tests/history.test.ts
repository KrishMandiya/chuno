import 'fake-indexeddb/auto';
import { openDB } from 'idb';
import { expect, test } from 'vitest';
import { makeBackup, readBackup, restoreBackup } from '../src/backup/file';
import { byDay } from '../src/history/build';
import { openStore } from '../src/store/db';
import { runUpdate } from '../src/sync/update';
import { video } from './helpers';

const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
const NOW = at(30, 18);
const id = (n: number) => `video${String(n).padStart(6, '0')}`;

test('groups by day, newest first', () => {
  const groups = byDay([{ id: 'a', when: at(30, 9) }, { id: 'b', when: at(30, 17) }, { id: 'c', when: at(29, 23) }, { id: 'd', when: at(28) }, { id: 'e', when: new Date(2025, 11, 28).getTime() }], [], NOW);
  expect(groups.map((g) => [g.name, g.list.map((w) => w.id)])).toEqual([['Today', ['b', 'a']], ['Yesterday', ['c']], ['Monday, 28 December', ['d']], ['Sunday, 28 December 2025', ['e']]]);
});
test('yesterday is the day before, also when a month starts', () => {
  const now = new Date(2027, 0, 1, 0, 5).getTime();
  expect(byDay([{ id: 'a', when: new Date(2026, 11, 31, 23, 59).getTime() }], [], now)[0]!.name).toBe('Yesterday');
});
test('videos without a day come last, the one finished last on top', () => {
  const groups = byDay([{ id: 'a', when: 0 }, { id: 'b', when: 0 }, { id: 'c', when: at(30) }], ['a', 'b'], NOW);
  expect(groups.map((g) => [g.name, g.list.map((w) => w.id)])).toEqual([['Today', ['c']], ['Earlier', ['b', 'a']]]);
});

test('is kept, replaced, removed and cleared', async () => {
  const s = await openStore('history-1');
  await s.saveWatched({ id: 'a', when: 1 });
  await s.saveWatched({ id: 'a', when: 2, doneAt: 2 });
  await s.saveWatched({ id: 'b', when: 3 });
  expect(await s.history()).toEqual([{ id: 'a', when: 2, doneAt: 2 }, { id: 'b', when: 3 }]);
  await s.forgetWatched('a');
  expect(await s.history()).toEqual([{ id: 'b', when: 3 }]);
  await s.clearHistory();
  expect(await s.history()).toEqual([]);
});
test('starts with what is known from before, without Shorts', async () => {
  const old = await openDB('history-2', 8, { upgrade(d) { d.createObjectStore('paths', { keyPath: 'subject' }); for (const t of ['videos', 'places', 'saved']) d.createObjectStore(t, { keyPath: 'id' }); } });
  for (const v of [video({ id: 'done' }), video({ id: 'both' }), video({ id: 'short', seconds: 60 }), video({ id: 'started' })]) await old.put('videos', v);
  await old.put('paths', { subject: 'ai', stepId: 'x', done: ['done', 'short', 'both', 'unknown'], easy: false });
  await old.put('paths', { subject: 'content', stepId: 'x', done: ['done'], easy: false });
  await old.put('places', { id: 'started', at: 60, when: 5 });
  await old.put('places', { id: 'both', at: 60, when: 7 });
  await old.put('saved', { id: 'mine', when: 1 });
  old.close();
  const s = await openStore('history-2');
  expect(await s.history()).toEqual([{ id: 'both', when: 7 }, { id: 'done', when: 0 }, { id: 'started', when: 5 }]);
  expect(await s.saved()).toEqual([{ id: 'mine', when: 1 }]);
  await s.clearHistory();
  expect(await (await openStore('history-2')).history()).toEqual([]); // only once
});

test('is in the backup, and the newest day wins', async () => {
  const a = await openStore('history-3'), b = await openStore('history-4');
  await a.saveWatched({ id: id(1), when: at(20), doneAt: at(20) });
  await a.saveWatched({ id: id(2), when: at(29) });
  await b.saveWatched({ id: id(1), when: at(25) });
  await b.saveWatched({ id: id(2), when: at(10) });
  await b.saveWatched({ id: id(3), when: 0 });
  await restoreBackup(b, readBackup(JSON.stringify(await makeBackup(a, NOW)), NOW) as Exclude<ReturnType<typeof readBackup>, string>);
  expect(await b.history()).toEqual([{ id: id(1), when: at(25), doneAt: at(20) }, { id: id(2), when: at(29) }, { id: id(3), when: 0 }]);
});
test('a damaged or strange history in a file does no harm', () => {
  const read = (history: unknown) => { const b = readBackup(JSON.stringify({ app: 'chuno', version: 1, history }), NOW); return typeof b === 'string' ? b : b.history; };
  expect(read(undefined)).toEqual([]);
  expect(read([{ id: '<script>', when: 1 }, { id: id(1), when: 'x' }, { id: id(2), when: -1 }, { id: id(3), when: 1, doneAt: 'x', more: 1 }, 7])).toEqual([{ id: id(3), when: 1 }]);
  expect(read([{ id: id(1), when: NOW * 5, doneAt: NOW * 5 }])).toEqual([{ id: id(1), when: NOW, doneAt: NOW }]);
  const many = read(Array.from({ length: 20_010 }, (_, i) => ({ id: id(i), when: i })));
  expect(many).toHaveLength(20_000);
  expect(many).toContainEqual({ id: id(20_009), when: 20_009 });
});

test('after 30 days without the app, the details of watched videos are asked for again', async () => {
  const s = await openStore('history-5');
  await s.saveSettings({ key: 'k', privacyAt: 1, subjects: ['ai'], langs: ['english'] });
  await s.saveWatched({ id: id(9), when: 1 });
  const asked: string[] = [];
  await runUpdate({ store: s, now: () => NOW, online: () => true, client: { get: async (path: string, p: Record<string, string>) => { if (path === 'videos') asked.push(...p.id!.split(',')); return { items: [] }; } } as never });
  expect(asked).toContain(id(9));
});
