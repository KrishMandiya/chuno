import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { setOwnSubjects, subject } from '../src/catalog/subjects';
import { buildFeed } from '../src/feed/build';
import { withChannels } from '../src/feed/channels';
import { judge } from '../src/feed/judge';
import { goTo, newPath } from '../src/feed/path';
import { placeVideo } from '../src/feed/place';
import { openStore, type Store } from '../src/store/db';
import { applyEdit, changeSteps } from '../src/subjects/edit';
import { readMore, toSubject } from '../src/subjects/own';
import type { OwnSubject, Video } from '../src/types';
import { YouTubeError } from '../src/youtube/client';
import { video } from './helpers';

const T0 = Date.parse('2026-12-25T06:00:00Z');
const none = new Set<string>(), both = ['hinglish' as const, 'english' as const];
/** Exactly as a person wrote it. */
const philosophy: OwnSubject = { id: 'my-5', name: 'Philosophy', teachers: [{ id: 'UCthink', lang: 'english' }], steps: ['What is philosophy', 'Philosophy of life', 'Different philosopher from india', 'Western Philosophers'], madeAt: 5 };
const about = (title: string, o: Partial<Video> = {}) => video({ title, subject: 'my-5', ...o });
let store: Store, n = 0;
beforeEach(async () => { store = await openStore(`own-steps-${++n}`); setOwnSubjects([toSubject(philosophy)]); });

/* Which step a title goes to */
const at = (steps: string[], titles: string[], name = 'Philosophy') => { setOwnSubjects([toSubject({ ...philosophy, name, steps })]); return titles.map((t) => placeVideo(about(t))); };
test('a step in everyday words finds its videos', () => {
  expect(at(philosophy.steps, ['Indian philosophy in simple words', 'Great philosophers of India', 'What is philosophy?', 'A philosophical look at life', 'Western philosophy from Plato to today', 'Philosophy for a rainy day'])).toEqual([2, 2, 0, 1, 3, 0]);
});
test('a step can name several things, and each of them is enough', () => {
  for (const name of ['Shankaracharya, Vivekananda, Buddha', 'Shankaracharya / Vivekananda / Buddha', 'Shankaracharya, Vivekananda and Buddha', 'Indian thinkers (Shankaracharya, Vivekananda, Buddha)', 'Indian thinkers: Shankaracharya, Vivekananda aur Buddha'])
    expect(at(['Plato', name], ['Adi Shankaracharya and his ideas', 'Swami Vivekananda at Chicago', 'What the Buddha taught', 'Plato and his cave', 'Kant in ten minutes'])).toEqual([1, 1, 1, 0, -1]);
});
test('the more exact step wins, whatever words are around it', () => {
  expect(at(['All about philosophy and how it works', 'Western Philosophers'], ['Western philosophy explained'])).toEqual([1]);
  expect(at(['Layers', 'Text', 'Layer masks', 'Selections and masks'], ['Layers in Photoshop', 'Layer masks in Photoshop', 'Masks in Photoshop'], 'Photoshop')).toEqual([0, 2, 3]);
});
test('a word of a step alone does not bring in videos about other things', () => {
  setOwnSubjects([toSubject(philosophy)]);
  expect(['My life as a freelancer', 'A trip through India', 'Philosophy of a good life'].map((t) => judge(about(t)).ok)).toEqual([false, false, true]);
});
test('a step that was added to a ready-made subject can name several things as well', () => {
  setOwnSubjects([applyEdit({ id: 'ai', steps: [{ id: 'new-1', name: 'Cursor, Windsurf' }, { id: 'tools' }] })]);
  expect(['Cursor for beginners', 'Windsurf in ten minutes'].map((title) => placeVideo(video({ title })))).toEqual([0, 0]);
});

