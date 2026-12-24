import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { openDB } from 'idb';
import { readLink } from '../src/courses/link';
import { courseWords, dropPlace, moveTo, ownLessons, readPlaylist, readVideos } from '../src/courses/own';
import { openStore } from '../src/store/db';
import { runUpdate } from '../src/sync/update';
import { CHANNELS } from '../src/catalog/channels';
import { YouTubeError, type Client } from '../src/youtube/client';
import { video } from './helpers';

const V = 'dQw4w9WgXcQ', L = 'PLu0W_9lII9agwh1XjRt242xIpHhPT2llg';
test.each([
  [`https://www.youtube.com/watch?v=${V}`, { video: V }],
  [`https://youtu.be/${V}?si=abc`, { video: V }],
  [`https://m.youtube.com/watch?v=${V}&t=40s`, { video: V }],
  [`youtube.com/shorts/${V}`, { video: V }],
  [`https://www.youtube.com/live/${V}`, { video: V }],
  [`Watch this: https://youtu.be/${V}`, { video: V }],
  [`https://www.youtube.com/playlist?list=${L}`, { list: L }],
  [`https://www.youtube.com/watch?v=${V}&list=${L}&index=3`, { video: V, list: L }],
  [`https://www.youtube.com/watch?v=${V}&list=RD${V}`, { video: V }], // a mix that YouTube makes for one person
  ['https://www.youtube.com/playlist?list=WL', 'unknown'],
  ['https://www.youtube.com/@CodeWithHarry', 'unknown'],
  ['https://example.com/watch?v=dQw4w9WgXcQ', 'unknown'],
  ['https://youtube.com.example.com/watch?v=dQw4w9WgXcQ', 'unknown'],
  ['python loops', null],
  ['node.js basics', null],
  ['', null],
])('the link in %s', (text, wanted) => { expect(readLink(text)).toEqual(wanted); });

test('the name of the course is added to a search once', () => {
  expect(courseWords('Python', 'loops')).toBe('Python loops');
  expect(courseWords('Python', ' python  loops ')).toBe('python loops');
  expect(courseWords('Python', 'constructor')).toBe('Python constructor');
});
test('a lesson moves to any place, and never past the ends', () => {
  const ids = ['a', 'b', 'c', 'd'];
  expect(moveTo(ids, 'd', 0)).toEqual(['d', 'a', 'b', 'c']);
  expect(moveTo(ids, 'a', 2)).toEqual(['b', 'c', 'a', 'd']);
  expect(moveTo(ids, 'a', -1)).toEqual(ids);
  expect(moveTo(ids, 'd', 9)).toEqual(ids);
  expect(moveTo(ids, 'missing', 0)).toEqual(ids);
});
test('where a dragged lesson lands, also when titles have different heights', () => {
  const rows = [{ top: 0, height: 60 }, { top: 60, height: 100 }, { top: 160, height: 60 }];
  expect(dropPlace(rows, 0, 0)).toBe(0);
  expect(dropPlace(rows, 0, 49)).toBe(0); // its lower edge is not past the middle of the next one
  expect(dropPlace(rows, 0, 51)).toBe(1);
  expect(dropPlace(rows, 0, 500)).toBe(2);
  expect(dropPlace(rows, 2, -49)).toBe(2);
  expect(dropPlace(rows, 2, -51)).toBe(1);
  expect(dropPlace(rows, 2, -500)).toBe(0);
});
test('lessons keep the order of the person, and missing ones are known', () => {
  const a = video(), b = video();
  const r = ownLessons({ id: 'own-1', name: 'x', ids: [b.id, 'gone', a.id], madeAt: 1 }, new Map([[a.id, a], [b.id, b]]));
  expect(r.lessons).toEqual([b, a]);
  expect(r.missing).toEqual(['gone']);
});

