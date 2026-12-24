import { expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { COURSES, LISTS } from '../src/catalog/playlists';
import { SUBJECTS, VIDEO_LANG, pickedIds, subject } from '../src/catalog/subjects';
import { mainsFor } from '../src/feed/path';
import type { Lang } from '../src/types';

const none = new Set<string>();
const fresh = SUBJECTS.filter((s) => s.lessonsOnly); // chosen in phase 8

test('every subject has 6 steps with 3 to 5 main lessons', () => {
  expect(SUBJECTS.map((s) => s.name)).toEqual(['AI', 'Content', 'Programming', 'AI/ML', 'Business']);
  for (const s of SUBJECTS) {
    expect(s.steps).toHaveLength(6);
    for (const x of s.steps) for (const list of [x.main, ...Object.values(x.only ?? {})]) {
      expect(list.length, x.name).toBeGreaterThanOrEqual(3);
      expect(list.length, x.name).toBeLessThanOrEqual(5);
    }
  }
});
test('step names are the approved ones', () => {
  expect(subject('ai').steps.map((s) => s.name)).toEqual(['Understand AI', 'Prompting', 'Useful AI tools', 'First agent, without code', 'Claude Code', 'Agents with code']);
  expect(subject('content').steps.map((s) => s.name)).toEqual(['Start editing', 'Learn Premiere Pro', 'Make edits look better', 'Hooks', 'Scripts', 'Storytelling']);
});
test('step IDs are unique', () => {
  const ids = SUBJECTS.flatMap((s) => s.steps.map((x) => x.id));
  expect(new Set(ids).size).toBe(ids.length);
});
test('no lesson is chosen twice, and IDs look right', () => {
  const ids = pickedIds();
  expect(new Set(ids).size).toBe(ids.length);
  ids.forEach((i) => expect(i).toMatch(/^[\w-]{11}$/));
  // The same lesson may be in the lists of one step, but never in two steps.
  const steps = SUBJECTS.flatMap((s) => s.steps.map((x) => new Set([...x.main, ...x.more, ...Object.values(x.only ?? {}).flat()])));
  const all = steps.flatMap((s) => [...s]);
  expect(all.filter((i, k) => all.indexOf(i) !== k)).toEqual([]);
});
test('every chosen lesson has a language', () => {
  pickedIds().forEach((i) => expect(VIDEO_LANG[i], i).toMatch(/^(hinglish|english)$/));
});
test('in the new subjects each language has a full series of its own', () => {
  for (const s of fresh) for (const x of s.steps) for (const lang of ['hinglish', 'english'] as Lang[]) {
    const mains = mainsFor(x, [lang], none);
    expect(mains.length, `${x.name}, ${lang}`).toBeGreaterThanOrEqual(3);
    mains.forEach((id) => expect(VIDEO_LANG[id], `${x.name}, ${id}`).toBe(lang));
  }
});
test('channel IDs are unique and look right, and every subject has teachers', () => {
  expect(new Set(CHANNELS.map((c) => c.id)).size).toBe(CHANNELS.length);
  expect(new Set(CHANNELS.map((c) => c.id.slice(2, 8))).size).toBe(CHANNELS.length); // the tests tell them apart by this
  CHANNELS.forEach((c) => { expect(c.id).toMatch(/^UC[\w-]{22}$/); expect(c.subjects.length, c.name).toBeGreaterThan(0); });
  for (const s of SUBJECTS) expect(CHANNELS.filter((c) => c.subjects.includes(s.id as never)).length, s.name).toBeGreaterThanOrEqual(5);
});
test('the three questioned channels are included', () => {
  for (const n of ['IBM Technology', 'StudioBinder', 'Lessons from the Screenplay']) expect(CHANNELS.some((c) => c.name === n), n).toBe(true);
});
test('courses belong to a real step, and IDs look right', () => {
  const all = [...COURSES, ...LISTS];
  expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
  for (const l of LISTS) { expect(l.id).toMatch(/^PL[\w-]{16,40}$/); expect(CHANNELS.find((c) => c.name === l.by)?.subjects, l.by).toContain(l.subject); }
  for (const c of COURSES) {
    expect(c.id, c.name).toMatch(/^PL[\w-]{16,40}$/);
    for (const place of [c, ...(c.also ?? [])]) expect(subject(place.subject).steps.some((s) => s.id === place.step), c.name).toBe(true);
    (c.skip ?? []).forEach((id) => expect(id).toMatch(/^[\w-]{11}$/));
  }
  for (const s of fresh) expect(COURSES.filter((c) => c.subject === s.id).length, s.name).toBeGreaterThanOrEqual(4);
});
