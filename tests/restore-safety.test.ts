import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { readBackup, replacedBy, restoreBackup, type Backup } from '../src/backup/file';
import { CHANNELS } from '../src/catalog/channels';
import { subject } from '../src/catalog/subjects';
import { createPlaces } from '../src/player/place';
import { openStore } from '../src/store/db';
import { freeId } from '../src/store/ids';
import { knowSubjects } from '../src/subjects/edit';
import { toSubject } from '../src/subjects/own';
import { runUpdate } from '../src/sync/update';
import type { OwnSubject } from '../src/types';
import type { Client } from '../src/youtube/client';

/* A backup can come from somebody else, or be damaged. It may never lock a person out, use up their searches, or lose what they made. */
const NOW = Date.parse('2026-12-25T12:00:00Z'), DAY = 86_400_000;
const V = (n: number) => `v${String(n).padStart(10, '0')}`, many = (n: number, from = 0) => Array.from({ length: n }, (_, i) => V(from + i));
const read = (o: object) => { const b = readBackup(JSON.stringify({ app: 'chuno', version: 1, ...o }), NOW); if (typeof b === 'string') throw new Error(b); return b as Backup; };
const java: OwnSubject = { id: 'my-1', name: 'Java', teachers: [], steps: ['Loops', 'Constructor', '__proto__', 'toString'], madeAt: 1 };
const teachers = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `UCx${i}`, lang: 'english' }));
let n = 0;
const fresh = async () => { const s = await openStore(`safe-${++n}`); await s.saveSettings({ key: 'k', privacyAt: 1, subjects: ['ai'], langs: ['english'] }); return s; };

test('a step can have any name, also a word that JavaScript uses itself', () => {
  const s = toSubject({ ...java, more: { loops: [V(1)] }, mains: { loops: [V(2)] } });
  expect(s.steps.map((x) => [x.main, x.more])).toEqual([[[V(2)], [V(1)]], [[], []], [[], []], [[], []]]);
  expect(s.steps.map((x) => x.chosen === true)).toEqual([true, false, false, false]);
  const named = JSON.parse(`{"constructor":["${V(3)}"]}`) as Record<string, string[]>;
  expect(toSubject({ ...java, more: named }).steps[1]!.more).toEqual([V(3)]);
  expect(() => knowSubjects([{ ...java, more: { loops: [V(1)] } }], [])).not.toThrow();
});

test('no list in a file can be endless', () => {
  const b = read({
    mine: Array.from({ length: 120 }, (_, i) => ({ ...java, id: `my-${i}`, teachers: teachers(50), mains: { loops: many(600) }, more: { loops: many(600) } })),
    edits: [{ id: 'ai', steps: [{ id: 'understand', main: many(5000) }, { id: 'new-1', name: 'Mine', more: many(5000) }] }],
    courses: Array.from({ length: 1000 }, (_, i) => ({ id: `own-${i}`, name: 'x', ids: i ? [] : many(5000), madeAt: i ? 1 : 2 })),
    channels: [...teachers(100).map((t) => ({ ...t, choice: 'trusted', subjects: ['ai'], at: 1 })), ...teachers(3000).map((t) => ({ ...t, id: `UCh${t.id}`, choice: 'hidden', subjects: ['ai'], at: 1 }))],
    places: many(9000).map((id) => ({ id, at: 1, when: 1 })), saved: many(9000).map((id) => ({ id, when: 1 })),
  });
  expect(b.mine).toHaveLength(100);
  expect(b.mine[0]!.teachers).toHaveLength(8);
  expect([b.mine[0]!.mains!.loops!.length, b.mine[0]!.more!.loops!.length]).toEqual([500, 500]);
  expect([b.edits[0]!.steps![0]!.main!.length, b.edits[0]!.steps![1]!.more!.length]).toEqual([500, 500]);
  expect([b.courses.length, b.courses.find((c) => c.id === 'own-0')!.ids.length]).toEqual([200, 1000]);
  expect(b.channels.filter((c) => c.choice === 'trusted')).toHaveLength(30);
  expect(b.channels.filter((c) => c.choice === 'hidden')).toHaveLength(1000);
  expect([b.places.length, b.saved.length]).toEqual([5000, 5000]);
  expect(b.cut).toBe(true);
});
test('a big but real backup is not cut', () => {
  const b = read({ courses: Array.from({ length: 60 }, (_, i) => ({ id: `own-${i}`, name: 'x', ids: many(400, i * 400), madeAt: 1 })), paths: [{ subject: 'ai', stepId: 'tools', done: many(20_000), easy: false }], removed: many(5000) });
  expect(b.cut).toBeUndefined();
  expect(b.courses.reduce((sum, c) => sum + c.ids.length, 0)).toBe(24_000);
  expect(b.paths[0]!.done).toHaveLength(20_000);
});
test('when a list is cut, the newest stay', () => {
  const b = read({ courses: Array.from({ length: 201 }, (_, i) => ({ id: `own-${i}`, name: 'x', ids: [], madeAt: 1000 - i })), channels: teachers(31).map((t, i) => ({ ...t, choice: 'trusted', subjects: ['ai'], at: 1000 - i })) });
  expect([b.courses.some((c) => c.id === 'own-0'), b.courses.some((c) => c.id === 'own-200')]).toEqual([true, false]);
  expect([b.channels.some((c) => c.id === 'UCx0'), b.channels.some((c) => c.id === 'UCx30')]).toEqual([true, false]);
});
test('only teachers of a subject can be taken out of it', () => {
  const real = CHANNELS.find((c) => c.subjects.includes('ai'))!.id;
  expect(read({ edits: [{ id: 'ai', without: [real, ...teachers(5000).map((t) => t.id)] }] }).edits).toEqual([{ id: 'ai', without: [real] }]);
});
test('a change that changes nothing does not replace the changes of the person', () => { expect(read({ edits: [{ id: 'ai' }] }).edits).toEqual([]); });

