import 'fake-indexeddb/auto';
import { beforeEach, expect, test } from 'vitest';
import { openStore, type Store } from '../src/store/db';
import { video } from './helpers';

const DAY = 86_400_000;
let store: Store;
let name = 0;
beforeEach(async () => { store = await openStore(`test-${++name}`); });

test('settings', async () => {
  expect(await store.settings()).toBeNull();
  const s = { key: 'k', privacyAt: 1, subjects: ['ai' as const], langs: ['english' as const] };
  await store.saveSettings(s);
  expect(await store.settings()).toEqual(s);
});
test('a video saved twice is replaced', async () => {
  const v = video();
  await store.putVideos([v]);
  await store.putVideos([{ ...v, title: 'New title' }]);
  expect(await store.videos()).toEqual([{ ...v, title: 'New title' }]);
  await store.deleteVideos([v.id]);
  expect(await store.videos()).toEqual([]);
});
test('paths, one for each subject', async () => {
  const p = { subject: 'ai' as const, stepId: 'tools', done: ['x'], easy: true };
  await store.savePath({ ...p, done: [] });
  await store.savePath(p);
  expect(await store.paths()).toEqual([p]);
});
test('places in videos', async () => {
  await store.savePlace({ id: 'a', at: 60, when: 5 });
  expect(await store.places()).toEqual([{ id: 'a', at: 60, when: 5 }]);
  await store.forgetPlace('a');
  expect(await store.places()).toEqual([]);
});
test('saved videos, newest first', async () => {
  await store.save('old', 1);
  await store.save('new', 2);
  expect(await store.saved()).toEqual([{ id: 'new', when: 2 }, { id: 'old', when: 1 }]);
  await store.unsave('new');
  expect(await store.saved()).toEqual([{ id: 'old', when: 1 }]);
});
test('removed videos can be restored', async () => {
  await store.remove('a');
  await store.remove('b');
  await store.restore('a');
  expect(await store.removed()).toEqual(new Set(['b']));
});
test('lessons gone from YouTube can come back', async () => {
  await store.setGone('a', true);
  expect(await store.gone()).toEqual(new Set(['a']));
  await store.setGone('a', false);
  expect(await store.gone()).toEqual(new Set());
});
test('channel state', async () => {
  const c = { id: 'UC1', pages: 2, next: 'token', updatedAt: 9 };
  await store.saveChannelState(c);
  expect(await store.channelState()).toEqual([c]);
});
test('usage adds up for each day, also when requests overlap', async () => {
  expect(await store.usage('2026-12-24')).toEqual({ date: '2026-12-24', units: 0, blocked: false });
  await Promise.all([store.addUsage('2026-12-24', 1), store.addUsage('2026-12-24', 1), store.addUsage('2026-12-25', 5)]);
  await store.blockUsage('2026-12-24');
  expect(await store.usage('2026-12-24')).toEqual({ date: '2026-12-24', units: 2, blocked: true });
  expect(await store.usage('2026-12-25')).toEqual({ date: '2026-12-25', units: 5, blocked: false });
});
test('note about the last update', async () => {
  expect(await store.note()).toEqual({ at: 0, error: null });
  await store.saveNote({ at: 7, error: 'limit' });
  expect(await store.note()).toEqual({ at: 7, error: 'limit' });
});
test('YouTube details are deleted at 30 days, your own data is not', async () => {
  const now = 100 * DAY;
  await store.putVideos([video({ id: 'old', fetchedAt: now - 30 * DAY }), video({ id: 'fresh', fetchedAt: now - 29 * DAY })]);
  await store.savePlace({ id: 'old', at: 60, when: 1 });
  await store.save('old', 1);
  await store.remove('other');
  await store.savePath({ subject: 'ai', stepId: 'tools', done: ['old'], easy: false });
  expect(await store.deleteOldVideos(now)).toBe(1);
  expect((await store.videos()).map((v) => v.id)).toEqual(['fresh']);
  expect(await store.places()).toHaveLength(1);
  expect(await store.saved()).toHaveLength(1);
  expect(await store.removed()).toEqual(new Set(['other']));
  expect((await store.paths())[0]!.done).toEqual(['old']);
});
test('opening again keeps everything', async () => {
  await store.save('a', 1);
  const again = await openStore(`test-${name}`);
  expect(await again.saved()).toEqual([{ id: 'a', when: 1 }]);
});
