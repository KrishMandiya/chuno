import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { level, placeVideo } from '../src/feed/place';
import { video } from './helpers';

const ai = (title: string) => placeVideo(video({ title }));
const content = (title: string) => placeVideo(video({ title, subject: 'content' }));

test.each([
  ['What is generative AI?', 0], ['How LLMs work', 0], ['5 prompting rules', 1], ['The best AI tools this year', 2], ['NotebookLM in 20 minutes', 2],
  ['n8n for beginners', 3], ['Claude Code from zero', 4], ['LangGraph memory', 5], ['Building AI agents with memory', 5],
])('AI: "%s" goes to step index %i', (t, k) => expect(ai(t)).toBe(k));
test.each([
  ['How to start video editing', 0], ['Premiere Pro timeline explained', 1], ['Sound design for videos', 2], ['A hook in the first 3 seconds', 3], ['How I write a script', 4], ['Storytelling for short videos', 5],
])('Content: "%s" goes to step index %i', (t, k) => expect(content(t)).toBe(k));

test('AI code review is not "What is AI"', () => expect(ai('What is AI code review?')).toBe(-1));
test('prompt injection is security, not prompting', () => expect(ai('Prompt injection attacks')).toBe(-1));
test('other editing apps and phone editing stay out', () => {
  expect(content('DaVinci Resolve colour grading')).toBe(-1);
  expect(content('CapCut storytelling')).toBe(-1);
  expect(content('Sound design on mobile')).toBe(-1);
});
test('other languages stay out', () => expect(content('Premiere Pro full course Telugu')).toBe(-1));
test('money titles stay out', () => expect(ai('Sell n8n agents for $10k')).toBe(-1));
test('old AI videos stay out, but old editing videos may stay', () => {
  expect(placeVideo(video({ title: 'Prompt engineering basics', published: '2024-12-31' }))).toBe(-1);
  expect(placeVideo(video({ title: 'Prompt engineering basics', published: '2025-01-01' }))).toBe(1);
  expect(placeVideo(video({ title: 'Sound design basics', subject: 'content', published: '2021-01-01' }))).toBe(2);
});
test('a chosen lesson goes to its own step whatever its title or age', () => {
  const id = subject('content').steps[5]!.more[0]!;
  expect(placeVideo(video({ id, subject: 'content', title: 'Anything', published: '2016-01-01', picked: true }))).toBe(5);
});
test('level: easy, normal, hard', () => {
  expect(level(video({ title: 'Prompting for beginners', seconds: 1500 }))).toBe(0);
  expect(level(video({ title: 'Prompting', seconds: 719 }))).toBe(0);
  expect(level(video({ title: 'Prompting', seconds: 1500 }))).toBe(1);
  expect(level(video({ title: 'Advanced prompting', seconds: 600 }))).toBe(2);
  expect(level(video({ title: 'Prompting', seconds: 5401 }))).toBe(2);
});
test('one chosen roadmap is enough: other "how to learn AI" videos stay out', () => {
  expect(ai('The complete AI roadmap for this year')).toBe(-1);
  expect(ai('The right way to learn AI')).toBe(-1);
  expect(placeVideo(video({ id: 'mn0agTT8lG8', title: 'An AI roadmap', picked: true }))).toBe(0);
});