/* Asking YouTube */
interface Hit { id: string; title: string; seconds?: number; hindi?: boolean; tags?: string[] }
/** Answers each search with the next list. Later searches find nothing. */
function youtube(answers: (Hit[] | 'limit')[]) {
  const asked: string[] = [], all = answers.flatMap((a) => (a === 'limit' ? [] : a));
  return { asked, client: { get: async (path: string, p: Record<string, string>) => {
    if (path === 'search') { asked.push(p.q!); const a = answers[asked.length - 1] ?? []; if (a === 'limit') throw new YouTubeError('limit'); return { items: a.map((h) => ({ id: { videoId: h.id } })) }; }
    return { items: p.id!.split(',').map((id) => { const h = all.find((x) => x.id === id)!; return { id, snippet: { title: h.title, tags: h.tags ?? [], channelId: 'UCnew', channelTitle: 'New', publishedAt: '2026-01-01T00:00:00Z', liveBroadcastContent: 'none', ...(h.hindi ? { defaultAudioLanguage: 'hi' } : {}) }, contentDetails: { duration: `PT${h.seconds ?? 900}S` }, status: { privacyStatus: 'public', embeddable: true } }; }) };
  } } };
}
const step = (k: number) => subject('my-5').steps[k]!;
const ask = (yt: ReturnType<typeof youtube>, k: number, o: Parameters<typeof readMore>[4] = {}, langs = both) => readMore({ store, client: yt.client, now: () => T0 }, 'my-5', step(k), langs, o);
const answers: Hit[] = [
  { id: 'schools', title: 'The six schools of Indian philosophy' }, { id: 'advaita', title: 'Adi Shankaracharya: one idea that changed everything', tags: ['advaita', 'indian philosophy'] },
  { id: 'greats', title: '15 great thinkers you should know', tags: ['philosophers'] }, { id: 'vlog', title: 'My holiday vlog' }, { id: 'prank', title: 'Philosopher prank in India' }, { id: 'short', title: 'Indian philosophers', seconds: 50 },
];
test('what YouTube finds for a step is kept: the title need not have the same words', async () => {
  const yt = youtube([answers]);
  expect((await ask(yt, 2)).map((v) => v.id)).toEqual(['schools', 'advaita', 'greats']);
  expect(yt.asked).toEqual(['Different philosopher from india']); // one search
});
test('when most first answers are clearly about the step, YouTube is believed about the others too', async () => {
  const good = Array.from({ length: 14 }, (_, i): Hit => ({ id: `good${i}`, title: `Shankaracharya, part ${i}` })), rest = (list: Hit[]) => [...list, { id: 'script', title: 'आदि शंकराचार्य: the full story' }];
  setOwnSubjects([toSubject({ ...philosophy, steps: ['Shankaracharya'] })]);
  expect((await ask(youtube([rest(good)]), 0)).map((v) => v.id)).toContain('script');
  store = await openStore(`own-steps-${++n}`);
  const poor = good.map((h, i) => (i % 2 ? h : { ...h, title: `My week ${i}` }));
  expect((await ask(youtube([rest(poor)]), 0)).map((v) => v.id)).toEqual(poor.filter((_, i) => i % 2).map((h) => h.id));
});
test('the next time it brings others, and searches with other words only when needed', async () => {
  const yt = youtube([answers, [{ id: 'hindi1', title: 'Bharat ke philosopher', hindi: true }]]), had = new Set<string>();
  const next = async () => { const list = await ask(yt, 2, { isNew: (v) => !had.has(v.id) }); for (const v of list) had.add(v.id); return list.map((v) => v.id); };
  expect(await next()).toHaveLength(3);
  expect(await next()).toEqual(['hindi1']);
  expect(yt.asked).toEqual(['Different philosopher from india', 'Different philosopher from india in Hindi']); // the first answers are still known today
  expect(await next()).toEqual([]);
});
test('it goes on until there are enough, but not longer than allowed', async () => {
  const one = (id: string): Hit[] => [{ id, title: `Philosophy ${id}` }];
  const yt = youtube([one('a'), one('b'), one('c'), one('d')]);
  expect((await ask(yt, 2, { enough: 5, most: 2 })).map((v) => v.id)).toEqual(['a', 'b']);
  expect(yt.asked).toHaveLength(2);
});
test('several names in one step are also searched one by one', async () => {
  setOwnSubjects([toSubject({ ...philosophy, steps: ['Shankaracharya, Vivekananda'] })]);
  const yt = youtube([]);
  await ask(yt, 0);
  expect(yt.asked.slice(0, 3)).toEqual(['Shankaracharya, Vivekananda Philosophy', 'Shankaracharya Philosophy', 'Vivekananda Philosophy']);
});
test('when the searches run out, what was found already is kept', async () => {
  expect((await ask(youtube([[answers[0]!], 'limit']), 2, { enough: 5 })).map((v) => v.id)).toEqual(['schools']);
  store = await openStore(`own-steps-${++n}`);
  await expect(ask(youtube(['limit']), 2)).rejects.toMatchObject({ problem: 'limit' });
});
test('only the languages of the person are brought', async () => {
  const list: Hit[] = [{ id: 'en', title: 'Indian philosophy' }, { id: 'hi', title: 'Indian philosophy samjho', hindi: true }];
  expect((await ask(youtube([list]), 2, {}, ['english'] as never)).map((v) => v.id)).toEqual(['en']);
});
test('steps from easy to hard keep what YouTube finds, but not what is clearly for another step', async () => {
  setOwnSubjects([toSubject({ ...philosophy, steps: [] })]);
  const yt = youtube([[{ id: 'a', title: 'Philosophy in one hour' }, { id: 'b', title: 'Advanced philosophy masterclass' }, { id: 'c', title: 'Basics of yoga' }]]);
  expect((await ask(yt, 0)).map((v) => v.id)).toEqual(['a']);
});
test('a step in a ready-made subject is searched inside that subject', async () => {
  setOwnSubjects([applyEdit({ id: 'communication', steps: [{ id: 'new-1', name: 'Interviews' }] })]);
  const yt = youtube([[{ id: 'a', title: 'How to answer interview questions' }]]);
  expect((await readMore({ store, client: yt.client, now: () => T0 }, 'communication', subject('communication').steps[0]!, both)).map((v) => v.id)).toEqual(['a']);
  expect(yt.asked).toEqual(['Interviews communication skills']);
});

