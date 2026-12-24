import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { COURSES, LISTS } from '../src/catalog/playlists';
import { pickedIds, subject } from '../src/catalog/subjects';
import { openStore, type Store } from '../src/store/db';
import { runUpdate } from '../src/sync/update';
import { YouTubeError, type Client, type Problem } from '../src/youtube/client';
import { video } from './helpers';

const HOUR = 3_600_000, DAY = 24 * HOUR;
type Item = { id: string; snippet: Record<string, unknown>; contentDetails: Record<string, unknown>; status: Record<string, unknown> };
const uploads = (channelId: string) => 'UU' + channelId.slice(2);
const channelOf = (playlist: string) => 'UC' + playlist.slice(2);

/** Small pages keep these tests fast. Every channel has more than 4 pages, and every course has 2. */
const PAGE = 10, LESSONS = PAGE + 2;
/** A pretend YouTube. */
class FakeYouTube {
  calls: { path: string; params: Record<string, string> }[] = [];
  missing = new Set<string>();
  callsAtFirstProgress?: number;
  change = new Map<string, (i: Item) => void>();
  fail: (path: string, params: Record<string, string>) => Problem | null = () => null;
  get = async (path: string, params: Record<string, string>) => {
    this.calls.push({ path, params });
    const problem = this.fail(path, params);
    if (problem) throw new YouTubeError(problem);
    if (path === 'channels') return { items: params.id!.split(',').map((id) => ({ id, contentDetails: { relatedPlaylists: { uploads: uploads(id) } } })) };
    if (path === 'playlistItems' && params.playlistId!.startsWith('PL')) {
      const page = Number(params.pageToken ?? 0), key = params.playlistId!.slice(-6);
      return { items: Array.from({ length: page ? LESSONS - PAGE : PAGE }, (_, i) => ({ contentDetails: { videoId: `${key}${String(page * PAGE + i).padStart(5, '0')}` } })), ...(page ? {} : { nextPageToken: '1' }) };
    }
    if (path === 'playlistItems') {
      const page = Number(params.pageToken ?? 0), short = params.playlistId!.slice(2, 8);
      const items = Array.from({ length: PAGE }, (_, i) => ({ contentDetails: { videoId: `${short}${String(page * PAGE + i).padStart(5, '0')}` } }));
      return { items, ...(page < 4 ? { nextPageToken: String(page + 1) } : {}) };
    }
    return { items: params.id!.split(',').filter((id) => !this.missing.has(id)).map((id) => this.item(id)) };
  };
  item(id: string): Item {
    const c = CHANNELS.find((x) => x.id.slice(2, 8) === id.slice(0, 6));
    const i: Item = { id, snippet: { title: `Title of ${id}`, tags: Array.from({ length: 20 }, (_, k) => `tag${k}`), channelId: c?.id ?? 'UCother', channelTitle: c?.name ?? 'Other', publishedAt: '2026-05-04T10:00:00Z', liveBroadcastContent: 'none', description: 'long text\n0:00 Start\n1:00 Middle\n2:00 End' }, contentDetails: { duration: 'PT1H2M3S' }, status: { privacyStatus: 'public', embeddable: true } };
    this.change.get(id)?.(i);
    return i;
  }
  pages = () => this.calls.filter((c) => c.path === 'playlistItems' && c.params.playlistId!.startsWith('UU')).map((c) => `${channelOf(c.params.playlistId!)}:${c.params.pageToken ?? 0}`);
}

let store: Store, yt: FakeYouTube, time: number, n = 0, isOnline: boolean;
beforeEach(async () => { store = await openStore(`update-${++n}`); yt = new FakeYouTube(); time = 1000 * DAY; isOnline = true; });
const run = (onProgress?: (p: { done: number; total: number }) => void) => runUpdate({ store, client: yt as unknown as Client, now: () => time, online: () => isOnline, onProgress });
const main = pickedIds()[0]!;
/** Channels whose newest videos are read. The others are only read through their courses. */
const READ = CHANNELS.filter((c) => !c.lists);
const PLAYLISTS = [...COURSES, ...LISTS];
/** Chosen lessons, the lessons of every playlist, and 4 pages of every channel. */
const ALL = (channels: number) => pickedIds().length + PLAYLISTS.length * LESSONS + channels * PAGE * 4;

