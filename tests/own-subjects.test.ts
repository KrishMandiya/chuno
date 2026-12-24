import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { makeBackup, readBackup, restoreBackup, type Backup } from '../src/backup/file';
import { CHANNELS } from '../src/catalog/channels';
import { setOwnSubjects, subject } from '../src/catalog/subjects';
import { buildFeed } from '../src/feed/build';
import { withChannels } from '../src/feed/channels';
import { judge } from '../src/feed/judge';
import { currentStep, finish, goTo, NEED, newPath, stepIndex } from '../src/feed/path';
import { placeVideo } from '../src/feed/place';
import { openStore, type Store } from '../src/store/db';
import { cleanSteps, findTeachers, movedStep, readMore, toSubject } from '../src/subjects/own';
import { runUpdate } from '../src/sync/update';
import type { OwnSubject, PathState, Video } from '../src/types';
import { YouTubeError } from '../src/youtube/client';
import { video } from './helpers';

const HOUR = 3_600_000, T0 = Date.parse('2026-12-25T06:00:00Z');
const photoshop: OwnSubject = { id: 'my-1', name: 'Photoshop', teachers: [{ id: 'UCgfx', lang: 'hinglish' }], steps: [], madeAt: 1 };
const cooking: OwnSubject = { id: 'my-2', name: 'Cooking', teachers: [{ id: 'UCchef', lang: 'english' }], steps: ['Knife skills', 'Rice and dal', 'Bread'], madeAt: 2 };
const none = new Set<string>(), langs = ['hinglish' as const, 'english' as const];
const of = (title: string, o: Partial<Video> = {}) => video({ title, subject: 'my-1', ...o });
const dish = (title: string, o: Partial<Video> = {}) => video({ title, subject: 'my-2', ...o });
let store: Store, n = 0;
beforeEach(async () => { store = await openStore(`own-subject-${++n}`); setOwnSubjects([photoshop, cooking].map(toSubject)); });

/* Steps */
test('without step names, the steps go from easy to hard', () => {
  expect(subject('my-1').steps.map((s) => s.name)).toEqual(['Basics', 'Go further', 'Advanced']);
  expect(['Photoshop for beginners', 'What is a layer mask in Photoshop?', 'Blend modes in Photoshop', 'Advanced Photoshop retouching', 'Full Photoshop course for beginners'].map((t) => placeVideo(of(t)))).toEqual([0, 0, 1, 2, 0]);
});
test('with step names, a video goes to the first step that its title is about', () => {
  expect(subject('my-2').steps.map((s) => s.name)).toEqual(['Knife skills', 'Rice and dal', 'Bread']);
  expect(['How to improve your knife skills', 'Perfect rice and dal at home', 'Soft bread without an oven', 'My kitchen tour'].map((t) => placeVideo(dish(t)))).toEqual([0, 1, 2, -1]);
});
test('when two steps fit, the more exact one wins', () => {
  const steps = toSubject({ ...photoshop, steps: ['Layers', 'Text', 'Layer masks', 'Text effects'] });
  setOwnSubjects([steps]);
  expect(['Layers in Photoshop', 'Layer masks explained', 'Text effects', 'Adding text'].map((t) => placeVideo(of(t)))).toEqual([0, 2, 3, 1]);
});
test('step names are tidied: no empty lines, no doubles, at most 8', () => {
  expect(cleanSteps('Layers \n\n  Masks\nlayers\nText   effects')).toEqual(['Layers', 'Masks', 'Text effects']);
  expect(cleanSteps(Array.from({ length: 12 }, (_, i) => `Step ${i}`).join('\n'))).toHaveLength(8);
});
test('after the steps change, the person stays at the same step', () => {
  const at = (stepId: string): PathState => ({ ...newPath('my-2'), stepId, done: ['a'], count: 2 });
  const dal = subject('my-2').steps[1]!.id;
  expect(movedStep(at(dal), cooking, { ...cooking, steps: ['Tools', 'Knife skills', 'Rice and dal'] })).toMatchObject({ stepId: dal, count: 2 });
  // The step has another name now: the same place in the list.
  const renamed = { ...cooking, steps: ['Knife skills', 'Rice', 'Bread'] };
  expect(movedStep(at(dal), cooking, renamed)).toMatchObject({ stepId: toSubject(renamed).steps[1]!.id, done: ['a'] });
  expect(movedStep(at(subject('my-2').steps[2]!.id), cooking, { ...cooking, steps: ['Rice'] })).toMatchObject({ stepId: toSubject({ ...cooking, steps: ['Rice'] }).steps[0]!.id });
});

