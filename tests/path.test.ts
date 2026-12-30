import { expect, test } from 'vitest';
import { subject, VIDEO_LANG } from '../src/catalog/subjects';
import { finish, goTo, mainsFor, newPath, notDone, remaining } from '../src/feed/path';
import type { Lang, PathState, Step } from '../src/types';

const both: Lang[] = ['hinglish', 'english'];
const none = new Set<string>();
const steps = subject('ai').steps;
const first = steps[0]!;

test('a new path starts at the first step', () => expect(newPath('ai')).toEqual({ subject: 'ai', stepId: first.id, done: [], easy: false }));

test('only the last main lesson opens the next step', () => {
  let p = { ...newPath('ai'), easy: true };
  first.main.forEach((id, i) => {
    const r = finish(p, id, none, both, none);
    expect(r.opened).toBe(i === first.main.length - 1);
    p = r.path;
  });
  expect(p).toEqual({ subject: 'ai', stepId: steps[1]!.id, done: first.main, easy: false });
});
test('finishing an extra video never opens a step', () => {
  const p = { ...newPath('ai'), done: first.main };
  expect(finish(p, first.more[0]!, none, both, none).opened).toBe(false);
});
test('finishing twice counts once', () => {
  const p = finish(newPath('ai'), first.main[0]!, none, both, none).path;
  expect(finish(p, first.main[0]!, none, both, none).path.done).toEqual([first.main[0]]);
});
test('finishing the last step ends the path', () => {
  const last = steps.at(-1)!;
  let p = goTo(newPath('ai'), last.id);
  for (const id of last.main) p = finish(p, id, none, both, none).path;
  expect(p.stepId).toBe('end');
  expect(remaining(p, none, both, none)).toEqual([]);
});
test('a main lesson missing from YouTube does not block the step', () => {
  const [lost, ...rest] = first.main;
  const gone = new Set([lost!]);
  expect(mainsFor(first, both, gone)).not.toContain(lost);
  let p = newPath('ai');
  for (const id of rest) p = finish(p, id, none, both, gone).path;
  expect(p.stepId).toBe(steps[1]!.id);
});
test('a removed main lesson does not block the step either', () => {
  const [lost, ...rest] = first.main;
  let p = newPath('ai');
  for (const id of rest) p = finish(p, id, new Set([lost!]), both, none).path;
  expect(p.stepId).toBe(steps[1]!.id);
});
test('Hinglish only: English main lessons are not needed', () => {
  const ids = mainsFor(first, ['hinglish'], none);
  expect(ids.length).toBeGreaterThan(0);
  ids.forEach((id) => expect(VIDEO_LANG[id]).toBe('hinglish'));
});
test('a step with no main lesson in the chosen language uses all of them', () => {
  const step: Step = { ...first, main: first.main.filter((id) => VIDEO_LANG[id] === 'english') };
  expect(mainsFor(step, ['hinglish'], none)).toEqual(step.main);
});
test('moving to a step keeps finished lessons and turns easy off', () => {
  const p = goTo({ ...newPath('ai'), done: ['x'], easy: true }, steps[3]!.id);
  expect(p).toEqual({ subject: 'ai', stepId: steps[3]!.id, done: ['x'], easy: false });
});
test('a step that no longer exists in the app starts the path again, keeping finished lessons', () => {
  const p = { ...newPath('ai'), stepId: 'old-step', done: [first.main[0]!] };
  expect(remaining(p, none, both, none)).toEqual(first.main.slice(1));
});
test('a language can have its own series of main lessons', () => {
  const step: Step = { ...first, main: ['a', 'b'], only: { english: ['x', 'y'] } };
  expect(mainsFor(step, ['english'], none)).toEqual(['x', 'y']);
  expect(mainsFor(step, ['english'], new Set(['x']))).toEqual(['y']);
  expect(mainsFor(step, both, none)).toEqual(['a', 'b']);
});
test('when the teacher of the main lessons is hidden, the series in the other language takes over', () => {
  const step: Step = { ...first, main: ['a', 'b'], only: { english: ['x', 'y'] } };
  expect(mainsFor(step, both, new Set(['a', 'b']))).toEqual(['x', 'y']);
  expect(mainsFor(step, ['english'], new Set(['x', 'y']))).toEqual(['a', 'b']); // better than none
  expect(mainsFor({ ...first, main: ['a'], only: undefined }, both, new Set(['a']))).toEqual([]);
});

test('taking back Done: the video is not finished any more, and neither is a lesson it covered', () => {
  const [a, b, c] = first.main as [string, string, string];
  const p: PathState = { ...newPath('ai'), done: [a, 'other', b, c], covered: { [a]: 'other', [b]: 'another' } };
  expect(notDone(p, 'other')).toEqual({ ...newPath('ai'), done: [b, c], covered: { [b]: 'another' } });
  expect(notDone(p, b)).toEqual({ ...newPath('ai'), done: [a, 'other', c], covered: { [a]: 'other' } });
  expect(notDone(notDone(p, a), b)).toEqual({ ...newPath('ai'), done: ['other', c] });
  expect(notDone(p, 'unknown')).toBe(p);
});
test('taking back Done in a step that counts videos', () => {
  expect(notDone({ ...newPath('ai'), done: ['x', 'y'], count: 2 }, 'x', true)).toEqual({ ...newPath('ai'), done: ['y'], count: 1 });
  expect(notDone({ ...newPath('ai'), done: ['x'], count: 1 }, 'x', true)).toEqual(newPath('ai'));
  expect(notDone({ ...newPath('ai'), done: ['x'], count: 1 }, 'x', false)).toEqual({ ...newPath('ai'), count: 1 });
});
