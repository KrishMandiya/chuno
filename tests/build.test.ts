import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { buildFeed } from '../src/feed/build';
import { newPath } from '../src/feed/path';
import type { FeedItem, Lang, PathState, SubjectId, Video } from '../src/types';
import { catalogVideos, video } from './helpers';

const both: Lang[] = ['hinglish', 'english'];
const ai = subject('ai').steps;
const none = new Set<string>();
const extras = (n: number, o: Partial<Video> = {}) => Array.from({ length: n }, (_, i) => video({ title: `Prompting idea ${i}`, seconds: 1500, ...o }));
const feed = (videos: Video[], paths: PathState[], o: Partial<Parameters<typeof buildFeed>[0]> = {}) => buildFeed({ videos, paths, removed: none, langs: both, gone: none, day: 'today', ...o });
const ids = (f: FeedItem[]) => f.map((x) => x.video.id);
const at = (k: number, o: Partial<PathState> = {}): PathState => ({ ...newPath('ai'), stepId: ai[k]!.id, ...o });

test('main lessons come first, in learning order', () => {
  expect(ids(feed(catalogVideos(), [at(0)])).slice(0, 4)).toEqual(ai[0]!.main);
});
test('two subjects take turns', () => {
  const f = feed(catalogVideos(), [newPath('ai'), newPath('content')]);
  expect(f.slice(0, 4).map((x) => x.video.subject)).toEqual(['ai', 'content', 'ai', 'content']);
});
test('in the first 10, only place 6 is from the next step', () => {
  const f = feed([...catalogVideos(), ...extras(20)], [at(1)]).slice(0, 10);
  expect(f.map((x) => x.why === 'next')).toEqual([false, false, false, false, false, true, false, false, false, false]);
  expect(f[5]!.video.id).toBe(ai[2]!.main[0]);
  expect(f[5]!.stepName).toBe('Useful AI tools');
});
test('no video appears twice', () => {
  const f = ids(feed([...catalogVideos(), ...extras(40)], [at(1), newPath('content')]));
  expect(new Set(f).size).toBe(f.length);
});
test('the order stays the same on one day and changes on another', () => {
  const v = [...catalogVideos(), ...extras(30)];
  expect(ids(feed(v, [at(1)]))).toEqual(ids(feed([...v].reverse(), [at(1)])));
  expect(ids(feed(v, [at(1)]))).not.toEqual(ids(feed(v, [at(1)], { day: 'tomorrow' })));
  expect(ids(feed(v, [at(1)], { day: 'tomorrow' })).slice(0, 3)).toEqual(ai[1]!.main);
});
test('extras do not repeat a channel within 3 videos while another is available', () => {
  const v = ['a', 'b', 'c', 'd', 'e'].flatMap((channelId) => extras(4, { channelId }));
  const f = feed(v, [at(1)]).map((x) => x.video.channelId);
  for (let i = 1; i < 12; i++) expect(f.slice(Math.max(0, i - 3), i)).not.toContain(f[i]);
});
test('the feed ends when the step has nothing more', () => {
  const f = feed([...catalogVideos(), ...extras(7), video({ title: 'LangGraph memory' })], [at(1)]);
  expect(f.filter((x) => x.why !== 'next')).toHaveLength(ai[1]!.main.length + ai[1]!.more.length + 7);
});
test('finished and removed videos never appear', () => {
  const [a, b] = ai[1]!.main as [string, string];
  const f = ids(feed(catalogVideos(), [at(1, { done: [a] })], { removed: new Set([b]) }));
  expect(f).not.toContain(a);
  expect(f).not.toContain(b);
});
test('easy hides hard extras but never main lessons', () => {
  const hard = extras(3, { title: 'Advanced prompting' });
  const v = [...catalogVideos().map((x) => ({ ...x, title: `Advanced ${x.title}` })), ...hard, ...extras(3)];
  const f = ids(feed(v, [at(1, { easy: true })]));
  hard.forEach((x) => expect(f).not.toContain(x.id));
  ai[1]!.main.forEach((id) => expect(f).toContain(id));
});
test('removing many videos of a channel moves its others later, but keeps them', () => {
  const mine = extras(4, { channelId: 'mine' });
  const gone = extras(8, { channelId: 'mine' });
  const v = [...mine, ...gone, ...extras(12)];
  const place = (removed: Set<string>) => { const f = ids(feed(v.filter((x) => !gone.includes(x) || removed.size), [at(1)], { removed })); return mine.map((x) => f.indexOf(x.id)); };
  const before = place(none), after = place(new Set(gone.map((x) => x.id)));
  after.forEach((i) => expect(i).toBeGreaterThanOrEqual(0));
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  expect(sum(after)).toBeGreaterThan(sum(before));
});
test('a video opened from a YouTube search never enters the feed', () => {
  const [a, b] = extras(2) as [Video, Video];
  expect(ids(feed([a, { ...b, found: true }], [at(1)]))).toEqual([a.id]);
});
test('only the chosen language', () => {
  const hi = extras(3, { lang: 'hinglish' }), en = extras(3, { lang: 'english' });
  const f = ids(feed([...hi, ...en], [at(1)], { langs: ['hinglish'] }));
  expect(f.sort()).toEqual(hi.map((x) => x.id).sort());
});
test('a finished path gives no videos', () => expect(feed(catalogVideos(), [{ ...newPath('ai'), stepId: 'end' }])).toEqual([]));
test('nothing loaded gives an empty feed', () => expect(feed([], [newPath('ai')])).toEqual([]));

