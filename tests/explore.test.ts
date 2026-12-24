import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { buildExplore, EXPLORE_SIZE, type ExploreInput } from '../src/explore/build';
import { newPath } from '../src/feed/path';
import type { Topic, Video } from '../src/types';
import { catalogVideos, video } from './helpers';

const topic = (id: string, subjects: Topic['subjects'] = ['ai']): Topic => ({ id, text: id.toUpperCase(), words: id, subjects, addedAt: 1 });
const many = (n: number, o: Partial<Video> = {}) => Array.from({ length: n }, (_, i) => video({ title: `Claude Code idea ${i}`, published: '2026-12-01', ...o }));
const found = (n: number, o: Partial<Video> = {}) => many(n, { found: true, ...o });
const build = (o: Partial<ExploreInput> = {}) => buildExplore({ videos: many(60), topics: [], paths: [newPath('ai')], removed: new Set(), langs: ['hinglish', 'english'], today: '2026-12-24', ...o });
const why = (f: ReturnType<typeof build>) => f.map((x) => x.why);
const tenDays = (of: (today: string) => ReturnType<typeof build>) => Array.from({ length: 10 }, (_, i) => of(`2026-12-${10 + i}`)).flat();

test('ends after 30', () => { expect(EXPLORE_SIZE).toBe(30); expect(build()).toHaveLength(30); });
test('3 of every 5 come from topics, and topics take turns', () => {
  const f = build({ topics: [{ topic: topic('a'), videos: found(30) }, { topic: topic('b'), videos: found(30) }] });
  expect(why(f).slice(0, 10)).toEqual(['topic', 'channel', 'topic', 'channel', 'topic', 'topic', 'channel', 'topic', 'channel', 'topic']);
  expect(f.filter((x) => x.why === 'topic').slice(0, 4).map((x) => x.stepName)).toEqual(['A', 'B', 'A', 'B']);
  expect(why(f).filter((w) => w === 'topic')).toHaveLength(18);
});
test('when one side runs out, the other fills the day', () => {
  expect(why(build({ topics: [{ topic: topic('a'), videos: found(2) }] })).filter((w) => w === 'topic')).toHaveLength(2);
  expect(build({ topics: [{ topic: topic('a'), videos: found(2) }] })).toHaveLength(30);
  expect(build({ videos: [], topics: [{ topic: topic('a'), videos: found(40) }] })).toHaveLength(30);
});
test('a topic only shows under its own subjects', () => {
  const topics = [{ topic: topic('a', ['ai', 'content']), videos: found(5) }, { topic: topic('b', ['content']), videos: found(5) }];
  const names = (id: 'ai' | 'content') => new Set(build({ videos: [], topics, paths: [newPath(id)] }).map((x) => x.stepName));
  expect(names('ai')).toEqual(new Set(['A']));
  expect(names('content')).toEqual(new Set(['A', 'B']));
});
test('nothing from the current step, and nothing twice', () => {
  const same = found(1)[0]!;
  const [now, later] = [subject('ai').steps[0]!.main, subject('ai').steps[4]!.main];
  const lessons = catalogVideos().filter((v) => [...now, ...later].includes(v.id));
  const f = build({ videos: [...lessons, ...many(10)], topics: [{ topic: topic('a'), videos: [same] }, { topic: topic('b'), videos: [same] }] });
  const ids = f.map((x) => x.video.id);
  expect(new Set(ids).size).toBe(ids.length);
  now.forEach((id) => expect(ids).not.toContain(id));
  later.forEach((id) => expect(ids).toContain(id));
});
test('channel videos that match no step are welcome, but not off-topic ones', () => {
  const a = video({ title: 'Quantisation of LLMs' }), b = video({ title: 'My holiday' }), c = video({ title: 'Old AI news', published: '2023-01-01' }), d = video({ title: 'AI short', seconds: 60 }), e = video({ title: 'Opened from a search, AI', found: true });
  expect(build({ videos: [a, b, c, d, e] }).map((x) => x.video.id)).toEqual([a.id]);
});
test('the same all day, different tomorrow', () => {
  const videos = many(80), topics = [{ topic: topic('a'), videos: found(50) }];
  const ids = (today: string, v = videos) => build({ videos: v, topics, today }).map((x) => x.video.id);
  expect(ids('2026-12-24')).toEqual(ids('2026-12-24', [...videos].reverse()));
  expect(ids('2026-12-24')).not.toEqual(ids('2026-12-25'));
});
test('finished and removed videos leave, and no others take their place', () => {
  const videos = many(80), before = build({ videos }).map((x) => x.video.id), [a, b] = before as [string, string];
  const after = build({ videos, removed: new Set([a]), paths: [{ ...newPath('ai'), done: [b] }] }).map((x) => x.video.id);
  expect(after).toEqual(before.slice(2));
});
test('newer channel videos come more often', () => {
  const fresh = many(30, { published: '2026-12-10' }), old = many(30, { published: '2025-02-01' });
  const f = tenDays((today) => build({ videos: [...fresh, ...old], today })).map((x) => x.video.published);
  expect(f.filter((p) => p === '2026-12-10').length).toBeGreaterThan(200); // of 300
});
test('channel videos that fit a step come more often than other talk', () => {
  const step = many(30), other = many(30, { title: 'LLM news of the week' });
  const f = tenDays((today) => build({ videos: [...step, ...other], today })).map((x) => x.video.title);
  expect(f.filter((t) => t.startsWith('Claude')).length).toBeGreaterThan(185); // of 300
});
test('no channel twice within 3 videos while others are available', () => {
  const videos = ['a', 'b', 'c', 'd', 'e'].flatMap((channelId) => many(10, { channelId }));
  const f = build({ videos }).map((x) => x.video.channelId);
  for (let i = 1; i < 20; i++) expect(f.slice(Math.max(0, i - 3), i)).not.toContain(f[i]);
});
test('only the chosen languages', () => expect(build({ videos: many(5, { lang: 'english' }), topics: [{ topic: topic('a'), videos: found(5, { lang: 'english' }) }], langs: ['hinglish'] })).toEqual([]));
test('in the new subjects, the later parts of a series and lessons of a course stay where their order is kept', () => {
  const part = (n: number) => video({ subject: 'programming', title: `Python pandas tutorial (part ${n})` }), one = part(1), seven = part(7), lesson = video({ subject: 'programming', title: 'Python classes' });
  const f = buildExplore({ videos: [one, seven, lesson], topics: [], paths: [newPath('programming')], removed: new Set(), langs: ['english'], today: '2026-12-25', inCourse: new Set([lesson.id]) });
  expect(f.map((x) => x.video.id)).toEqual([one.id]);
});
