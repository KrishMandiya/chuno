import 'fake-indexeddb/auto';
import { act, cleanup, render, waitFor } from '@testing-library/preact';
import { afterEach, expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { COURSES } from '../src/catalog/playlists';
import { isChosen, LESSONS, setOwnSubjects, subject, SUBJECTS } from '../src/catalog/subjects';
import { coursesInOrder } from '../src/courses/build';
import { buildExplore } from '../src/explore/build';
import { makeTopic } from '../src/explore/topics';
import { buildFeed } from '../src/feed/build';
import { teachersOf } from '../src/feed/channels';
import { mainsFor, stepIndex } from '../src/feed/path';
import { createPlaces } from '../src/player/place';
import { buildShorts } from '../src/shorts/build';
import { openStore } from '../src/store/db';
import { focusOf, follow, MAX_FOCUS, MAX_FOLLOWED, setFocus } from '../src/subjects/followed';
import { removedSteps } from '../src/subjects/edit';
import type { SubjectId, Video } from '../src/types';
import { canCover, pathOf, progress, useAppData, type AppData, type Data } from '../src/ui/data';
import { NOW, settings } from './app-helpers';
import { catalogVideos, video } from './helpers';

/**
 * Uses the app at random, thousands of times, and checks after every step what must always be true.
 * A failure prints its number, and the same number always does the same things.
 */
const PEOPLE = 24, ACTIONS = 45;
const CAN_UNDO = new Set(['done', 'not done', 'cover', 'done explore', 'not useful', 'too hard', 'show all', 'skip', 'jump', 'remove topic', 'remove lesson', 'remove step', 'remove from History', 'delete note', 'answer line', 'delete line']);
afterEach(() => { cleanup(); setOwnSubjects([]); });

/** The same numbers for the same seed. */
function dice(seed: number) {
  let s = seed;
  const next = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { chance: (p: number) => next() < p, of: <T,>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!, upTo: (n: number) => Math.floor(next() * n) };
}
const TITLES: Record<string, string[]> = {
  ai: ['What is generative AI', 'Prompting rules', 'n8n for beginners', 'Claude Code tip', 'LangGraph memory', 'AI news of the week'], content: ['How to start video editing', 'Premiere Pro timeline', 'A better hook', 'How I write a script', 'My new camera'],
  programming: ['Python variables', 'Python loops', 'Python dictionaries', 'Python classes', 'Binary search explained', 'My desk'], aiml: ['What is machine learning', 'Pandas for beginners', 'Logistic regression', 'Backpropagation explained', 'Attention in transformers'], business: ['What is a business model', 'How to price your work', 'Handling objections in sales', 'How to hire', 'How I got rich'],
  communication: ['Spoken English for beginners', 'Think in English', 'Voice modulation techniques', 'Active listening skills', 'How to start a speech', 'How to say no politely', 'My trip to Goa'],
};
const uploads: Video[] = CHANNELS.flatMap((c, k) => c.subjects.flatMap((s) => TITLES[s]!.map((title, i) => video({ id: `up${String(k).padStart(2, '0')}${s.slice(0, 2)}${String(i).padStart(5, '0')}`, title: `${title} ${k}`, channelId: c.id, channelTitle: c.name, subject: c.subjects[0]!, lang: c.lang, seconds: i % 5 === 4 ? 60 : 900, fetchedAt: NOW }))));
const strangers = Array.from({ length: 30 }, (_, i) => video({ id: `other${String(i).padStart(6, '0')}`, title: ['Photoshop layers', 'Knife skills', 'AI agents'][i % 3]!, channelId: `UCstranger${i % 4}`, found: true, fetchedAt: NOW }));
const POOL = [...catalogVideos(NOW), ...uploads, ...strangers.slice(0, 15)];

const feedOf = (d: Data, shown: SubjectId[]) => buildFeed({ videos: [...d.videos.values()], paths: shown.map((s) => pathOf(d, s)), removed: d.removed, langs: d.settings!.langs, gone: d.gone, day: 'x', focus: focusOf(d.settings!), courses: coursesInOrder(d.playlists, d.videos) });
const exploreOf = (d: Data, shown: SubjectId[]) => buildExplore({ videos: d.videos.values(), topics: d.topics.map((topic) => ({ topic, videos: [] })), paths: shown.map((s) => pathOf(d, s)), removed: d.removed, langs: d.settings!.langs, today: '2026-12-25' });
const shortsOf = (d: Data) => buildShorts({ videos: d.videos.values(), paths: d.settings!.subjects.map((s) => pathOf(d, s)), removed: d.removed, langs: d.settings!.langs, today: '2026-12-25' });
const doneOf = (d: Data) => new Set(d.paths.flatMap((p) => p.done));

/** What must be true at any moment. */
function check(d: Data) {
  const { subjects, langs } = d.settings!, done = doneOf(d), hidden = new Set(d.channels.filter((c) => c.choice === 'hidden').map((c) => c.id));
  expect(subjects.length).toBeLessThanOrEqual(MAX_FOLLOWED);
  expect(new Set(subjects).size).toBe(subjects.length);
  expect(focusOf(d.settings!).length).toBeLessThanOrEqual(MAX_FOCUS);
  const feed = feedOf(d, subjects);
  for (const [name, list] of [['feed', feed.map((x) => x.video)], ['explore', exploreOf(d, subjects).map((x) => x.video)], ['shorts', shortsOf(d)]] as const) {
    expect(new Set(list.map((v) => v.id)).size, `${name}: no video twice`).toBe(list.length);
    for (const v of list) {
      if (done.has(v.id) || d.refused.has(v.id) || hidden.has(v.channelId) || !subjects.includes(v.subject)) throw new Error(`${name} shows ${v.id} "${v.title}" (${v.subject}): done ${done.has(v.id)}, refused ${d.refused.has(v.id)}, hidden ${hidden.has(v.channelId)}, followed ${subjects.includes(v.subject)}`);
      if (!langs.includes(v.lang) && !LESSONS.has(v.id) && !isChosen(v.id)) throw new Error(`${name} shows ${v.id} in another language`);
    }
  }
  for (const s of subjects) {
    const path = pathOf(d, s), { steps } = subject(s), k = stepIndex(path), p = progress(d, s), mine = feed.filter((x) => x.video.subject === s);
    expect(k).toBeGreaterThanOrEqual(0);
    expect(k).toBeLessThanOrEqual(steps.length);
    expect(p.done).toBeLessThanOrEqual(p.all);
    if (!steps[k]) { expect(mine).toEqual([]); continue; }
    // Main lessons first, in their order, and nothing of a later step except its main lessons.
    const mains = mine.filter((x) => x.why === 'main').map((x) => x.video.id);
    expect(mains).toEqual(mainsFor(steps[k]!, langs, d.gone).filter((id) => mains.includes(id)));
    const firstExtra = mine.findIndex((x) => x.why === 'step'), lastMain = mine.findLastIndex((x) => x.why === 'main');
    if (firstExtra >= 0) expect(lastMain).toBeLessThan(firstExtra);
  }
}
const sorted = <T extends object>(list: T[], key: (x: T) => string) => [...list].sort((a, b) => (key(a) < key(b) ? -1 : 1));
/** Everything a person made, in a fixed order, to compare the screen with what is saved. */
const own = (d: Data) => ({
  settings: d.settings, paths: sorted(d.paths, (p) => p.subject).filter((p) => p.done.length || p.easy || p.count || p.stepId !== subject(p.subject).steps[0]!.id).map(({ count = 0, ...p }) => ({ ...p, count })), refused: [...d.refused].sort(), saved: sorted(d.saved, (s) => s.id),
  courses: sorted(d.courses, (c) => c.id), topics: sorted(d.topics, (t) => t.id), mine: d.mine, edits: sorted(d.edits, (e) => e.id), channels: sorted(d.channels, (c) => c.id), places: sorted([...d.places.values()], (p) => p.id), history: sorted([...d.history.values()], (w) => w.id), notes: sorted([...d.notes.values()], (n) => n.id), revise: sorted([...d.revise.values()], (x) => x.id), practice: sorted([...d.practice.values()], (x) => x.id), plan: d.plan,
});

async function person(seed: number) {
  const r = dice(seed), store = await openStore(`random-${seed}`);
  let time = NOW;
  const now = () => ++time;
  await store.saveSettings({ ...settings, subjects: ['ai', 'content'] });
  await store.putVideos(POOL);
  await store.savePlaylist({ id: COURSES[0]!.id, ids: uploads.slice(0, 5).map((v) => v.id), fetchedAt: NOW });
  localStorage.clear();
  let app!: AppData | null;
  const places = createPlaces({ store, quick: localStorage, now });
  const Probe = () => { app = useAppData(store, places, now); return null; };
  render(<Probe />);
  await waitFor(() => expect(app).toBeTruthy());
  const d = () => app!.current(), did: string[] = [];
  const some = () => (d().settings!.subjects.length ? r.of(d().settings!.subjects) : 'ai'), anyStep = (s: SubjectId) => r.of(subject(s).steps).id;

  const actions: [string, () => unknown][] = [
    ['done', () => { const f = feedOf(d(), d().settings!.subjects); if (f.length) return app!.done(f[r.upTo(Math.min(f.length, 6))]!.video.id); }],
    ['done', () => { const f = feedOf(d(), d().settings!.subjects); if (f.length) return app!.done(f[0]!.video.id); }],
    ['done explore', () => { const f = exploreOf(d(), d().settings!.subjects); if (f.length) return app!.done(r.of(f).video.id); }],
    ['not done', () => { const done = [...doneOf(d())]; if (done.length) app!.notDone(r.of(done)); }],
    ['cover', () => { const v = [...doneOf(d())].flatMap((id) => d().videos.get(id) ?? []).find((x) => canCover(d(), x).length); if (v) app!.cover(v.id, canCover(d(), v)[0]!); }],
    ['seen', () => { const f = shortsOf(d()); if (f.length) app!.seen(f[0]!.id); }],
    ['not useful', () => { const f = feedOf(d(), d().settings!.subjects); if (f.length) app!.notUseful(r.of(f).video.id, r.chance(0.3) ? d().courses[0]?.id : undefined); }],
    ['too hard', () => { const f = feedOf(d(), d().settings!.subjects); if (f.length) app!.tooHard(f[0]!.video.id); }],
    ['show all', () => app!.showAll(some())],
    ['skip', () => app!.skip(some())],
    ['jump', () => { const s = some(); app!.jump(s, anyStep(s)); }],
    ['undo', () => app!.undo()],
    ['place', () => app!.remember(r.of([...d().videos.keys()]), r.upTo(1000))],
    ['note', () => { const old = [...d().notes.values()][0]; app!.writeNote({ ...(old && r.chance(0.3) ? { id: old.id } : {}), video: r.of([...d().videos.keys()]), at: r.upTo(600), text: r.of(['Loops', 'Hooks']) }); }],
    ['delete note', () => { const n = [...d().notes.keys()]; if (n.length) app!.deleteNote(r.of(n) as `note-${number}`); }],
    ['learned', () => { const done = [...doneOf(d())]; if (done.length) app!.learned(r.of(done), 'A line'); }],
    ['answer line', () => { const x = [...d().revise.keys()]; if (x.length) app!.answerLine(r.of(x), r.chance(0.7)); }],
    ['delete line', () => { const x = [...d().revise.keys()]; if (x.length) app!.deleteLine(r.of(x)); }],
    ['practice', () => { const s = some(); app!.tickPractice(s, anyStep(s), r.chance(0.7)); }],
    ['own task', () => { const s = some(); app!.writePractice(s, anyStep(s), r.chance(0.7) ? 'Mine' : undefined); }],
    ['plan', () => { if (r.chance(0.8)) app!.makePlan(r.of([15, 30, 60])); else app!.forgetPlan(); }],
    ['remove from History', () => { const w = [...d().history.keys()]; if (w.length) app!.forgetWatched(r.of(w)); }],
    ['clear History', () => { if (r.chance(0.3)) app!.clearHistory(); }],
    ['save', () => app!.toggleSaved(r.of([...d().videos.keys()]))],
    ['topic', () => app!.addTopic(makeTopic(r.of(['hooks', 'agents', 'python']), r.of(['hooks', 'agents', 'python']), [some()], now()))],
    ['remove topic', () => { const t = d().topics[0]; if (t) app!.removeTopic(t.id); }],
    ['course', () => app!.makeCourse(r.of(['Mine', 'Python']), [r.of(strangers), r.of(uploads)])],
    ['add lesson', () => { const c = d().courses[0]; if (c) app!.addLessons(c.id, [r.of(strangers), r.of(POOL)]); }],
    ['remove lesson', () => { const c = d().courses[0]; if (c?.ids.length) app!.removeLesson(c.id, r.of(c.ids)); }],
    ['move lesson', () => { const c = d().courses[0]; if (c?.ids.length) app!.moveLesson(c.id, r.of(c.ids), r.upTo(c.ids.length)); }],
    ['delete course', () => { const c = d().courses[0]; if (c && r.chance(0.4)) app!.deleteCourse(c.id); }],
    ['keep', () => app!.keep(r.of(strangers))],
    ['trust', () => app!.trustChannel({ channelId: r.of([...strangers, ...uploads]).channelId, lang: 'english' }, [some()])],
    ['hide', () => { const v = r.of([...d().videos.values()]); app!.hideChannel(v); }],
    ['forget channel', () => { const c = d().channels[0]; if (c) app!.forgetChannel(c.id); }],
    ['follow', () => app!.saveSettings(follow(d().settings!, r.of([...SUBJECTS.map((s) => s.id), ...d().mine.map((s) => s.id)]), r.chance(0.65)))],
    ['focus', () => app!.saveSettings(setFocus(d().settings!, some(), r.chance(0.7)))],
    ['language', () => app!.saveSettings({ ...d().settings!, langs: r.of([['english'], ['hinglish'], ['hinglish', 'english']] as const).slice() as Video['lang'][] })],
    ['own subject', () => { if (d().mine.length < 4) app!.addSubject({ name: r.of(['Photoshop', 'Cooking']), teachers: [{ id: r.of([...strangers, ...uploads]).channelId, lang: 'english' }], steps: r.chance(0.5) ? [] : ['Layers', 'Knife skills'] }); }],
    ['rename subject', () => app!.renameSubject(some(), r.of(['Photoshop', 'Kitchen', '']))],
    ['move step', () => { const s = some(); app!.changeSteps(s, { move: anyStep(s), to: r.upTo(subject(s).steps.length) }); }],
    ['add step', () => app!.changeSteps(some(), { add: r.of(['Cursor', 'Layers', 'Python', 'Editing']) })],
    ['rename step', () => { const s = some(); app!.changeSteps(s, { rename: anyStep(s), name: r.of(['Mine', 'Agents', 'Knife']) }); }],
    ['remove step', () => { const s = some(); app!.changeSteps(s, { remove: anyStep(s) }); }],
    ['step back', () => { const e = d().edits[0], out = removedSteps(e); if (out.length) app!.changeSteps(e!.id, { back: out[0]!.id }); }],
    ['lessons', () => { const s = some(); app!.setLessons(s, anyStep(s), r.chance(0.2) ? undefined : [r.of(strangers), r.of(uploads), r.of(POOL)].slice(r.upTo(3)).map((v) => v.id), [...strangers, ...uploads].slice(0, 9)); }],
    ['teachers', () => { const s = some(), t = [...teachersOf([s], d().channels, d().mine, d().edits).values()]; if (t.length > 1) app!.setTeachers(s, [...t.slice(1), { id: r.of(strangers).channelId, lang: 'english' as const }].map(({ id, lang }) => ({ id, lang })), [t[0]!.id]); }],
    ['original', () => { const e = d().edits[0]; if (e && r.chance(0.5)) app!.resetSubject(e.id); }],
    ['remove subject', () => { if (r.chance(0.4)) app!.removeSubject(some()); }],
    ['add subject', () => { app!.followSubject(r.of([...SUBJECTS.map((s) => s.id), ...d().mine.map((s) => s.id)])); }],
    ['more for a step', () => { const s = d().mine[0]; if (s) app!.addToStep(s.id, subject(s.id).steps[0]!.id, [r.of(strangers)]); }],
    ['delete subject', () => { const s = d().mine[0]; if (s && r.chance(0.4)) return app!.deleteSubject(s.id); }],
    ['restart', async () => { await app!.readAgain(); }],
  ];
  try {
    check(d());
    for (let i = 0; i < ACTIONS; i++) {
      const [name, run] = r.of(actions), before = doneOf(d()), all = own(d());
      did.push(name);
      await act(async () => { await run(); });
      if (CAN_UNDO.has(name) && r.chance(0.3) && JSON.stringify(own(d())) !== JSON.stringify(all)) { // Undo brings back exactly what was there
        await act(async () => { app!.undo(); });
        expect(own(d()), `undo after ${name}`).toEqual(all);
      }
      check(d());
      // What is on the screen is also saved: reading it again finds no difference.
      const { version } = d();
      await act(async () => { await app!.refresh(); });
      expect(d().version, 'the screen and the saved data are the same').toBe(version);
      // Nothing that was finished gets lost, except through Undo.
      if (name !== 'undo' && name !== 'not done') for (const id of before) if (!doneOf(d()).has(id)) throw new Error(`${id} is no longer finished`);
    }
    // After closing the app, everything is as it was on the screen.
    const shown = own(d());
    await waitFor(async () => {
      const names = d().mine.length;
      expect((await store.subjects()).length).toBe(names);
    });
    await new Promise((done) => setTimeout(done, 5));
    await act(async () => { await app!.readAgain(); });
    expect(own(d())).toEqual(shown);
    check(d());
  } catch (e) {
    throw new Error(`Person ${seed} after ${did.length} actions (${did.slice(-6).join(', ')}): ${(e as Error).message}`, { cause: e });
  } finally {
    cleanup();
  }
}

for (let part = 0; part < 4; part++) {
  test(`random use, part ${part + 1}`, async () => { for (let i = part; i < PEOPLE; i += 4) await person(1000 + i); }, 60_000);
}