/* In the feed */
const feed = (videos: Video[], k: number) => buildFeed({ videos, paths: [goTo(newPath('my-5'), step(k).id)], removed: none, langs: both, gone: none, day: 'd' }).map((x) => x.video.id);
test('videos that were searched for a step are in it, the best answers of YouTube first', () => {
  const list = Array.from({ length: 40 }, (_, i) => about(`Thinker ${i}`, { id: `v${String(i).padStart(2, '0')}`, found: true }));
  setOwnSubjects([toSubject({ ...philosophy, more: { [step(2).id]: list.map((v) => v.id) } })]);
  const order = feed(list, 2).map((id) => Number(id.slice(1)));
  expect(order).toHaveLength(40);
  const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
  expect(mean(order.slice(0, 10)) + 10).toBeLessThan(mean(order.slice(-10)));
});
test('a video of another teacher of the person that was searched for a step comes into this subject', () => {
  const v = video({ id: 'talk', title: 'The art of thinking clearly', channelId: 'UCtalk', subject: 'my-6' }), other: OwnSubject = { id: 'my-6', name: 'Speaking', teachers: [{ id: 'UCtalk', lang: 'english' }], steps: [], madeAt: 6 };
  const home = (mine: OwnSubject[], followed = ['my-5', 'my-6'] as const) => { setOwnSubjects(mine.map(toSubject)); return withChannels([v], [], [...followed], mine)[0]!.subject; };
  expect(home([philosophy, other])).toBe('my-6');
  expect(home([{ ...philosophy, more: { [philosophy.steps[2]!.toLowerCase()]: ['talk'] } }, other])).toBe('my-5');
});
test('a step with a new name starts its search again', () => {
  const own = { ...philosophy, more: { 'western philosophers': ['a'], 'philosophy of life': ['b'] } };
  expect(changeSteps({ own }, { rename: 'western philosophers', name: 'Plato' }, '').shape.own!.more).toEqual({ 'philosophy of life': ['b'] });
  expect(changeSteps({ own }, { rename: 'western philosophers', name: 'Western philosophers' }, '').shape.own!.more).toEqual(own.more); // only a capital letter
  const edit = { id: 'ai' as const, steps: [{ id: 'new-1', name: 'Cursor', more: ['a'] }] };
  expect(changeSteps({ edit }, { rename: 'new-1', name: 'Windsurf' }, '').shape.edit!.steps).toEqual([{ id: 'new-1', name: 'Windsurf' }]);
});
