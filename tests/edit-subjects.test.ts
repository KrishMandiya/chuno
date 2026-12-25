import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { makeBackup, readBackup, restoreBackup, type Backup } from '../src/backup/file';
import { CHANNELS } from '../src/catalog/channels';
import { LESSONS, setOwnSubjects, subject, SUBJECTS } from '../src/catalog/subjects';
import { buildFeed } from '../src/feed/build';
import { offFeed, teachersOf, withChannels } from '../src/feed/channels';
import { judge } from '../src/feed/judge';
import { finish, isPast, keepPlace, mainsFor, nextStep, newPath, stepIndex } from '../src/feed/path';
import { placeVideo } from '../src/feed/place';
import { openStore } from '../src/store/db';
import { applyEdit, changeSteps, isOriginal, knowSubjects, MAX_STEPS, removedSteps, type StepChange } from '../src/subjects/edit';
import { runUpdate } from '../src/sync/update';
import type { OwnSubject, PathState, SubjectEdit } from '../src/types';
import { video } from './helpers';

const none = new Set<string>(), langs = ['hinglish' as const, 'english' as const];
const ai = SUBJECTS[0]!, ids = (e: SubjectEdit) => applyEdit(e).steps.map((s) => s.id);
const all = ai.steps.map((s) => s.id);
let k = 0;
const edited = (...changes: StepChange[]): SubjectEdit => changes.reduce<SubjectEdit>((e, c) => changeSteps({ edit: e }, c, `new-${++k}`).shape.edit!, { id: 'ai' });
const know = (e: SubjectEdit) => { knowSubjects([], [e]); return subject('ai'); };
const at = (stepId: string, o: Partial<PathState> = {}): PathState => ({ ...newPath('ai'), stepId, ...o });
beforeEach(() => { k = 0; setOwnSubjects([]); });

/* Steps of a ready-made subject */
test('steps are moved, renamed, removed, added and brought back; the original is never touched', () => {
  const before = JSON.stringify(SUBJECTS);
  expect(ids(edited({ move: 'first-agent', to: 0 }))).toEqual(['first-agent', ...all.filter((x) => x !== 'first-agent')]);
  expect(applyEdit(edited({ rename: 'tools', name: ' My  tools ' })).steps[2]!.name).toBe('My tools');
  const without = edited({ remove: 'prompting' });
  expect(ids(without)).toEqual(all.filter((x) => x !== 'prompting'));
  expect(removedSteps(without).map((s) => s.name)).toEqual(['Prompting']);
  const more = edited({ add: 'Cursor' });
  expect(applyEdit(more).steps.at(-1)).toMatchObject({ id: expect.stringMatching(/^new-/), name: 'Cursor', main: [], own: true });
  expect(ids(edited({ remove: 'prompting' }, { back: 'prompting' }))).toEqual(all); // at its old place
  expect(ids(edited({ remove: 'understand' }, { back: 'understand' }))).toEqual(all);
  expect(JSON.stringify(SUBJECTS)).toBe(before);
});
test('what is the same as the original again is not kept as a change', () => {
  expect(isOriginal(edited({ move: 'first-agent', to: 0 }, { move: 'first-agent', to: all.indexOf('first-agent') }))).toBe(true);
  expect(isOriginal(edited({ rename: 'tools', name: 'X' }, { rename: 'tools', name: ai.steps[2]!.name }))).toBe(true);
  expect(isOriginal(edited({ lessons: 'tools', main: ['a'] }, { lessons: 'tools', main: undefined }))).toBe(true);
  expect(isOriginal(edited({ remove: 'tools' }))).toBe(false);
});
test('no empty or double names, not too many steps, and one step always stays', () => {
  expect(isOriginal(edited({ add: '  ' }, { add: 'prompting' }, { rename: 'tools', name: '' }, { rename: 'tools', name: 'Prompting' }))).toBe(true);
  expect(ids(edited(...Array.from({ length: 20 }, (_, i) => ({ add: `Step ${i}` }))))).toHaveLength(MAX_STEPS);
  expect(ids(edited(...all.map((remove) => ({ remove }))))).toHaveLength(1);
});
test('a step from an older version that is gone does no harm', () => {
  expect(ids({ id: 'ai', steps: [{ id: 'was-here' }, { id: 'tools' }] })).toEqual(['tools']);
  expect(ids({ id: 'ai', steps: [{ id: 'was-here' }] })).toEqual(all);
});

