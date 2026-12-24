import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { COURSES, LISTS } from '../src/catalog/playlists';
import { pickedIds, subject, VIDEO_LANG } from '../src/catalog/subjects';
import { makeBackup, readBackup, restoreBackup } from '../src/backup/file';
import { teachersOf, withChannels } from '../src/feed/channels';
import { openStore, type Store } from '../src/store/db';
import { runUpdate } from '../src/sync/update';
import type { ChannelChoice, SubjectId } from '../src/types';
import type { Client } from '../src/youtube/client';
import { video } from './helpers';

const NOW = 1000 * 86_400_000, ID = 'UCnewteacher', trusted = { id: ID, choice: 'trusted' as const, subjects: ['ai' as const], lang: 'hinglish' as const, at: 5 };
let store: Store, n = 0, asked: { path: string; p: Record<string, string> }[];
beforeEach(async () => { store = await openStore(`channels-${++n}`); asked = []; });
const get: Client['get'] = async (path, p) => {
  asked.push({ path, p });
  if (path === 'channels') return { items: p.id!.split(',').map((id) => ({ id, contentDetails: { relatedPlaylists: { uploads: `UU${id.slice(2)}` } } })) };
  if (path === 'playlistItems') return { items: p.playlistId === `UU${ID.slice(2)}` ? ['teacher0001', 'teacher0002'].map((videoId) => ({ contentDetails: { videoId } })) : [] };
  return { items: p.id!.split(',').map((id) => ({ id, snippet: { title: `AI ${id}`, channelId: id.startsWith('teacher') ? ID : 'UCother', channelTitle: 'New teacher', publishedAt: '2026-01-01T00:00:00Z' }, contentDetails: { duration: 'PT9M' }, status: { privacyStatus: 'public', embeddable: true } })) };
};
/** Everything of our own is fresh, so only new work is asked for. */
async function calm() {
  for (const c of CHANNELS) await store.saveChannelState({ id: c.id, pages: 4, next: null, updatedAt: NOW });
  for (const c of [...COURSES, ...LISTS]) await store.savePlaylist({ id: c.id, ids: [], fetchedAt: NOW });
  await store.putVideos(pickedIds().map((id) => video({ id, picked: true, fetchedAt: NOW })));
}
const run = (now = NOW) => runUpdate({ store, client: { get }, now: () => now, online: () => true });