/* Which videos count */
test('teachers talk about other things too: only titles with words of the subject or a step count', () => {
  expect(['Blend modes in Photoshop', 'How I made my first Rs. 10,000', 'DaVinci Resolve for beginners', 'All Photoshop tools'].map((t) => judge(of(t)).ok)).toEqual([true, false, false, true]);
  expect(['Cooking for two', 'Perfect rice and dal at home', 'My kitchen tour'].map((t) => judge(dish(t)).ok)).toEqual([true, true, false]);
  expect(placeVideo(of('My story as a beginner'))).toBe(-1); // also when a word for easy is in the title
  expect(judge(dish('Cooking a roast for Diwali with overnight marinade')).ok).toBe(true); // junk elsewhere, not in a kitchen
  expect(judge(dish('SHOCKING: earn money from home cooking')).ok).toBe(false);
});
test('one strong word of the name is enough, and short words must be whole', () => {
  const near = (name: string, title: string) => toSubject({ ...cooking, name, steps: [] }).near!.test(title);
  expect([near('Public speaking', 'Speak with confidence'), near('Stock market basics', 'How the market works'), near('Learn guitar', 'Guitars for small hands')]).toEqual([true, true, true]);
  expect([near('Java', 'JavaScript in one hour'), near('Learn guitar', 'Learn to code'), near('Stock market basics', 'Basics of yoga')]).toEqual([false, false, false]);
});
test('a teacher of a ready-made subject only brings the videos that are about the own subject', () => {
  const bro = CHANNELS.find((c) => c.name === 'Bro Code')!.id;
  const java: OwnSubject = { id: 'my-3', name: 'Java', teachers: [{ id: bro, lang: 'english' }], steps: [], madeAt: 3 };
  setOwnSubjects([toSubject(java)]);
  const home = (title: string) => withChannels([video({ title, channelId: bro, subject: 'programming' })], [], ['programming', 'my-3'], [java])[0]!.subject;
  expect(home('Java tutorial for beginners')).toBe('my-3');
  expect(home('Python functions are easy')).toBe('programming');
  expect(home('Learn C# in one hour')).toBe('programming');
});
test('a teacher of two own subjects: each video goes where its title fits', () => {
  const both = [{ ...photoshop, teachers: [{ id: 'UCart', lang: 'english' as const }] }, { ...photoshop, id: 'my-4' as const, name: 'Illustrator', teachers: [{ id: 'UCart', lang: 'english' as const }] }];
  setOwnSubjects(both.map(toSubject));
  const home = (title: string) => withChannels([video({ title, channelId: 'UCart', found: true })], [], ['my-1', 'my-4'], both)[0]!;
  expect(home('Illustrator pen tool')).toMatchObject({ subject: 'my-4' });
  expect(home('Photoshop pen tool')).toMatchObject({ subject: 'my-1' });
  expect(home('Colour theory')).toMatchObject({ subject: 'my-1' });
  expect(judge(home('Colour theory')).ok).toBe(false);
  expect(home('Colour theory').found).toBeUndefined();
});
test('videos of a deleted subject move to a subject that exists', () => {
  setOwnSubjects([]);
  expect(withChannels([of('Layer masks', { found: true })], [], ['content'], [])[0]!.subject).toBe('content');
});

