import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { searchYouTube, wordsFor } from '../src/search/youtube';
import { openStore, type Store } from '../src/store/db';
import type { Lang } from '../src/types';
import { YouTubeError, type Client, type Problem } from '../src/youtube/client';

const NOW = Date.parse('2026-12-24T12:00:00Z');
const both: Lang[] = ['hinglish', 'english'];
let store: Store, n = 0, calls: { path: string; params: Record<string, string> }[], time: number, fail: Partial<Record<string, Problem>>;
let items: { id: string; title: string; duration?: string; embeddable?: boolean; live?: string; channelId?: string; audio?: string }[];
beforeEach(async () => { store = await openStore(`search-${++n}`); calls = []; fail = {}; time = NOW; items = [{ id: 'a', title: 'First' }, { id: 'b', title: 'Second' }]; });
const client = {
  get: async (path: string, params: Record<string, string>) => {
    calls.push({ path, params });
    if (fail[path]) throw new YouTubeError(fail[path]);
    if (path === 'search') return { items: [...items.map((i) => ({ id: { videoId: i.id } })), { id: { videoId: 'gone' } }, { id: {} }] };
    return { items: [...items].reverse().map((i) => ({ id: i.id, snippet: { title: i.title, description: '0:00 A\n1:00 B\n2:00 C', channelId: i.channelId ?? 'UCnew', channelTitle: 'New channel', publishedAt: '2026-05-01T00:00:00Z', liveBroadcastContent: i.live ?? 'none', ...(i.audio ? { defaultAudioLanguage: i.audio } : {}) }, contentDetails: { duration: i.duration ?? 'PT10M' }, status: { privacyStatus: 'public', embeddable: i.embeddable ?? true } })) };
  },
} as unknown as Client;
const run = (text = 'hooks', langs = both, subject: 'ai' | 'content' = 'content') => searchYouTube({ store, client, now: () => time }, text, subject, langs);
const asked = () => calls.map((c) => c.path);

test.each([
  ['hooks', 'content', 'hooks content creator'], ['decorators', 'ai', 'decorators AI'], ['cricket highlights', 'ai', 'cricket highlights AI'],
  ['premiere pro transitions', 'content', 'premiere pro transitions'], ['claude code tutorial', 'ai', 'claude code tutorial'], ['  best   AI  tools ', 'ai', 'best AI tools'], ['ai', 'ai', 'ai'],
] as const)('"%s" for %s is searched as "%s"', (text, subject, words) => expect(wordsFor(text, subject)).toBe(words));

test('one search and one request for details, in the order YouTube gives', async () => {
  expect((await run()).map((v) => v.title)).toEqual(['First', 'Second']);
  expect(calls[0]).toEqual({ path: 'search', params: { part: 'snippet', type: 'video', q: 'hooks content creator', maxResults: '50', videoEmbeddable: 'true', regionCode: 'IN' } });
  expect(calls[1]).toEqual({ path: 'videos', params: { part: 'snippet,contentDetails,status', id: 'a,b,gone', maxResults: '50' } });
});
test('asks for the chosen language', async () => {
  await run('hooks', ['hinglish']);
  await run('hooks', ['english']);
  expect(calls.filter((c) => c.path === 'search').map((c) => c.params.relevanceLanguage)).toEqual(['hi', 'en']);
});
test('what a found video looks like', async () => {
  items = [{ id: 'a', title: 'First', audio: 'hi' }];
  expect((await run())[0]).toMatchObject({ id: 'a', subject: 'content', lang: 'hinglish', picked: false, found: true, channelTitle: 'New channel', seconds: 600, chapters: [{ at: 0, name: 'A' }, { at: 60, name: 'B' }, { at: 120, name: 'C' }] });
});
test('a video from one of our channels keeps that channel\'s subject', async () => {
  const c = CHANNELS.find((x) => x.name === 'CampusX')!;
  items = [{ id: 'a', title: 'First', channelId: c.id }];
  const [v] = await run();
  expect(v).toMatchObject({ subject: 'ai', lang: 'hinglish' });
  expect(v!.found).toBeUndefined();
});
test('left out: Shorts, live, not playable here, and titles only in Hindi script', async () => {
  items = [{ id: 'a', title: 'Short', duration: 'PT3M' }, { id: 'b', title: 'Live', live: 'live' }, { id: 'c', title: 'Closed', embeddable: false }, { id: 'd', title: 'हुक कैसे लिखें' }, { id: 'e', title: 'Hook कैसे लिखें' }];
  expect((await run()).map((v) => v.id)).toEqual(['e']);
});
test('the same search on the same day is free', async () => {
  await run('hooks');
  expect(await run(' HOOKS ')).toHaveLength(2);
  expect(asked()).toEqual(['search', 'videos']);
});
test('tomorrow, and for another subject, it is a new search', async () => {
  await run();
  await run('hooks', both, 'ai');
  time += 86_400_000;
  await run();
  expect(asked().filter((p) => p === 'search')).toHaveLength(3);
});
test('when only the details fail, trying again does not use another search', async () => {
  fail = { videos: 'server' };
  await expect(run()).rejects.toThrow('server');
  fail = {};
  expect(await run()).toHaveLength(2);
  expect(asked()).toEqual(['search', 'videos', 'videos']);
});
test('nothing found needs no second request', async () => {
  const empty = { get: async (path: string) => { calls.push({ path, params: {} }); return {}; } } as unknown as Client;
  expect(await searchYouTube({ store, client: empty, now: () => time }, 'zzz', 'ai', both)).toEqual([]);
  expect(asked()).toEqual(['search']);
});
