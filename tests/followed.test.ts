import { expect, test } from 'vitest';
import { focusOf, follow, setFocus } from '../src/subjects/followed';
import type { Settings, SubjectId } from '../src/types';

const s = (subjects: SubjectId[], focus?: SubjectId[]): Settings => ({ key: 'k', privacyAt: 1, langs: ['english'], subjects, ...(focus ? { focus } : {}) });

test('AI and Content are in focus until the person chooses', () => {
  expect(focusOf(s(['ai', 'content', 'business']))).toEqual(['ai', 'content']);
  expect(focusOf(s(['content', 'business', 'aiml']))).toEqual(['content']);
  expect(focusOf(s(['ai', 'content', 'business'], []))).toEqual([]);
});
test('two subjects always share the feed equally', () => {
  expect(focusOf(s(['ai', 'business']))).toEqual([]);
  expect(focusOf(s(['ai', 'business'], ['ai']))).toEqual([]);
});
test('subjects keep the order of the list, and own subjects come last', () => {
  expect(follow(s(['business', 'my-20']), 'ai', true).subjects).toEqual(['ai', 'business', 'my-20']);
  expect(follow(s(['ai', 'my-20']), 'my-3', true).subjects).toEqual(['ai', 'my-3', 'my-20']);
});
test('no more than 5, none is possible, and focus goes with its subject', () => {
  const five = s(['ai', 'content', 'programming', 'aiml', 'business'], ['aiml', 'ai']);
  expect(follow(five, 'my-1', true)).toBe(five);
  expect(follow(s(['ai']), 'ai', false).subjects).toEqual([]);
  expect(follow(five, 'aiml', false)).toMatchObject({ subjects: ['ai', 'content', 'programming', 'business'], focus: ['ai'] });
});
test('a third subject in focus takes the place of the first', () => {
  const all: SubjectId[] = ['ai', 'content', 'business'];
  expect(setFocus(s(all), 'business', true).focus).toEqual(['content', 'business']);
  expect(setFocus(s(all, ['content', 'business']), 'content', false).focus).toEqual(['business']);
});