test('a time in the future becomes now', () => {
  const b = read({
    madeAt: 1e300, mine: [{ ...java, madeAt: 1e300 }], courses: [{ id: 'own-1', name: 'x', ids: [], madeAt: 2 ** 53 }], places: [{ id: V(1), at: 5, when: NOW + 9 * DAY }], saved: [{ id: V(1), when: 1e300 }],
    channels: [{ id: 'UCa', choice: 'trusted', subjects: ['ai'], lang: 'english', at: 1e300 }], topics: [{ id: 'a', text: 'a', words: 'a', subjects: ['ai'], addedAt: 1e300 }],
  });
  expect([b.madeAt, b.mine[0]!.madeAt, b.courses[0]!.madeAt, b.places[0]!.when, b.saved[0]!.when, b.channels[0]!.at, b.topics[0]!.addedAt]).toEqual(Array(7).fill(NOW));
  expect(read({ courses: [{ id: 'own-1', name: 'x', ids: [], madeAt: 5 }, { id: `own-${'9'.repeat(40)}`, name: 'x', ids: [], madeAt: 5 }] }).courses.map((c) => c.id)).toEqual(['own-1']);
});
test('a new ID is never one that is in use', () => {
  expect(freeId('own-', 5, [])).toBe('own-5');
  expect(freeId('own-', 5, ['own-5', 'own-6', 'own-9999999999999999'])).toBe('own-7');
});

test('restoring keeps to the limits together with what is here, and what is here comes first', async () => {
  const s = await fresh(), trust = (id: string) => ({ id, choice: 'trusted' as const, subjects: ['ai' as const], lang: 'english' as const, at: 1 });
  await s.saveChoice(trust('UCmine'));
  await s.saveSubject({ ...java, teachers: [{ id: 'UCmine', lang: 'english' }] });
  await restoreBackup(s, read({ mine: [{ ...java, teachers: teachers(8) }], channels: teachers(30).map((t) => trust(t.id)) }));
  const trusted = (await s.choices()).map((c) => c.id), own = (await s.subjects())[0]!.teachers.map((t) => t.id);
  expect([trusted.length, trusted.includes('UCmine')]).toEqual([30, true]);
  expect([own.length, own.includes('UCmine')]).toEqual([8, true]);
});
test('what a file replaces is known before anything changes', async () => {
  const s = await fresh();
  await s.saveEdit({ id: 'ai', name: 'My AI' });
  await s.saveSubject(java);
  expect(await replacedBy(s, read({ edits: [{ id: 'ai', name: 'Other' }], mine: [{ ...java, steps: ['Else'] }], settings: { subjects: ['content'] } }))).toEqual({ subjects: ['Java', 'My AI'], settings: true });
  expect(await replacedBy(s, read({ edits: [{ id: 'ai', name: 'My AI' }, { id: 'content', name: 'New' }], mine: [java], settings: { subjects: ['ai'], langs: ['english'] } }))).toEqual({ subjects: [], settings: false });
});
test('when restoring fails, the app still knows the subjects that are really here', async () => {
  const s = await fresh();
  knowSubjects([], [{ id: 'ai', name: 'My AI' }]);
  await s.saveEdit({ id: 'ai', name: 'My AI' });
  await expect(restoreBackup(s, { ...read({ edits: [{ id: 'ai', name: 'Other' }] }), found: [{ subject: 'ai' }] } as unknown as Backup)).rejects.toBeTruthy();
  expect(subject('ai').name).toBe('My AI');
});

