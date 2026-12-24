import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { makeTopic, MAX_TOPICS, topicId, updateTopics } from '../src/explore/topics';
import { searchYouTube } from '../src/search/youtube';
import { openStore, type Store } from '../src/store/db';
import type { Lang, Topic } from '../src/types';
import { YouTubeError, type Client, type Problem } from '../src/youtube/client';
import { video } from './helpers';

const DAY = 86_400_000, langs: Lang[] = ['hinglish', 'english'];
let store: Store, n = 0, time: number, searches: Record<string, string>[], fail: (q: string) => Problem | null, titles: string[], prefix: string;
beforeEach(async () => { store = await openStore(`topics-${++n}`); time = Date.parse('2026-12-24T12:00:00Z'); searches = []; fail = () => null; titles = ['AI video editing in 10 minutes', 'Video editing with AI']; prefix = 'v'; });
const client = {
  get: async (path: string, p: Record<string, string>) => {
    if (path === 'search') { searches.push(p); const f = fail(p.q!); if (f) throw new YouTubeError(f); return { items: titles.map((_, i) => ({ id: { videoId: `${prefix}${i}` } })) }; }
    return { items: p.id!.split(',').map((id) => ({ id, snippet: { title: titles[Number(id.slice(prefix.length))], channelId: 'UCnew', channelTitle: 'New', publishedAt: '2026-05-01T00:00:00Z' }, contentDetails: { duration: 'PT10M' }, status: { privacyStatus: 'public', embeddable: true } })) };
  },
} as unknown as Client;
const o = () => ({ store, client, now: () => time });
const topic = (text = 'AI video editing', words = text): Topic => makeTopic(text, words, ['ai', 'content'], time);
const add = async (...t: Topic[]) => { for (const x of t) await store.saveTopic(x); };
const videos = async (i = 0) => (await store.topicVideos())[i]!.videos.map((v) => v.id);

test('a topic keeps the words, tidy', () => {
  expect(makeTopic('  AI  video editing ', 'AI video editing', ['ai'], 7)).toEqual({ id: 'ai video editing', text: 'AI video editing', words: 'AI video editing', subjects: ['ai'], addedAt: 7 });
  expect(topicId('Hooks  Content Creator')).toBe('hooks content creator');
  expect(MAX_TOPICS).toBe(10);
});
test('gets videos for every topic, once a day', async () => {
  await add(topic(), topic('hooks', 'hooks content creator'));
  expect(await updateTopics(o(), langs)).toBeNull();
  expect(searches.map((s) => s.q).sort()).toEqual(['AI video editing', 'hooks content creator']);
  expect(await videos()).toEqual(['v0', 'v1']);
  expect((await store.topicVideos())[0]!.videos[0]).toMatchObject({ subject: 'ai', found: true });
  await updateTopics(o(), langs);
  expect(searches).toHaveLength(2);
});
test('the first day is free after the same search', async () => {
  await searchYouTube(o(), 'AI video editing', 'ai', langs);
  await add(topic());
  await updateTopics(o(), langs);
  expect(searches).toHaveLength(1);
  expect(await videos()).toHaveLength(2);
});
test('later days look at other periods, and earlier videos stay', async () => {
  await add(topic());
  const after: (string | undefined)[] = [];
  for (let d = 0; d < 4; d++) { prefix = `d${d}x`; await updateTopics(o(), langs); after.push(searches.at(-1)!.publishedAfter); time += DAY; }
  expect(after[0]).toBeUndefined();
  const age = after.slice(1).map((a, i) => (a ? Math.round((Date.parse('2026-12-24T12:00:00Z') + (i + 1) * DAY - Date.parse(a)) / DAY) : 0));
  expect([...age].sort((a, b) => a - b)).toEqual([0, 30, 365]);
  expect(await videos()).toEqual(['d3x0', 'd3x1', 'd2x0', 'd2x1', 'd1x0', 'd1x1', 'd0x0', 'd0x1']);
});
test('a video that comes again is kept once, with new details', async () => {
  await add(topic());
  await updateTopics(o(), langs);
  time += DAY;
  await updateTopics(o(), langs);
  const [r] = await store.topicVideos();
  expect(r!.videos.map((v) => v.id)).toEqual(['v0', 'v1']);
  expect(r!.videos[0]!.fetchedAt).toBe(time);
});
test('at most 150 videos, and none older than 25 days', async () => {
  await add(topic());
  await store.saveTopicVideos({ id: 'ai video editing', date: '2026-12-01', videos: [...Array.from({ length: 160 }, () => video({ title: 'AI video editing', found: true, fetchedAt: time - DAY })), video({ id: 'tooOld', fetchedAt: time - 25 * DAY })] });
  await updateTopics(o(), langs);
  const ids = await videos();
  expect(ids).toHaveLength(150);
  expect(ids.slice(0, 2)).toEqual(['v0', 'v1']);
  expect(ids).not.toContain('tooOld');
});
test('left out: other subjects, clickbait, adverts, other languages and hashtag lists', async () => {
  titles = ['AI video editing guide', 'Cricket highlights', 'Earn $500 per day with AI video editing', 'AI video editing course launching, enroll now', 'AI video editing in Telugu', 'AI video editing #ai #video #editing #viral', 'Editing videos'];
  await add(topic());
  await updateTopics(o(), langs);
  expect(await videos()).toEqual(['v0']);
});
test('every word of a short topic must be in the title', async () => {
  titles = ['Funny snake AI video tutorial', 'Fully automated video editing with Claude Code', 'How to edit videos with AI', 'Video editing for beginners'];
  await add(topic());
  await updateTopics(o(), langs);
  expect(await videos()).toEqual(['v1', 'v2']); // Claude counts as AI
});
test('a long topic may miss one word in four', async () => {
  titles = ['Premiere Pro colour grading for skin', 'Premiere Pro colour basics', 'Colour theory'];
  await add(topic('premiere pro colour grading'));
  await updateTopics(o(), langs);
  expect(await videos()).toEqual(['v0', 'v1']);
});
test('titles that repeat the same words to be found are left out', async () => {
  titles = ['ai video editing kaise kare | ai video editing kaise sikhe | ai editing', 'AI video editing kaise kare | full guide'];
  await add(topic());
  await updateTopics(o(), langs);
  expect(await videos()).toEqual(['v1']);
});
test('an editing app is fine when the topic asks for it', async () => {
  titles = ['CapCut transitions tutorial'];
  await add(topic('capcut transitions'));
  await updateTopics(o(), langs);
  expect(await videos()).toEqual(['v0']);
});
test('one topic with a problem does not stop the others, and is tried again', async () => {
  await add(topic(), topic('hooks', 'hooks content creator'));
  titles = ['Hooks for creators', 'AI video editing'];
  fail = (q) => (q.startsWith('hooks') ? 'server' : null);
  expect(await updateTopics(o(), langs)).toBe('server');
  expect((await store.topicVideos()).map((r) => r.id)).toEqual(['ai video editing']);
  fail = () => null;
  expect(await updateTopics(o(), langs)).toBeNull();
  expect(await store.topicVideos()).toHaveLength(2);
});
test('no topics, no requests', async () => { expect(await updateTopics(o(), langs)).toBeNull(); expect(searches).toEqual([]); });