/* Where videos go */
test('another order of steps does not send a video to another step', () => {
  const titles = ['What is generative AI', 'Prompt engineering for ChatGPT', 'NotebookLM tutorial', 'n8n AI agent tutorial', 'Claude Code for beginners', 'LangChain agents course'];
  const names = () => titles.map((title) => subject('ai').steps[placeVideo(video({ title }))]?.name);
  const before = names();
  expect(before.filter(Boolean).length).toBeGreaterThan(4);
  const reverse = [...all].reverse();
  know({ id: 'ai', steps: reverse.map((id) => ({ id })) });
  expect(names()).toEqual(before);
});
test('videos and lessons of a removed step stay out everywhere', () => {
  const [lesson] = ai.steps[1]!.main, v = [video({ title: 'Prompt engineering tips for ChatGPT' }), video({ id: lesson!, title: 'x', picked: true })];
  expect(v.map((x) => judge(x).ok)).toEqual([true, true]);
  know(edited({ remove: 'prompting' }));
  expect(v.map((x) => judge(x).ok)).toEqual([false, false]);
  expect(judge(video({ title: 'Notebook LM and AI tools' })).ok).toBe(true);
});
test('a step of the person takes the videos with its words, also when no topic word is in the title', () => {
  const v = video({ title: 'Cursor in 20 minutes' });
  expect(judge(v).ok).toBe(false);
  know(edited({ add: 'Cursor' }));
  expect(placeVideo(v)).toBe(all.length);
  expect(judge(v).ok).toBe(true);
  expect(judge(video({ title: 'Cursor made me Rs. 10 lakh per month, earn money fast' })).ok).toBe(false); // hype stays out
});

/* Main lessons */
test('the person chooses the main lessons; ours stay as extra videos', () => {
  const old = ai.steps[0]!.main, s = know(edited({ lessons: 'understand', main: ['mylesson001', old[1]!] })).steps[0]!;
  expect(mainsFor(s, ['hinglish'], none)).toEqual(['mylesson001', old[1]]); // in every language
  expect(s.more).toEqual(expect.arrayContaining([old[0], old[2]]));
  const [mine, ours] = withChannels([video({ id: 'mylesson001', title: 'Anything', subject: 'content', found: true }), video({ id: old[0]!, title: 'x' })], [], ['ai', 'content']);
  expect(mine).toMatchObject({ subject: 'ai', picked: true, found: true });
  expect([placeVideo(mine!), placeVideo(ours!)]).toEqual([0, 0]);
  const feed = buildFeed({ videos: [mine!, ours!], paths: [newPath('ai')], removed: none, langs, gone: none, day: 'd' });
  expect(feed.map((f) => [f.video.id, f.why])).toEqual([['mylesson001', 'main'], [old[0], 'step']]);
});
test('a lesson of a stranger does not stay in the feed after the person takes it out', () => {
  know(edited({ lessons: 'understand', main: ['mylesson001'] }));
  const [v] = withChannels([video({ id: 'mylesson001', title: 'What is generative AI', found: true })], [], ['ai']);
  setOwnSubjects([]);
  const [now] = withChannels([v!], [], ['ai']);
  expect(now).toMatchObject({ picked: false, found: true });
  expect(buildFeed({ videos: [now!], paths: [newPath('ai')], removed: none, langs, gone: none, day: 'd' })).toEqual([]);
});
test('without main lessons any 5 fitting videos open the next step, and the last step stays open', () => {
  know(edited({ add: 'Cursor' }, { move: 'new-1', to: 0 }));
  let p = at('new-1'), opened = false;
  for (let i = 0; i < 5; i++) ({ path: p, opened } = finish(p, `v${i}`, none, langs, none, true));
  expect([opened, p.stepId]).toEqual([true, 'understand']);
  know(edited({ add: 'Cursor' }));
  p = at('new-2');
  for (let i = 0; i < 9; i++) ({ path: p, opened } = finish(p, `w${i}`, none, langs, none, true));
  expect([opened, p.stepId]).toEqual([false, 'new-2']);
});

/* The place of the person */
test('a step that is moved to the front is learned now, and finished steps do not open again', () => {
  const steps = (e: SubjectEdit) => applyEdit(e).steps;
  const first = edited({ move: 'first-agent', to: 0 });
  expect(keepPlace(at('understand'), ai.steps, steps(first)).stepId).toBe('first-agent');
  // In the middle: understand and prompting are done.
  const p = keepPlace(at('tools'), ai.steps, steps(first));
  know(first);
  expect(p).toMatchObject({ stepId: 'first-agent', past: ['understand', 'prompting'] });
  expect(nextStep(p)!.id).toBe('tools');
  expect(['understand', 'prompting', 'tools', 'first-agent'].map((id) => isPast(p, id))).toEqual([true, true, false, false]);
});
test('moving later steps, or renaming, keeps the place', () => {
  const p = at('tools', { count: 2 });
  expect(keepPlace(p, ai.steps, applyEdit(edited({ move: 'ai-engineer', to: 3 })).steps)).toEqual(p);
  expect(keepPlace(p, ai.steps, applyEdit(edited({ rename: 'tools', name: 'X' })).steps)).toEqual(p);
});
test('when the current step is removed, the next one comes; a new step reopens a finished path', () => {
  const after = (e: SubjectEdit, p: PathState) => keepPlace(p, ai.steps, applyEdit(e).steps).stepId;
  expect(after(edited({ remove: 'tools' }), at('tools'))).toBe(all[3]);
  expect(after(edited({ remove: all.at(-1)! }), at(all.at(-1)!))).toBe('end');
  expect(after(edited({ add: 'Cursor' }), at('end'))).toBe('new-3');
  expect(after(edited({ move: 'tools', to: 0 }), at('end'))).toBe('end');
});