test('the first update', async () => {
  const steps: string[] = [];
  expect(await run(({ done, total }) => { yt.callsAtFirstProgress ??= yt.calls.length; steps.push(`${done}/${total}`); })).toBe('updated');
  // Chosen lessons come before any channel, so Home can show them at once.
  const firstPage = yt.calls.findIndex((c) => c.path === 'playlistItems');
  expect(firstPage).toBeGreaterThan(0);
  const before = yt.calls.slice(0, firstPage).filter((c) => c.path === 'videos').flatMap((c) => c.params.id!.split(','));
  expect(before.sort()).toEqual(pickedIds().sort());
  expect(steps[0]).toBe(`1/${READ.length + 1}`);
  expect(yt.callsAtFirstProgress).toBe(Math.ceil(pickedIds().length / 50)); // nothing else is waited for
  expect(steps.at(-1)).toBe(`${READ.length + 1}/${READ.length + 1}`);
  // The newest videos of every channel, then older ones, up to 4 pages each.
  const pages = yt.pages();
  expect(pages.slice(0, READ.length)).toEqual(READ.map((c) => `${c.id}:0`));
  expect(pages).toHaveLength(READ.length * 4);
  expect(await store.videos()).toHaveLength(ALL(READ.length));
  expect(yt.calls.length).toBeLessThan(520); // all six subjects; a day has 10,000
  yt.calls.filter((c) => c.path === 'videos').forEach((c) => { expect(c.params.id!.split(',').length).toBeLessThanOrEqual(50); expect(c.params.part).toBe('snippet,contentDetails,status'); });
  expect(await store.note()).toEqual({ at: time, error: null });
});
test('what is saved about a video', async () => {
  await run();
  const all = new Map((await store.videos()).map((v) => [v.id, v]));
  const c = READ[0]!;
  const id = `${c.id.slice(2, 8)}00000`;
  expect(all.get(id)).toEqual({ id, title: `Title of ${id}`, tags: Array.from({ length: 12 }, (_, k) => `tag${k}`), channelId: c.id, channelTitle: c.name, seconds: 3723, published: '2026-05-04', subject: c.subjects[0], lang: c.lang, picked: false, fetchedAt: time, chapters: [{ at: 0, name: 'Start' }, { at: 60, name: 'Middle' }, { at: 120, name: 'End' }] });
  expect(all.get(main)!.picked).toBe(true);
});
test('nothing is asked again within 12 hours', async () => {
  yt.missing.add(main);
  await run();
  yt.calls = [];
  time += 12 * HOUR - 1;
  expect(await run()).toBe('fresh');
  expect(yt.calls).toEqual([]);
});
test('after 12 hours only the newest page of each channel, and only new videos', async () => {
  await run();
  yt.calls = [];
  time += 12 * HOUR;
  expect(await run()).toBe('updated');
  expect(yt.pages()).toEqual(READ.map((c) => `${c.id}:0`));
  expect(yt.calls.filter((c) => c.path === 'videos')).toEqual([]);
});
test('an update that stops halfway continues with the next channel', async () => {
  let pages = 0;
  yt.fail = (path, p) => (path === 'playlistItems' && p.playlistId!.startsWith('UU') && ++pages > 5 ? 'offline' : null);
  expect(await run()).toBe('offline');
  yt.fail = () => null;
  yt.calls = [];
  time += 60_000;
  await run();
  expect(yt.pages()[0]).toBe(`${READ[5]!.id}:0`);
  for (const c of READ.slice(0, 5)) expect(yt.pages()).not.toContain(`${c.id}:0`);
  expect(await store.videos()).toHaveLength(ALL(READ.length));
});
test('one channel with a problem is skipped', async () => {
  yt.fail = (path, p) => (path === 'playlistItems' && p.playlistId === uploads(READ[2]!.id) ? 'other' : null);
  expect(await run()).toBe('updated');
  expect(await store.videos()).toHaveLength(ALL(READ.length - 1));
});
test.each<Problem>(['limit', 'bad-key', 'blocked-site', 'api-off', 'server'])('%s stops the update and is noted', async (problem) => {
  await store.saveNote({ at: 5, error: null });
  yt.fail = () => problem;
  expect(await run()).toBe(problem);
  expect(yt.calls).toHaveLength(1);
  expect(await store.note()).toEqual({ at: 5, error: problem });
});
test.each<[string, (i: Item) => void]>([
  ['private', (i) => { i.status.privacyStatus = 'private'; }],
  ['not playable in apps', (i) => { i.status.embeddable = false; }],
  ['live', (i) => { i.snippet.liveBroadcastContent = 'live'; }],
  ['not started yet', (i) => { i.snippet.liveBroadcastContent = 'upcoming'; }],
  ['without length', (i) => { i.contentDetails.duration = 'P0D'; }],
])('a chosen lesson that becomes %s is deleted and marked gone', async (_, change) => {
  await store.putVideos([video({ id: main, picked: true, fetchedAt: time - 26 * DAY })]);
  yt.change.set(main, change);
  await run();
  expect((await store.videos()).some((v) => v.id === main)).toBe(false);
  expect(await store.gone()).toEqual(new Set([main]));
});
test('a lesson that comes back is no longer gone', async () => {
  yt.missing.add(main);
  await run();
  expect(await store.gone()).toEqual(new Set([main]));
  yt.missing.clear();
  time += 13 * HOUR;
  await run();
  expect(await store.gone()).toEqual(new Set());
});
test('a failed request never marks a lesson as gone', async () => {
  yt.fail = () => 'server';
  await run();
  expect(await store.gone()).toEqual(new Set());
});
test('details are refreshed after 25 days', async () => {
  await run();
  yt.calls = [];
  time += 25 * DAY;
  await run();
  expect((await store.videos()).every((v) => v.fetchedAt === time)).toBe(true);
});
test('offline after 31 days: old details go, your own data stays', async () => {
  await run();
  await store.savePlace({ id: main, at: 60, when: 1 });
  await store.savePath({ subject: 'ai', stepId: 'tools', done: [main], easy: false });
  time += 31 * DAY;
  isOnline = false;
  yt.calls = [];
  expect(await run()).toBe('offline');
  expect(yt.calls).toEqual([]);
  expect(await store.videos()).toEqual([]);
  expect(await store.places()).toHaveLength(1);
  expect(await store.paths()).toHaveLength(1);
  // Back online, everything is loaded again, including older pages.
  isOnline = true;
  await run();
  expect(await store.videos()).toHaveLength(ALL(READ.length));
});
test('unfinished and saved videos get their details back', async () => {
  const [a, b] = READ;
  const unfinished = `${a!.id.slice(2, 8)}99999`, saved = `${b!.id.slice(2, 8)}88888`;
  await store.savePlace({ id: unfinished, at: 60, when: 1 });
  await store.save(saved, 1);
  await run();
  const ids = (await store.videos()).map((v) => v.id);
  expect(ids).toContain(unfinished);
  expect(ids).toContain(saved);
});
test('a saved video from a YouTube search is refreshed, and comes back after a long break', async () => {
  await store.saveFound({ id: 'fromSearch1', subject: 'content', lang: 'hinglish' });
  await store.save('fromSearch1', 1);
  await store.putVideos([video({ id: 'fromSearch1', subject: 'content', lang: 'hinglish', found: true, fetchedAt: time - 26 * DAY })]);
  await run();
  const get = async () => (await store.videos()).find((v) => v.id === 'fromSearch1');
  expect(await get()).toMatchObject({ found: true, subject: 'content', lang: 'hinglish', fetchedAt: time });
  time += 40 * DAY;
  await run();
  expect(await get()).toMatchObject({ found: true, fetchedAt: time });
});
test('courses keep the order of the teacher, and their videos know the subject', async () => {
  await run();
  const c = COURSES.find((x) => x.name === 'Premiere Pro in 12 classes')!;
  const saved = (await store.playlists()).find((p) => p.id === c.id)!;
  expect(saved.ids).toHaveLength(LESSONS);
  expect(saved.ids[0]).toBe(`${c.id.slice(-6)}00000`);
  expect(saved.ids.at(-1)).toBe(`${c.id.slice(-6)}${String(LESSONS - 1).padStart(5, '0')}`);
  expect((await store.videos()).find((v) => v.id === saved.ids[0])).toMatchObject({ subject: 'content', lang: 'hinglish', found: true, picked: false });
});
test('courses are read again after 7 days, not before', async () => {
  await run();
  const reads = () => yt.calls.filter((c) => c.path === 'playlistItems' && c.params.playlistId!.startsWith('PL')).length;
  yt.calls = [];
  time += 7 * DAY - 1;
  await run();
  expect(reads()).toBe(0);
  time += 1;
  await run();
  expect(reads()).toBe(PLAYLISTS.length * 2);
});
test('a course that was deleted on YouTube keeps its last lessons and does not stop the update', async () => {
  await run();
  time += 8 * DAY;
  yt.fail = (path, p) => (path === 'playlistItems' && p.playlistId === COURSES[0]!.id ? 'other' : null);
  expect(await run()).toBe('updated');
  expect((await store.playlists()).find((p) => p.id === COURSES[0]!.id)!.ids).toHaveLength(LESSONS);
});
test('course videos from other teachers are refreshed, not deleted', async () => {
  await run();
  time += 26 * DAY;
  await run();
  expect((await store.videos()).filter((v) => v.found).every((v) => v.fetchedAt === time)).toBe(true);
  expect((await store.videos()).filter((v) => v.found).length).toBe(PLAYLISTS.length * LESSONS);
});
test('a video found and started while an update runs keeps its details', async () => {
  yt.fail = (path) => {
    if (path === 'channels') { // the person opens a search result now
      void store.putVideos([video({ id: 'justfound01', found: true, fetchedAt: time })]);
      void store.saveFound({ id: 'justfound01', subject: 'ai', lang: 'english' });
      void store.savePlace({ id: 'justfound01', at: 60, when: time });
    }
    return null;
  };
  expect(await run()).toBe('updated');
  expect((await store.videos()).find((v) => v.id === 'justfound01')).toMatchObject({ found: true });
});