/** A YouTube that knows no video at all. */
const emptyYouTube = () => {
  const asked: string[] = [], pages = { count: 0 };
  const get: Client['get'] = async (path, p) => {
    if (path === 'videos') { asked.push(...p.id!.split(',')); return { items: [] }; }
    if (path === 'channels') return { items: p.id!.split(',').map((id) => ({ id, contentDetails: { relatedPlaylists: { uploads: `UU${id.slice(2)}` } } })) };
    pages.count++;
    return { items: [] };
  };
  return { asked, pages, get };
};
test('videos that YouTube does not know cost little, and never stop the rest of an update', async () => {
  const s = await fresh();
  for (let i = 0; i < 12; i++) await s.saveCourse({ id: `own-${i}`, name: 'x', ids: many(1000, i * 1000), madeAt: i });
  let time = NOW;
  const run = async () => { const yt = emptyYouTube(); expect(await runUpdate({ store: s, client: yt, now: () => time, online: () => true })).toBe('updated'); return yt; };
  const first = await run();
  expect(first.asked.length).toBeLessThanOrEqual(5000);
  expect(first.pages.count).toBeGreaterThan(5);
  time += 13 * 3_600_000;
  const second = await run(), ours = new Set(many(12_000)), before = new Set(first.asked);
  expect(second.asked.length).toBeLessThanOrEqual(5000);
  expect(second.asked.filter((id) => ours.has(id) && before.has(id))).toEqual([]); // the others get their turn
});
test('Stop trusting also holds while an update is running', async () => {
  const s = await fresh(), id = 'UCstranger';
  await s.saveChoice({ id, choice: 'trusted', subjects: ['ai'], lang: 'english', at: 1 });
  let read = 0;
  const get: Client['get'] = async (path, p) => {
    if (path === 'channels') return { items: p.id!.split(',').map((x) => ({ id: x, contentDetails: { relatedPlaylists: { uploads: `UU${x.slice(2)}` } } })) };
    if (path === 'playlistItems') {
      if (p.playlistId !== 'UUstranger') return { items: [] };
      if (++read === 2) await Promise.all([s.deleteChoice(id), s.deleteChannelState(id)]); // the person taps Stop trusting now
      return { items: many(5, read * 10).map((videoId) => ({ contentDetails: { videoId } })), nextPageToken: String(read) };
    }
    return { items: p.id!.split(',').filter((x) => x.startsWith('v0')).map((x) => ({ id: x, snippet: { title: 'What is AI', channelId: id, channelTitle: 'T', publishedAt: '2026-05-01T00:00:00Z' }, contentDetails: { duration: 'PT9M' }, status: { privacyStatus: 'public', embeddable: true } })) };
  };
  await runUpdate({ store: s, client: { get }, now: () => NOW, online: () => true });
  expect(read).toBe(2); // no more pages of this channel
  expect((await s.videos()).map((v) => v.id).sort()).toEqual(many(5, 10)); // only from before the tap
  expect((await s.channelState()).map((c) => c.id)).not.toContain(id); // trusting it again reads everything again
  await s.deleteChannelVideos([id], new Set([V(11)]));
  expect((await s.videos()).map((v) => v.id)).toEqual([V(11)]);
});

test('Delete my data reaches the other windows: nothing is written there any more', async () => {
  const one = await openStore('two-windows'), two = await openStore('two-windows');
  const quick = new Map<string, string>(), storage = { getItem: (k: string) => quick.get(k) ?? null, setItem: (k: string, v: string) => { quick.set(k, v); }, removeItem: (k: string) => { quick.delete(k); } } as unknown as Storage;
  const places = createPlaces({ store: two, quick: storage, now: () => NOW });
  let told = 0;
  two.onDeleted(() => { told++; });
  places.remember(V(1), 100, 3600);
  expect(quick.size).toBe(1);
  await one.deleteAll();
  createPlaces({ store: one, quick: storage, now: () => NOW }).clear();
  expect([two.wasDeleted(), told]).toEqual([true, 1]);
  places.remember(V(1), 120, 3600);
  places.forget(V(1));
  places.restore({ id: V(1), at: 5, when: 1 });
  expect(quick.size).toBe(0);
});