/* An own subject is changed in the same way */
const photo: OwnSubject = { id: 'my-1', name: 'Photoshop', teachers: [{ id: 'UCgfx', lang: 'english' }], steps: ['Layers', 'Masks'], mains: { layers: ['a', 'b'] }, more: { layers: ['c'] }, madeAt: 1 };
const own = (o: OwnSubject, c: StepChange) => { const r = changeSteps({ own: o }, c, ''); return { ...r.shape.own!, renamed: r.renamed }; };
test('own steps: main lessons go along with a new name, what was searched does not, and all leave with their step', () => {
  expect(own(photo, { rename: 'layers', name: 'Layer basics' })).toMatchObject({ steps: ['Layer basics', 'Masks'], mains: { 'layer basics': ['a', 'b'] }, more: {}, renamed: { from: 'layers', to: 'layer basics' } });
  expect(own(photo, { remove: 'layers' })).toMatchObject({ steps: ['Masks'], mains: {}, more: {} });
  expect(own(photo, { move: 'masks', to: 0 }).steps).toEqual(['Masks', 'Layers']);
  expect(own(photo, { rename: 'layers', name: 'masks' }).steps).toEqual(['Layers', 'Masks']);
  expect(own({ ...photo, steps: [] }, { lessons: 'easy', main: ['z'] }).mains).toMatchObject({ easy: ['z'] });
});
test('main lessons in an own subject open its next step', () => {
  knowSubjects([photo], []);
  let p: PathState = { ...newPath('my-1') };
  p = finish(p, 'a', none, langs, none, true).path;
  expect(finish(p, 'b', none, langs, none, true)).toMatchObject({ opened: true, path: { stepId: 'masks' } });
});

/* Teachers */
test('a teacher can leave one subject and stay in another', () => {
  const t = CHANNELS.find((c) => c.name === 'CodeWithHarry')!, e: SubjectEdit = { id: 'programming', without: [t.id] };
  expect(t.subjects.length).toBeGreaterThan(1);
  expect(teachersOf(['programming'], [], [], [e]).has(t.id)).toBe(false);
  const other = t.subjects.find((s) => s !== 'programming')!;
  expect(teachersOf([other], [], [], [e]).has(t.id)).toBe(true);
  const python = video({ title: 'Python loops', channelId: t.id, subject: 'programming' }), more = video({ title: 'x', channelId: t.id, subject: other });
  expect([...offFeed(none, [], [[python, more]], [e])]).toEqual([python.id]);
});

/* Saving, updating and backup */
test('an update reads the lessons the person chose, and none of a removed step', async () => {
  const store = await openStore('edit-update'), asked: string[] = [];
  await store.saveSettings({ key: 'k', privacyAt: 1, subjects: ['ai'], langs });
  await store.saveEdit(edited({ remove: 'prompting' }, { lessons: 'understand', main: ['mylesson001'] }));
  await runUpdate({ store, now: () => 1e12, online: () => true, client: { get: async (path, p) => { if (path === 'videos') asked.push(...p.id!.split(',')); return { items: [] } as never; } } });
  expect(asked[0]).toBe('mylesson001');
  expect(asked).toContain(ai.steps[0]!.main[0]);
  expect(asked).not.toContain(ai.steps[1]!.main[0]);
});
test('a backup keeps the changes, and damaged ones do no harm', async () => {
  const a = await openStore('edit-backup-a'), b = await openStore('edit-backup-b');
  const e: SubjectEdit = { ...edited({ add: 'Cursor' }, { move: 'new-1', to: 0 }, { lessons: 'tools', main: ['mylesson001'] }), name: 'My AI', without: [CHANNELS.find((c) => c.subjects.includes('ai'))!.id] };
  await a.saveEdit(e);
  await a.saveSubject(photo);
  await a.savePath(at('new-1', { past: ['understand'] }));
  const text = JSON.stringify(await makeBackup(a, 1));
  await restoreBackup(b, readBackup(text) as Backup);
  expect(await b.edits()).toEqual([e]);
  expect((await b.subjects())[0]).toMatchObject({ steps: photo.steps }); // lessons with wrong IDs are left out
  expect((await b.paths())[0]).toMatchObject({ stepId: 'new-1', past: ['understand'] });
  const bad = readBackup(JSON.stringify({ app: 'chuno', version: 1, edits: [{ id: 'nothing' }, { id: 'ai', steps: [{ id: 'tools' }, { id: 'tools' }, { id: '<b>' }, { id: 'new-2' }, 7], name: 5, without: ['x'] }] })) as Backup;
  expect(bad.edits).toEqual([{ id: 'ai', steps: [{ id: 'tools' }] }]);
  expect((readBackup(JSON.stringify({ app: 'chuno', version: 1 })) as Backup).edits).toEqual([]); // an older backup
});
test('every lesson of the catalog still knows its step', () => {
  for (const [id, { subject: s, step }] of LESSONS) expect(subject(s).steps[placeVideo(video({ id, subject: s, picked: true }))]?.id).toBe(step);
  expect(stepIndex(at('tools'))).toBe(2);
});