test('only the channels, lessons and courses of followed subjects are read', async () => {
  await store.saveSettings({ key: 'k', privacyAt: 1, subjects: ['content'], langs: ['english'] });
  expect(await run()).toBe('updated');
  const mine = CHANNELS.filter((c) => c.subjects.includes('content'));
  expect(new Set(yt.pages().map((x) => x.split(':')[0]))).toEqual(new Set(mine.map((c) => c.id)));
  expect(new Set(yt.calls.filter((c) => c.params.playlistId?.startsWith('PL')).map((c) => c.params.playlistId))).toEqual(new Set(COURSES.filter((c) => c.subject === 'content').map((c) => c.id)));
  const first = yt.calls.filter((c) => c.path === 'videos').slice(0, 2).flatMap((c) => c.params.id!.split(','));
  expect(first).toContain(subject('content').steps[0]!.main[0]);
  expect(first).not.toContain(subject('ai').steps[0]!.main[0]);
});
test('a subject that is followed later is read then, and nothing is read twice', async () => {
  const settings = { key: 'k', privacyAt: 1, subjects: ['content' as const], langs: ['english' as const] };
  await store.saveSettings(settings);
  await run();
  yt.calls = [];
  expect(await run()).toBe('fresh');
  await store.saveSettings({ ...settings, subjects: ['content', 'programming'] });
  expect(await run()).toBe('updated');
  const read = new Set(yt.pages().map((x) => x.split(':')[0]));
  expect(read).toEqual(new Set(READ.filter((c) => c.subjects.includes('programming') && !c.subjects.includes('content')).map((c) => c.id)));
  expect((await store.videos()).some((v) => v.id === subject('programming').steps[0]!.main[0])).toBe(true);
});
test('a Python course is read for AI too, because its last step needs Python', async () => {
  await store.saveSettings({ key: 'k', privacyAt: 1, subjects: ['ai'], langs: ['english'] });
  await run();
  const python = COURSES.find((c) => c.name === 'Python for beginners')!;
  expect(yt.calls.some((c) => c.params.playlistId === python.id)).toBe(true);
});
test('more than 50 channels are asked for in parts', async () => {
  for (let i = 0; i < 30; i++) await store.saveChoice({ id: `UCextra${String(i).padStart(3, '0')}`, choice: 'trusted', subjects: ['ai'], lang: 'english', at: i });
  await run();
  const asked = yt.calls.filter((c) => c.path === 'channels').map((c) => c.params.id!.split(',').length);
  expect(asked.length).toBeGreaterThan(1);
  asked.forEach((n) => expect(n).toBeLessThanOrEqual(50));
  expect(asked.reduce((a, b) => a + b)).toBe(READ.length + 30);
});