const details = (id: string, o: object = {}) => ({ id, snippet: { title: `Title ${id}`, channelId: 'UCpy', channelTitle: 'Teacher', publishedAt: '2026-01-01T00:00:00Z', liveBroadcastContent: 'none' }, contentDetails: { duration: 'PT1M40S' }, status: { privacyStatus: 'public', embeddable: true }, ...o });
test('a playlist gives every page, in order, without videos that cannot play here', async () => {
  const asked: string[] = [];
  const get: Client['get'] = async (path, p) => {
    asked.push(path);
    if (path === 'playlistItems') return p.pageToken ? { items: ['c', 'a'].map((videoId) => ({ contentDetails: { videoId } })) } : { items: ['b', 'a', 'x'].map((videoId) => ({ contentDetails: { videoId } })), nextPageToken: '2' };
    return { items: p.id!.split(',').sort().map((id) => details(id, id === 'x' ? { status: { privacyStatus: 'public', embeddable: false } } : {})) };
  };
  const r = await readPlaylist({ client: { get }, now: () => 5 }, 'PL1', 'ai');
  expect(r.videos.map((v) => v.id)).toEqual(['b', 'a', 'c']);
  expect(r).toMatchObject({ skipped: 1, more: false });
  expect(r.videos[0]).toMatchObject({ found: true, subject: 'ai', seconds: 100, fetchedAt: 5 });
  expect(asked).toEqual(['playlistItems', 'playlistItems', 'videos']);
});
test('a very long playlist stops at 200 lessons and says so', async () => {
  let page = 0;
  const get: Client['get'] = async (path, p) => (path === 'playlistItems' ? { items: Array.from({ length: 50 }, (_, i) => ({ contentDetails: { videoId: `v${page}-${i}` } })), nextPageToken: String(++page) } : { items: p.id!.split(',').map((id) => details(id)) });
  const r = await readPlaylist({ client: { get }, now: () => 5 }, 'PL1', 'ai');
  expect(r.videos).toHaveLength(200);
  expect(r.more).toBe(true);
});
test('a single video that does not exist', async () => {
  expect(await readVideos({ client: { get: async () => ({ items: [] }) }, now: () => 5 }, ['a'], 'ai')).toEqual({ videos: [], skipped: 1 });
});

test('own courses are saved, newest first, and a phone with version 4 keeps everything', async () => {
  const old = await openDB('own-old', 4, { upgrade(d) {
    d.createObjectStore('settings'); d.createObjectStore('notes'); d.createObjectStore('paths', { keyPath: 'subject' }); d.createObjectStore('usage', { keyPath: 'date' }); d.createObjectStore('searches', { keyPath: 'key' });
    for (const t of ['videos', 'places', 'saved', 'removed', 'gone', 'channels', 'found', 'topics', 'topicVideos', 'playlists']) d.createObjectStore(t, { keyPath: 'id' });
  } });
  await old.put('paths', { subject: 'ai', stepId: 'tools', done: ['x'], easy: false });
  old.close();
  const s = await openStore('own-old');
  expect((await s.paths())[0]!.done).toEqual(['x']);
  await s.saveCourse({ id: 'own-1', name: 'Python', ids: ['a'], madeAt: 1 });
  await s.saveCourse({ id: 'own-2', name: 'English', ids: [], madeAt: 2 });
  expect((await s.courses()).map((c) => c.name)).toEqual(['English', 'Python']);
  await s.deleteCourse('own-2');
  expect((await s.courses()).map((c) => c.name)).toEqual(['Python']);
});
test('lessons of an own course come back after a long break, and the list is never lost', async () => {
  const s = await openStore('own-update'), DAY = 86_400_000, time = 1000 * DAY;
  await s.saveCourse({ id: 'own-1', name: 'Python', ids: ['pylesson001'], madeAt: 1 });
  await s.saveFound({ id: 'pylesson001', subject: 'ai', lang: 'english' });
  await s.putVideos([video({ id: 'pylesson001', found: true, fetchedAt: time - 31 * DAY })]);
  const run = (online: boolean) => runUpdate({ store: s, now: () => time, online: () => online, client: { get: async (path, p) => {
    if (path === 'videos') return { items: p.id!.split(',').map((id) => details(id)) };
    if (path === 'channels') return { items: CHANNELS.map((c) => ({ id: c.id, contentDetails: { relatedPlaylists: { uploads: c.id } } })) };
    throw new YouTubeError('other');
  } } });
  await run(false);
  expect(await s.videos()).toEqual([]);
  expect((await s.courses())[0]!.ids).toEqual(['pylesson001']);
  await run(true);
  expect((await s.videos()).find((v) => v.id === 'pylesson001')).toMatchObject({ title: 'Title pylesson001', found: true });
});