/* Learning */
const feed = (videos: Video[], path: PathState) => buildFeed({ videos, paths: [path], removed: none, langs, gone: none, day: 'd' }).map((x) => x.video.id);
test('the feed shows the current step, and any 5 finished videos open the next one', () => {
  expect(NEED).toBe(5);
  const easy = Array.from({ length: 6 }, () => of('Photoshop for beginners')), hard = of('Advanced Photoshop retouching');
  let path = newPath('my-1');
  expect(new Set(feed([...easy, hard], path))).toEqual(new Set(easy.map((v) => v.id)));
  for (const v of easy.slice(0, 4)) { const r = finish(path, v.id, none, langs, none, true); expect(r.opened).toBe(false); path = r.path; }
  expect(path.count).toBe(4);
  const other = finish(path, hard.id, none, langs, none, false); // from another step
  expect(other).toMatchObject({ opened: false, path: { count: 4 } });
  const last = finish(path, easy[4]!.id, none, langs, none, true);
  expect(last.opened).toBe(true);
  expect(currentStep(last.path)!.name).toBe('Go further');
  expect(last.path.count).toBeUndefined();
});
test('the last step of an own subject stays open', () => {
  let path = goTo(newPath('my-1'), subject('my-1').steps[2]!.id);
  for (let i = 0; i < 9; i++) { const r = finish(path, `v${i}`, none, langs, none, true); expect(r.opened).toBe(false); path = r.path; }
  expect(stepIndex(path)).toBe(2);
  expect(path.done).toHaveLength(9);
});
test('videos that were searched for a step are in that step', () => {
  const v = dish('Ghar par paav', { found: true }), stranger = dish('Soft bread', { found: true });
  setOwnSubjects([toSubject({ ...cooking, more: { [subject('my-2').steps[2]!.id]: [v.id] } })]);
  expect(placeVideo(v)).toBe(2);
  expect(feed([v, stranger], goTo(newPath('my-2'), subject('my-2').steps[2]!.id))).toEqual([v.id]);
});

