import { expect, test } from 'vitest';
import { searchOwn } from '../src/search/own';
import type { Video } from '../src/types';
import { video } from './helpers';

const all = { subjects: ['ai' as const, 'content' as const], langs: ['hinglish' as const, 'english' as const] };
const v = (title: string, o: Partial<Video> = {}) => video({ title, ...o });
const titles = (videos: Video[], text: string, o = all) => searchOwn(videos, text, o).map((x) => x.title);

test('the start of a word is enough, in any order', () => {
  const list = [v('Video editing for beginners'), v('Prompting rules'), v('Credit cards')];
  expect(titles(list, 'edit')).toEqual(['Video editing for beginners']);
  expect(titles(list, 'BEGINNERS video')).toEqual(['Video editing for beginners']);
});
test('every word must match', () => expect(titles([v('Claude Code skills'), v('Claude in 10 minutes')], 'claude skills')).toEqual(['Claude Code skills']));
test('small words are ignored, in English and Hinglish', () => {
  const list = [v('Script writing formula')];
  expect(titles(list, 'how to script a formula')).toHaveLength(1);
  expect(titles(list, 'script kaise kare')).toHaveLength(1);
});
test('only small words still search for them', () => expect(titles([v('AI kya hai'), v('Prompting')], 'kya hai')).toEqual(['AI kya hai']));
test('title matches come before tags, channels and topics', () => {
  const list = [v('Lesson 1', { tags: ['hooks'] }), v('Lesson 2', { channelTitle: 'Hooks Academy' }), v('Lesson 3', { chapters: [{ at: 60, name: 'Writing hooks' }] }), v('Hooks that work')];
  const r = titles(list, 'hooks');
  expect(r[0]).toBe('Hooks that work');
  expect(r.slice(1).sort()).toEqual(['Lesson 1', 'Lesson 2', 'Lesson 3']);
});
test('the exact words together come first', () => expect(titles([v('Code with Claude and more code'), v('Learn Claude Code')], 'claude code')[0]).toBe('Learn Claude Code'));
test('written together or apart', () => {
  expect(titles([v('LangGraph memory')], 'lang graph')).toHaveLength(1);
  expect(titles([v('Lang Graph memory')], 'langgraph')).toHaveLength(1);
});
test('common words in Hindi script', () => expect(titles([v('वीडियो एडिटिंग सीखो'), v('AI tools')], 'editing')).toEqual(['वीडियो एडिटिंग सीखो']));
test('only followed subjects and chosen languages', () => {
  const list = [v('Hooks A', { subject: 'content', lang: 'english' }), v('Hooks B', { subject: 'content', lang: 'hinglish' }), v('Hooks C', { subject: 'ai' })];
  expect(titles(list, 'hooks', { subjects: ['content'], langs: ['hinglish'] })).toEqual(['Hooks B']);
});
test('no Shorts, adverts or money promises', () => {
  expect(titles([v('AI prompts', { seconds: 180 }), v('AI course launching, enroll now'), v('Earn $500 per day with AI')], 'ai')).toEqual([]);
});
test('videos that are not in any step can still be found', () => expect(titles([v('Quantisation of language models')], 'quantisation')).toHaveLength(1));
test('newer first when equal', () => expect(titles([v('Hooks old', { published: '2020-01-01' }), v('Hooks new', { published: '2026-01-01' })], 'hooks')).toEqual(['Hooks new', 'Hooks old']));
test('empty text finds nothing', () => { expect(titles([v('AI')], '   ')).toEqual([]); expect(titles([v('AI')], '?!')).toEqual([]); });
test('words that mean something in JavaScript are ordinary words', () => {
  const list = [v('Python constructor explained'), v('Hooks', { tags: ['constructor', 'toString', '__proto__', 'valueOf'] })];
  expect(titles(list, 'hooks')).toEqual(['Hooks']);
  expect(titles(list, 'constructor')).toEqual(['Python constructor explained', 'Hooks']);
  expect(titles(list, 'toString')).toEqual(['Hooks']);
});
test('word endings do not matter', () => {
  const list = [v('Keyframing in depth'), v('One hook formula'), v('The story behind it'), v('Salary talk')];
  expect(titles(list, 'keyframes')).toEqual(['Keyframing in depth']);
  expect(titles(list, 'hooks')).toEqual(['One hook formula']);
  expect(titles(list, 'stories')).toEqual(['The story behind it']);
  expect(titles(list, 'sales')).toEqual([]);
});
test('one word written apart, next to other words', () => expect(titles([v('Key frames | Class 8 | Premiere Pro')], 'premiere pro keyframes')).toHaveLength(1));
test('Hinglish verbs are small words too', () => expect(titles([v('My script formula')], 'script kaise likhe')).toHaveLength(1));
test('two words that the title writes as one', () => {
  expect(titles([v('Key frames | Class 8 #keyframing #premierepro'), v('Premiere night')], 'premiere pro keyframes')).toEqual(['Key frames | Class 8 #keyframing #premierepro']);
});
