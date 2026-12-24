import { expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { COURSES } from '../src/catalog/playlists';
import { SUBJECTS, VIDEO_LANG, pickedIds, subject } from '../src/catalog/subjects';

test('every subject has 6 steps with 3 to 5 main lessons', () => {
  for (const s of SUBJECTS) {
    expect(s.steps).toHaveLength(6);
    for (const x of s.steps) {
      expect(x.main.length).toBeGreaterThanOrEqual(3);
      expect(x.main.length).toBeLessThanOrEqual(5);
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
});
test('every chosen lesson has a language', () => {
  pickedIds().forEach((i) => expect(VIDEO_LANG[i], i).toMatch(/^(hinglish|english)$/));
});
test('channel IDs are unique and look right', () => {
  expect(CHANNELS).toHaveLength(19);
  expect(new Set(CHANNELS.map((c) => c.id)).size).toBe(CHANNELS.length);
  CHANNELS.forEach((c) => expect(c.id).toMatch(/^UC[\w-]{22}$/));
});
test('the three questioned channels are included', () => {
  for (const n of ['IBM Technology', 'StudioBinder', 'Lessons from the Screenplay']) expect(CHANNELS.some((c) => c.name === n), n).toBe(true);
});
test('courses belong to a real step, and IDs look right', () => {
  expect(new Set(COURSES.map((c) => c.id)).size).toBe(COURSES.length);
  for (const c of COURSES) {
    expect(c.id, c.name).toMatch(/^PL[\w-]{16,40}$/);
    expect(subject(c.subject).steps.some((s) => s.id === c.step), c.name).toBe(true);
    (c.skip ?? []).forEach((id) => expect(id).toMatch(/^[\w-]{11}$/));
  }
});
