import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { COURSES } from '../src/catalog/playlists';
import { makeBackup, readBackup, restoreBackup, type Backup } from '../src/backup/file';
import { openStore, type Store } from '../src/store/db';
import { runUpdate } from '../src/sync/update';
import type { Client } from '../src/youtube/client';
import { video } from './helpers';

const NOW = Date.parse('2026-12-25T12:00:00Z'), V = (n: number) => `video${String(n).padStart(6, '0')}`;
const settings = { key: 'AIza-secret', privacyAt: 1, subjects: ['ai' as const], langs: ['hinglish' as const], shorts: false, remind: false, hidden: ['PLx'] };
let phone: Store, laptop: Store, n = 0;
beforeEach(async () => { n++; phone = await openStore(`phone-${n}`); laptop = await openStore(`laptop-${n}`); await phone.saveSettings(settings); await laptop.saveSettings({ key: 'laptop-key', privacyAt: 2, subjects: ['content'], langs: ['english'] }); });
const file = async (s = phone) => JSON.stringify(await makeBackup(s, NOW));
const read = (text: string) => { const b = readBackup(text); if (typeof b === 'string') throw new Error(b); return b; };
const move = async () => restoreBackup(laptop, read(await file()));

test('everything a person made moves to another device', async () => {
  await phone.savePath({ subject: 'ai', stepId: 'tools', done: [V(1)], easy: true });
  await phone.savePlace({ id: V(2), at: 60, when: 5 });
  await phone.save(V(3), 7);
  await phone.remove(V(4));
  await phone.saveCourse({ id: 'own-1', name: 'Python', ids: [V(5), V(6)], madeAt: 1 });
  await phone.saveTopic({ id: 'ai hooks', text: 'hooks', words: 'AI hooks', subjects: ['ai'], addedAt: 3 });
  await phone.saveFound({ id: V(5), subject: 'ai', lang: 'english' });
  await move();
  expect(await laptop.paths()).toEqual(await phone.paths());
  expect(await laptop.places()).toEqual(await phone.places());
  expect(await laptop.saved()).toEqual(await phone.saved());
  expect(await laptop.removed()).toEqual(new Set([V(4)]));
  expect(await laptop.courses()).toEqual(await phone.courses());
  expect(await laptop.topics()).toEqual(await phone.topics());
  expect(await laptop.found()).toEqual(await phone.found());
  expect(await laptop.settings()).toEqual({ ...settings, key: 'laptop-key', privacyAt: 2 });
});
test('the key and the words of YouTube are never in the file', async () => {
  await phone.putVideos([video({ id: V(1), title: 'A title from YouTube' })]);
  await phone.saveSearch({ key: 'k', date: 'd', ids: [V(1)], videos: [] });
  const text = await file();
  expect(text).not.toContain('secret');
  expect(text).not.toContain('"key"');
  expect(text).not.toContain('A title from YouTube');
});
test('restoring deletes nothing, and the further one wins', async () => {
  await phone.savePath({ subject: 'ai', stepId: 'tools', done: [V(1), V(2)], easy: false });
  await laptop.savePath({ subject: 'ai', stepId: 'prompting', done: [V(2), V(3)], easy: true });
  await phone.savePath({ subject: 'content', stepId: 'start', done: [], easy: false });
  await laptop.savePath({ subject: 'content', stepId: 'end', done: [V(9)], easy: false });
  await phone.savePlace({ id: V(4), at: 10, when: 1 });
  await laptop.savePlace({ id: V(4), at: 99, when: 2 });
  await phone.saveCourse({ id: 'own-1', name: 'New name', ids: [V(3), V(1)], madeAt: 1 });
  await laptop.saveCourse({ id: 'own-1', name: 'Old name', ids: [V(1), V(2), V(3)], madeAt: 1 });
  await laptop.saveCourse({ id: 'own-2', name: 'Only here', ids: [], madeAt: 2 });
  await move();
  const paths = Object.fromEntries((await laptop.paths()).map((p) => [p.subject, p]));
  expect(paths.ai).toMatchObject({ stepId: 'tools' });
  expect([...paths.ai!.done].sort()).toEqual([V(1), V(2), V(3)]);
  expect(paths.content).toMatchObject({ stepId: 'end', done: [V(9)] });
  expect(await laptop.places()).toEqual([{ id: V(4), at: 99, when: 2 }]);
  expect(await laptop.courses()).toEqual([{ id: 'own-2', name: 'Only here', ids: [], madeAt: 2 }, { id: 'own-1', name: 'New name', ids: [V(3), V(1), V(2)], madeAt: 1 }]);
});
test('restoring twice changes nothing more', async () => {
  await phone.savePath({ subject: 'ai', stepId: 'tools', done: [V(1)], easy: false });
  await phone.saveCourse({ id: 'own-1', name: 'Python', ids: [V(5)], madeAt: 1 });
  await move();
  const once = await file(laptop);
  await move();
  expect(await file(laptop)).toBe(once);
});
test.each([['', 'other'], ['hello', 'other'], ['null', 'other'], ['[]', 'other'], ['{"app":"else"}', 'other'], ['{"app":"chuno","version":2}', 'newer'], ['{"app":"chuno"}', 'other']])('not a backup: %s', (text, why) => { expect(readBackup(text)).toBe(why); });
test('broken or strange parts are left out, and the rest is used', () => {
  const b = read(JSON.stringify({
    app: 'chuno', version: 1, madeAt: NOW,
    paths: [{ subject: 'ai', stepId: 'nowhere', done: [V(1), 5, '<script>'], easy: 'yes' }, { subject: 'cooking', stepId: 'x', done: [] }, null],
    places: [{ id: V(1), at: -5, when: 1 }, { id: V(2), at: 5, when: 1, extra: 'x' }, { id: V(3), at: null, when: 1 }],
    saved: 'all', removed: [V(1), {}], topics: [{ id: 'x' }], found: [{ id: V(1), subject: 'ai', lang: 'french' }],
    courses: [{ id: 'own-1', name: `  ${'x'.repeat(200)}`, ids: [V(1), V(1), 'bad'], madeAt: 1 }, { id: 'PL1', name: 'No', ids: [], madeAt: 1 }, { id: 'own-2', name: ' ', ids: [], madeAt: 1 }],
    settings: { key: 'stolen', subjects: ['cooking'], langs: ['english'], shorts: 'no', remind: 'no' },
  }));
  expect(b.paths).toEqual([{ subject: 'ai', stepId: 'understand', done: [V(1)], easy: false }]);
  expect(b.places).toEqual([{ id: V(2), at: 5, when: 1 }]);
  expect([b.saved, b.removed, b.topics, b.found]).toEqual([[], [V(1)], [], []]);
  expect(b.courses).toEqual([{ id: 'own-1', name: 'x'.repeat(60), ids: [V(1)], madeAt: 1 }]);
  expect(b.settings).toEqual({ langs: ['english'] });
});
test('when saving fails, nothing at all has changed', async () => {
  const b = read(await file());
  await laptop.saveCourse({ id: 'own-1', name: 'Mine', ids: [], madeAt: 1 });
  const broken = { ...b, courses: [{ id: 'own-1', name: 'Other', ids: [], madeAt: 1 }], found: [{ subject: 'ai' }] } as unknown as Backup;
  await expect(restoreBackup(laptop, broken)).rejects.toBeTruthy();
  expect((await laptop.courses())[0]!.name).toBe('Mine');
  expect((await laptop.settings())!.subjects).toEqual(['content']);
});
test('after restoring, only the videos that are missing here are asked for', async () => {
  const have = video({ id: V(2), fetchedAt: NOW, found: true });
  await laptop.putVideos([have]);
  await laptop.saveCourse({ id: 'own-1', name: 'Python', ids: [V(1), V(2)], madeAt: 1 });
  await laptop.saveFound({ id: V(1), subject: 'ai', lang: 'english' });
  for (const c of CHANNELS) await laptop.saveChannelState({ id: c.id, pages: 4, next: null, updatedAt: NOW });
  for (const c of COURSES) await laptop.savePlaylist({ id: c.id, ids: [], fetchedAt: NOW });
  const { pickedIds } = await import('../src/catalog/subjects');
  await laptop.putVideos(pickedIds().map((id) => video({ id, picked: true, fetchedAt: NOW })));
  const asked: string[] = [];
  const get: Client['get'] = async (_path, p) => { asked.push(p.id!); return { items: p.id!.split(',').map((id) => ({ id, snippet: { title: 'Back again', channelId: 'UCpy', channelTitle: 'T', publishedAt: '2026-01-01T00:00:00Z' }, contentDetails: { duration: 'PT9M' }, status: { privacyStatus: 'public', embeddable: true } })) }; };
  const run = (missing: boolean) => runUpdate({ store: laptop, client: { get }, now: () => NOW, online: () => true, missing });
  expect(await run(false)).toBe('fresh');
  expect(await run(true)).toBe('updated');
  expect(asked).toEqual([V(1)]);
  expect((await laptop.videos()).find((v) => v.id === V(1))!.title).toBe('Back again');
});

test('covered lessons are in the backup, and only real ones are read', async () => {
  const a = await openStore('backup-covered-1'), b = await openStore('backup-covered-2');
  await a.savePath({ subject: 'ai', stepId: 'understand', done: [V(1), V(2)], easy: false, covered: { [V(1)]: V(2) } });
  await b.savePath({ subject: 'ai', stepId: 'understand', done: [V(3), V(4)], easy: false, covered: { [V(3)]: V(4) } });
  await restoreBackup(b, readBackup(JSON.stringify(await makeBackup(a, 1)), 1) as Backup);
  expect((await b.paths())[0]!.covered).toEqual({ [V(1)]: V(2), [V(3)]: V(4) });
  const read = (covered: unknown) => (readBackup(JSON.stringify({ app: 'chuno', version: 1, paths: [{ subject: 'ai', stepId: 'understand', done: [V(1)], easy: false, covered }] }), 1) as Backup).paths[0]!.covered;
  expect(read({ [V(1)]: V(2), [V(5)]: V(2), x: V(2) })).toEqual({ [V(1)]: V(2) });
  for (const bad of ['x', [V(1)], { [V(1)]: '<b>' }, null]) expect(read(bad)).toBeUndefined();
});
