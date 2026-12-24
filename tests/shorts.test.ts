import { expect, test } from 'vitest';
import { newPath } from '../src/feed/path';
import { buildShorts } from '../src/shorts/build';
import type { Video } from '../src/types';
import { video } from './helpers';

const short = (title: string, o: Partial<Video> = {}) => video({ title, seconds: 45, published: '2026-12-01', ...o });
const build = (videos: Video[], o: Partial<Parameters<typeof buildShorts>[0]> = {}) => buildShorts({ videos, paths: [newPath('ai')], removed: new Set(), langs: ['hinglish', 'english'], today: '2026-12-25', ...o });
const titles = (v: Video[]) => v.map((x) => x.title);

test('3 minutes or less, and at least 10 seconds', () => {
  expect(titles(build([short('AI tip', { seconds: 180 }), short('AI lesson', { seconds: 181 }), short('AI flash', { seconds: 9 })]))).toEqual(['AI tip']);
});
test('the same checks as the feed: topic, clickbait, adverts, other apps, languages', () => {
  const c = { subject: 'content' as const };
  const list = [short('My holiday'), short('Earn $500 per day with AI'), short('AI course launching, enroll now'), short('CapCut transition trick', c), short('Best DJI camera for creators', c), short('AI tip in Telugu'), short('A better hook', c)];
  expect(titles(build(list, { paths: [newPath('ai'), newPath('content')] }))).toEqual(['A better hook']);
});
test('only followed subjects and chosen languages, and nothing from a search', () => {
  expect(build([short('A better hook', { subject: 'content' }), short('AI tip', { lang: 'english' }), short('AI tip', { found: true, lang: 'hinglish' })], { langs: ['hinglish'] })).toEqual([]);
});
test('seen and removed Shorts do not come back', () => {
  const [a, b, c] = [short('AI tip 1'), short('AI tip 2'), short('AI tip 3')] as [Video, Video, Video];
  expect(build([a, b, c], { paths: [{ ...newPath('ai'), done: [a.id] }], removed: new Set([b.id]) })).toEqual([c]);
});
test('the current step comes first', () => {
  const now = Array.from({ length: 5 }, (_, i) => short(`Prompting trick ${i}`)), later = Array.from({ length: 5 }, (_, i) => short(`LangGraph trick ${i}`));
  const r = titles(build([...later, ...now], { paths: [{ ...newPath('ai'), stepId: 'prompting' }] }));
  expect(r.slice(0, 5).every((t) => t.startsWith('Prompting'))).toBe(true);
});
test('two subjects take turns', () => {
  const list = [...Array.from({ length: 6 }, (_, i) => short(`AI tip ${i}`)), ...Array.from({ length: 6 }, (_, i) => short(`Editing trick ${i}`, { subject: 'content' }))];
  expect(build(list, { paths: [newPath('ai'), newPath('content')] }).slice(0, 6).map((v) => v.subject)).toEqual(['ai', 'content', 'ai', 'content', 'ai', 'content']);
});
test('steady for one day, no channel twice in a row while others are available', () => {
  const list = ['a', 'b', 'c'].flatMap((channelId) => Array.from({ length: 6 }, (_, i) => short(`AI tip ${channelId}${i}`, { channelId })));
  const r = build(list);
  expect(r).toEqual(build([...list].reverse()));
  for (let i = 1; i < 12; i++) expect(r[i]!.channelId).not.toBe(r[i - 1]!.channelId);
});