/* Finding teachers */
interface Hit { id: string; title: string; channel: string; seconds?: number; hindi?: boolean }
/** `newest`: the titles of a channel's newest videos. */
function youtube(answers: Hit[][], newest: Record<string, string[]> = {}) {
  const asked: Record<string, string>[] = [], all = answers.flat();
  return { asked, client: { get: async (path: string, p: Record<string, string>) => {
    if (path === 'search') { asked.push(p); return { items: answers[asked.length - 1]!.map((h) => ({ id: { videoId: h.id } })) }; }
    if (path === 'playlistItems') { const titles = newest[`UC${p.playlistId!.slice(2)}`]; if (!titles) throw new YouTubeError('other'); return { items: titles.map((title) => ({ snippet: { title } })) }; }
    return { items: p.id!.split(',').flatMap((id) => { const h = all.find((x) => x.id === id); return h ? [{ id, snippet: { title: h.title, channelId: h.channel, channelTitle: `Name of ${h.channel}`, publishedAt: '2026-01-01T00:00:00Z', liveBroadcastContent: 'none', ...(h.hindi ? { defaultAudioLanguage: 'hi' } : {}) }, contentDetails: { duration: `PT${h.seconds ?? 900}S` }, status: { privacyStatus: 'public', embeddable: true } }] : []; }) };
  } } };
}
const hit = (id: string, channel: string, title: string, o: Partial<Hit> = {}): Hit => ({ id, channel, title, ...o });
test('teachers are found with 2 searches, most fitting lessons first, with examples', async () => {
  const yt = youtube([
    [hit('a1', 'UCa', 'Photoshop layers explained', { hindi: true }), hit('b1', 'UCb', 'Photoshop in one hour'), hit('a2', 'UCa', 'Photoshop masks', { hindi: true }), hit('c1', 'UCc', 'My cat video'), hit('d1', 'UCd', 'Photoshop trick', { seconds: 50 })],
    [hit('a3', 'UCa', 'Photoshop text effects', { hindi: true }), hit('b2', 'UCb', 'Photoshop colours'), hit('e1', 'UCe', 'Photoshop giveaway prank')],
  ]);
  const found = await findTeachers({ store, client: yt.client, now: () => T0 }, 'Photoshop', langs, []);
  expect(yt.asked).toHaveLength(2);
  expect(yt.asked.map((a) => a.relevanceLanguage)).toEqual(['hi', 'en']);
  expect(yt.asked.every((a) => a.q!.includes('Photoshop') && a.order === undefined)).toBe(true); // never by views
  expect(found.map((t) => [t.id, t.lang, t.lessons])).toEqual([['UCa', 'hinglish', 3], ['UCb', 'english', 2]]);
  expect(found[0]).toMatchObject({ name: 'Name of UCa', examples: ['Photoshop layers explained', 'Photoshop masks', 'Photoshop text effects'] });
  await findTeachers({ store, client: yt.client, now: () => T0 + HOUR }, 'Photoshop', langs, []);
  expect(yt.asked).toHaveLength(2); // the same day: no new searches
});
test('the teachers with the most new videos about the subject come first, and those without any are left out', async () => {
  const yt = youtube([[hit('a1', 'UCa', 'Photoshop layers'), hit('a2', 'UCa', 'Photoshop masks'), hit('b1', 'UCb', 'Photoshop colours'), hit('c1', 'UCc', 'Photoshop for beginners'), hit('d1', 'UCd', 'Photoshop text')], []],
    { UCa: ['Photoshop news', 'My new camera', 'My story'], UCb: ['Photoshop one', 'Photoshop two', 'My cat'], UCc: ['My life as a freelancer'] });
  const found = await findTeachers({ store, client: yt.client, now: () => T0 }, 'Photoshop', langs, []);
  expect(found.map((t) => [t.id, t.newest])).toEqual([['UCb', { about: 2, of: 3 }], ['UCa', { about: 1, of: 3 }], ['UCd', undefined]]); // not known: last, but not lost
});
test('hidden channels are not offered, and with one language both searches use it', async () => {
  const yt = youtube([[hit('a1', 'UCa', 'Photoshop layers')], [hit('b1', 'UCb', 'Photoshop masks')]]);
  const found = await findTeachers({ store, client: yt.client, now: () => T0 }, 'Photoshop', ['english'], ['UCa']);
  expect(found.map((t) => t.id)).toEqual(['UCb']);
  expect(yt.asked.map((a) => a.relevanceLanguage)).toEqual(['en', 'en']);
  expect(yt.asked[0]!.q).not.toBe(yt.asked[1]!.q);
});
test('teachers in other Indian languages are not offered, and more teachers are searched with other words', async () => {
  const yt = youtube([[hit('a1', 'UCa', 'Photoshop layers'), hit('t1', 'UCతెలుగు', 'Photoshop basics')], [], [hit('n1', 'UCnew', 'Photoshop masks')], []]);
  const o = { store, client: yt.client, now: () => T0 };
  expect((await findTeachers(o, 'Photoshop', langs, [])).map((t) => t.id)).toEqual(['UCa']);
  expect((await findTeachers(o, 'Photoshop', langs, [], true)).map((t) => t.id)).toEqual(['UCnew']);
  expect(new Set(yt.asked.map((a) => a.q)).size).toBe(4);
});
test('more videos for a step: 1 search, and only those about the step', async () => {
  const yt = youtube([[hit('r1', 'UCx', 'Cooking rice and dal'), hit('r2', 'UCx', 'Holiday vlog'), hit('r3', 'UCx', 'Rice and dal prank')]]);
  const found = await readMore({ store, client: yt.client, now: () => T0 }, 'my-2', subject('my-2').steps[1]!, langs);
  expect(yt.asked.map((a) => a.q)).toEqual(['Rice and dal Cooking']);
  expect(found.map((v) => [v.id, v.subject, v.found])).toEqual([['r1', 'my-2', true]]);
  const easy = youtube([[hit('p1', 'UCx', 'Photoshop for absolute beginners'), hit('p2', 'UCx', 'Holiday vlog')]]);
  expect((await readMore({ store, client: easy.client, now: () => T0 }, 'my-1', subject('my-1').steps[0]!, langs)).map((v) => v.id)).toEqual(['p1']);
  expect(easy.asked[0]!.q).toBe('Photoshop for beginners');
});

