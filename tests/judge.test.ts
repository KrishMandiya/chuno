import { expect, test } from 'vitest';
import { judge } from '../src/feed/judge';
import type { Video } from '../src/types';
import { video } from './helpers';

const ai = (title: string, o: Partial<Video> = {}) => judge(video({ title, ...o }));
const content = (title: string, o: Partial<Video> = {}) => judge(video({ title, subject: 'content', ...o }));
const no = (why: string) => ({ ok: false, why });
const whole = 'UCCWi3hpnq_Pe03nGxuS7isg'; // CampusX

test.each([
  ['an agent lesson', ai('Build your first AI agent')],
  ['a Hinglish title', ai('AI agent kya hai? पूरी जानकारी')],
  ['a topic only in the tags', ai('Lecture 12: memory', { tags: ['langchain'] })],
  ['harness engineering, which is about agents', ai('What is harness engineering?')],
  ['video hooks', content('5 hooks that work')],
  ['a Hinglish script lesson', content('Script kaise likhe')],
  ['camera movement', content('Camera movements that tell a story')],
  ['any title from a channel that is all about the subject', ai('Tutorial 10: word vectors', { channelId: whole })],
])('lets in %s', (_, verdict) => expect(verdict).toEqual({ ok: true }));

test.each([
  ['"said", which only contains the letters ai', ai('What he said about cricket'), 'off-topic'],
  ['a real estate agent', ai('How to be a real estate agent'), 'different meaning'],
  ['React hooks', content('React hooks explained'), 'different meaning'],
  ['a Python script', content('Write a python script'), 'different meaning'],
  ['money promises in dollars', ai('Earn $500 per day with AI'), 'clickbait'],
  ['money promises in rupees', ai('AI se ₹5000 per day'), 'clickbait'],
  ['hype', ai('HOLY SH*T.. an AI built me a game'), 'clickbait'],
  ['course adverts', ai('Launching 6 New AI Courses! + Diwali Discounts'), 'advert'],
  ['gadget reviews', content('Best DJI action camera for creators'), 'gadget'],
])('keeps out %s', (_, verdict, why) => expect(verdict).toEqual(no(why)));

test('3 minutes is a Short, 3 minutes and 1 second is not', () => {
  expect(ai('AI prompts', { seconds: 180 })).toEqual(no('short'));
  expect(ai('AI prompts', { seconds: 181 })).toEqual({ ok: true });
});
test('lessons chosen by a person skip the word rules', () => {
  expect(content('The First 10 Pages', { picked: true })).toEqual({ ok: true });
});