test('the videos of a trusted channel are read like our own', async () => {
  await calm();
  await store.saveChoice(trusted);
  expect(await run()).toBe('updated');
  const v = (await store.videos()).find((x) => x.id === 'teacher0001')!;
  expect(v).toMatchObject({ subject: 'ai', lang: 'hinglish', picked: false });
  expect(v.found).toBeUndefined();
  expect(asked.filter((a) => a.path === 'playlistItems')).toHaveLength(1);
  expect(await run()).toBe('fresh');
});
test('a hidden channel is not read any more', async () => {
  await store.saveChoice({ id: CHANNELS[0]!.id, choice: 'hidden', subjects: ['ai'], lang: 'english', at: 1 });
  await run();
  const lists = asked.filter((a) => a.path === 'playlistItems').map((a) => a.p.playlistId);
  expect(lists.filter((x) => x!.startsWith('UU'))).toHaveLength(CHANNELS.filter((c) => !c.lists).length - 1);
  expect(lists).not.toContain(`UU${CHANNELS[0]!.id.slice(2)}`);
  expect(lists).toContain(`UU${CHANNELS[1]!.id.slice(2)}`);
});
const harry = CHANNELS.find((c) => c.name === 'CodeWithHarry')!.id;
const home = (title: string, followed: SubjectId[], more: ChannelChoice[] = []) => withChannels([video({ title, channelId: harry, subject: 'ai', lang: 'english' })], more, followed)[0]!.subject;
test('a video of a teacher with more subjects goes to the subject where it is a lesson', () => {
  const all: SubjectId[] = ['ai', 'content', 'programming', 'aiml'];
  expect(home('LangGraph memory', all)).toBe('ai');
  expect(home('Backpropagation explained', all)).toBe('aiml');
  expect(home('Python functions', all)).toBe('programming');
  expect(home('Google ADK callbacks', all)).toBe('ai');
  expect(home('A walk in the park', all)).toBe('ai'); // fits nothing: the main subject of the teacher
});
test('a lesson of a subject that is not followed does not enter another one', () => {
  expect(home('Backpropagation explained', ['ai'])).toBe('aiml');
  expect(home('Python functions', ['ai', 'content'])).toBe('programming');
});
test('a followed subject goes first when a video fits more than one', () => {
  expect(home('What is RAG?', ['ai', 'aiml'])).toBe('ai');
  expect(home('What is RAG?', ['aiml'])).toBe('aiml');
});
test('a channel can be trusted for more than one subject', () => {
  const two: ChannelChoice = { ...trusted, subjects: ['ai', 'business'] };
  const of = (title: string) => withChannels([video({ title, channelId: ID, found: true })], [two], ['ai', 'business'])[0]!;
  expect(of('Prompting rules')).toMatchObject({ subject: 'ai', lang: 'hinglish' });
  expect(of('How to price your work')).toMatchObject({ subject: 'business' });
});
test('found videos of a trusted channel become its videos, and others stay as they are', () => {
  const lesson = subject('content').steps[0]!.main[0]!;
  const found = video({ channelId: ID, found: true, subject: 'content', lang: 'english' }), other = video({ found: true }), picked = video({ id: lesson, channelId: ID, picked: true, subject: 'content', lang: VIDEO_LANG[lesson] });
  const [a, b, c] = withChannels([found, other, picked], [trusted], ['ai', 'content']);
  expect(a).toMatchObject({ subject: 'ai', lang: 'hinglish' });
  expect(a!.found).toBeUndefined();
  expect(b).toBe(other);
  expect(c).toBe(picked);
});
test('choices are saved, and move with a backup; the newer choice wins', async () => {
  const other = await openStore(`channels-other-${n}`);
  await store.saveChoice(trusted);
  await store.saveChoice({ ...trusted, id: 'UCsecond', at: 1 });
  await other.saveChoice({ ...trusted, id: 'UCsecond', choice: 'hidden', at: 9 });
  const b = readBackup(JSON.stringify(await makeBackup(store, 1)));
  if (typeof b === 'string') throw new Error(b);
  await restoreBackup(other, b);
  expect((await other.choices()).map((c) => [c.id, c.choice]).sort()).toEqual([[ID, 'trusted'], ['UCsecond', 'hidden']]);
  await other.deleteChoice(ID);
  expect(await other.choices()).toHaveLength(1);
});
test('a backup made before channels could be chosen still works, and strange channels are left out', () => {
  expect(readBackup('{"app":"chuno","version":1}')).toMatchObject({ channels: [] });
  expect(readBackup(JSON.stringify({ app: 'chuno', version: 1, channels: [trusted, { ...trusted, id: 'x' }, { ...trusted, choice: 'loved' }, { ...trusted, id: 'UCb', subjects: ['cooking'] }] }))).toMatchObject({ channels: [trusted] });
});
test('a choice that was saved with one subject still works, on the phone and in a backup', async () => {
  const old = { id: ID, choice: 'trusted', subject: 'ai', lang: 'hinglish', at: 5 };
  await store.saveChoice(old as never);
  expect(await store.choices()).toEqual([trusted]);
  expect(readBackup(JSON.stringify({ app: 'chuno', version: 1, channels: [old] }))).toMatchObject({ channels: [trusted] });
});
test('a lesson that was chosen later becomes a main lesson at once, also when it was here before', () => {
  const lesson = subject('programming').steps[0]!.main[0]!;
  const [v] = withChannels([video({ id: lesson, subject: 'ai', lang: 'english', found: true })], [], ['ai']);
  expect(v).toMatchObject({ picked: true, subject: 'programming', lang: 'hinglish' });
  expect(v!.found).toBeUndefined();
});
test('a teacher of a subject that is not followed brings nothing, until it is trusted for another one', () => {
  const nobody = CHANNELS.find((c) => c.name === 'StatQuest')!.id;
  expect(teachersOf(['content'], [], []).has(nobody)).toBe(false);
  expect(teachersOf(['content'], [{ ...trusted, id: nobody, subjects: ['content'] }], []).get(nobody)!.subjects).toEqual(['aiml', 'content']);
  expect(teachersOf(['content', 'aiml'], [{ ...trusted, id: nobody, choice: 'hidden' }], []).has(nobody)).toBe(false);
});
test('a channel that is only read through its courses is read whole when the person trusts it', () => {
  const lists = CHANNELS.find((c) => c.lists)!;
  expect(teachersOf([lists.subjects[0]!], [], []).get(lists.id)!.lists).toBe(true);
  expect(teachersOf([lists.subjects[0]!, 'content'], [{ ...trusted, id: lists.id, subjects: ['content'] }], []).get(lists.id)!.lists).toBe(false);
});