/* Getting new videos, saving and the backup */
test('the update reads the teachers of a followed own subject', async () => {
  await store.saveSubject(cooking);
  await store.saveSettings({ key: 'k', privacyAt: 1, subjects: ['my-2'], langs });
  const lists: string[] = [];
  const client = { get: async (path: string, p: Record<string, string>) => {
    if (path === 'channels') return { items: p.id!.split(',').map((id) => ({ id, contentDetails: { relatedPlaylists: { uploads: `UU${id.slice(2)}` } } })) };
    if (path === 'playlistItems') { lists.push(p.playlistId!); return { items: [{ contentDetails: { videoId: 'bread1' } }] }; }
    return { items: p.id!.split(',').map((id) => ({ id, snippet: { title: 'Soft bread', channelId: 'UCchef', channelTitle: 'Chef', publishedAt: '2026-01-01T00:00:00Z' }, contentDetails: { duration: 'PT10M' }, status: { privacyStatus: 'public', embeddable: true } })) };
  } };
  expect(await runUpdate({ store, client, now: () => T0, online: () => true })).toBe('updated');
  expect(lists).toEqual(['UUchef']);
  expect(await store.videos()).toMatchObject([{ id: 'bread1', subject: 'my-2', lang: 'english' }]);
  expect((await store.videos())[0]!.found).toBeUndefined();
});
test('a subject that is turned off keeps its videos, also after a month', async () => {
  let now = T0;
  await store.saveSubject(cooking);
  const settings = { key: 'k', privacyAt: 1, langs };
  await store.saveSettings({ ...settings, subjects: ['my-2'] });
  const client = { get: async (path: string, p: Record<string, string>) => {
    if (path === 'channels') return { items: p.id!.split(',').map((id) => ({ id, contentDetails: { relatedPlaylists: { uploads: `UU${id.slice(2)}` } } })) };
    if (path === 'playlistItems') return { items: p.playlistId === 'UUchef' ? [{ contentDetails: { videoId: 'bread1' } }] : [] };
    return { items: p.id!.split(',').filter((id) => id === 'bread1').map((id) => ({ id, snippet: { title: 'Soft bread', channelId: 'UCchef', channelTitle: 'Chef', publishedAt: '2026-01-01T00:00:00Z' }, contentDetails: { duration: 'PT10M' }, status: { privacyStatus: 'public', embeddable: true } })) };
  } };
  const run = () => runUpdate({ store, client, now: () => now, online: () => true });
  await run();
  await store.saveSettings({ ...settings, subjects: ['content'] });
  now += 26 * 24 * HOUR;
  await run();
  expect((await store.videos()).find((v) => v.id === 'bread1')).toMatchObject({ subject: 'my-2', fetchedAt: now });
});
test('own subjects are saved, and are part of the backup', async () => {
  await store.saveSubject(photoshop);
  await store.saveSubject(cooking);
  expect((await store.subjects()).map((s) => s.name)).toEqual(['Photoshop', 'Cooking']);
  await store.saveSettings({ key: 'secret', privacyAt: 1, subjects: ['ai', 'my-2'], focus: ['my-2'], langs });
  await store.savePath({ ...newPath('my-2'), done: ['dQw4w9WgXcQ'], count: 3 });
  await store.saveChoice({ id: 'UCtrust', choice: 'trusted', subjects: ['ai', 'my-2'], lang: 'english', at: 4 });
  const b = readBackup(JSON.stringify(await makeBackup(store, 9))) as Backup;
  expect(b).toMatchObject({ mine: [photoshop, cooking], settings: { subjects: ['ai', 'my-2'], focus: ['my-2'] }, paths: [{ subject: 'my-2', count: 3 }], channels: [{ subjects: ['ai', 'my-2'] }] });

  const phone = await openStore(`own-subject-${++n}`);
  await phone.saveSettings({ key: 'new', privacyAt: 1, subjects: ['content'], langs });
  await restoreBackup(phone, b);
  expect(await phone.subjects()).toEqual([photoshop, cooking]);
  expect(await phone.settings()).toMatchObject({ key: 'new', subjects: ['ai', 'my-2'], focus: ['my-2'] });
  expect((await phone.paths())[0]).toMatchObject({ subject: 'my-2', count: 3, done: ['dQw4w9WgXcQ'] });
});
test('a damaged own subject is left out of a backup, and nothing points to it', () => {
  const read = (mine: unknown[], more: object = {}) => readBackup(JSON.stringify({ app: 'chuno', version: 1, mine, ...more })) as Backup;
  expect(read([{ ...cooking, id: 'ai' }, { ...cooking, name: '' }, { ...cooking, teachers: [{ id: 'bad' }, { id: 'UCok', lang: 'english' }] }]).mine).toEqual([{ ...cooking, teachers: [{ id: 'UCok', lang: 'english' }] }]);
  const b = read([], { settings: { subjects: ['ai', 'my-2'], focus: ['my-2', 'ai'] }, paths: [{ subject: 'my-2', stepId: 'x', done: [] }], channels: [{ id: 'UCa', choice: 'trusted', subjects: ['my-2'], lang: 'english', at: 1 }] });
  expect(b).toMatchObject({ settings: { subjects: ['ai'], focus: ['ai'] }, paths: [], channels: [] });
});
