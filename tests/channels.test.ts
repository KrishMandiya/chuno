import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { COURSES } from '../src/catalog/playlists';
import { pickedIds } from '../src/catalog/subjects';
import { makeBackup, readBackup, restoreBackup } from '../src/backup/file';
import { withChannels } from '../src/feed/channels';
import { openStore, type Store } from '../src/store/db';
import { runUpdate } from '../src/sync/update';
import type { Client } from '../src/youtube/client';
import { video } from './helpers';

const NOW = 1000 * 86_400_000, ID = 'UCnewteacher', trusted = { id: ID, choice: 'trusted' as const, subject: 'ai' as const, lang: 'hinglish' as const, at: 5 };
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
  for (const c of COURSES) await store.savePlaylist({ id: c.id, ids: [], fetchedAt: NOW });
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
  await store.saveChoice({ id: CHANNELS[0]!.id, choice: 'hidden', subject: 'ai', lang: 'english', at: 1 });
  await run();
  const lists = asked.filter((a) => a.path === 'playlistItems').map((a) => a.p.playlistId);
  expect(lists).not.toContain(`UU${CHANNELS[0]!.id.slice(2)}`);
  expect(lists).toContain(`UU${CHANNELS[1]!.id.slice(2)}`);
});
test('found videos of a trusted channel become its videos, and others stay as they are', () => {
  const found = video({ channelId: ID, found: true, subject: 'content', lang: 'english' }), other = video({ found: true }), picked = video({ channelId: ID, picked: true, subject: 'content' });
  const [a, b, c] = withChannels([found, other, picked], [trusted]);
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
  expect(readBackup(JSON.stringify({ app: 'chuno', version: 1, channels: [trusted, { ...trusted, id: 'x' }, { ...trusted, choice: 'loved' }, { ...trusted, id: 'UCb', subject: 'cooking' }] }))).toMatchObject({ channels: [trusted] });
});