const queue = (subjectId: SubjectId, title: string, n = 30) => Array.from({ length: n }, (_, i) => video({ subject: subjectId, title: `${title} ${i}`, seconds: 1500 }));
test('subjects in focus get 6 of every 10 places, and take turns', () => {
  const v = [...queue('ai', 'What is generative AI'), ...queue('content', 'How to start video editing'), ...queue('programming', 'Python variables'), ...queue('business', 'What is a business model')];
  const f = feed(v, [newPath('ai'), newPath('content'), newPath('programming'), newPath('business')], { focus: ['ai', 'content'] }).slice(0, 20).map((x) => x.video.subject);
  expect(f.filter((s) => s === 'ai' || s === 'content')).toHaveLength(12);
  expect(f.filter((s) => s === 'ai')).toHaveLength(6);
  expect(f.filter((s) => s === 'business')).toHaveLength(4);
  expect(f.slice(0, 5)).toEqual(['ai', 'programming', 'content', 'business', 'ai']);
});
test('when the subjects in focus have nothing left, the others fill the feed', () => {
  const v = [...queue('ai', 'What is generative AI', 2), ...queue('programming', 'Python variables', 10)];
  expect(feed(v, [newPath('ai'), newPath('programming')], { focus: ['ai'] })).toHaveLength(12);
});
test('lessons of a course come in the order of the teacher', () => {
  const lessons = queue('programming', 'Python variables', 12), others = queue('programming', 'Python operators', 12);
  const courses = [lessons.map((v) => v.id).reverse()];
  for (const day of ['a', 'b', 'c']) {
    const f = ids(feed([...lessons, ...others], [newPath('programming')], { courses, day }));
    expect(f).toHaveLength(24);
    expect(f.filter((id) => courses[0]!.includes(id))).toEqual(courses[0]);
  }
});
test('numbered parts of one teacher come in order, also without a course', () => {
  const part = (n: number, channelId = 'UCquest') => video({ subject: 'aiml', title: `Random forests part ${n} (of 4)`, channelId });
  const mine = [part(3), part(1), part(4), part(2)], other = [part(2, 'UCother'), part(1, 'UCother')];
  const at = { ...newPath('aiml'), stepId: 'ml-models' };
  for (const day of ['a', 'b', 'c']) {
    const f = feed([...mine, ...other], [at], { day }).map((x) => x.video);
    expect(f.filter((v) => v.channelId === 'UCquest').map((v) => v.title.match(/\d/)![0])).toEqual(['1', '2', '3', '4']);
    expect(f.filter((v) => v.channelId === 'UCother').map((v) => v.title.match(/\d/)![0])).toEqual(['1', '2']);
  }
});
test('numbered lessons come in order when only the numbers show that they belong together', () => {
  const titles = ['Python loops, nested', 'Python loops: the basics', 'Python functions', 'More Python loops'].map((t, i) => `${t} | Lesson ${[7, 4, 6, 5][i]}`);
  const list = titles.map((title) => video({ subject: 'programming', title, channelId: 'UCone' }));
  for (const day of ['a', 'b', 'c']) expect(feed(list, [{ ...newPath('programming'), stepId: 'py-flow' }], { day }).map((x) => x.video.title.slice(-1))).toEqual(['4', '5', '6', '7']);
});
