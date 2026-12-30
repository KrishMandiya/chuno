import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { openStore } from '../src/store/db';

/** As localStorage: it keeps at once. */
function quick(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
}
const settings = { key: 'k', privacyAt: 1, subjects: ['ai' as const], langs: ['english' as const] };
/** What is left when the app stops now, for a database that got none of it. */
const copy = (q: Storage) => { const c = quick(); for (let i = 0; i < q.length; i++) c.setItem(q.key(i)!.replace('.now.', '-other.now.'), q.getItem(q.key(i)!)!); return c; };

test('a change is there at once, and the quick copy goes when the database has it', async () => {
  const q = quick(), s = await openStore('kept-1', q);
  const saved = s.saveSettings(settings);
  expect(q.length).toBe(1);
  await saved;
  expect(q.length).toBe(0);
  expect(await s.settings()).toEqual(settings);
});
test('closed before the database had it: the next start finishes the work', async () => {
  const q = quick(), s = await openStore('kept-2', q);
  await s.save('old', 1);
  void s.saveSettings(settings);
  void s.save('new', 2);
  void s.unsave('old');
  const left = copy(q);
  const next = await openStore('kept-2-other', left);
  expect(await next.settings()).toEqual(settings);
  expect((await next.saved()).map((x) => x.id)).toEqual(['new']);
  expect(left.length).toBe(0);
});
test('the newest change of the same thing wins', async () => {
  const q = quick(), s = await openStore('kept-3', q);
  void s.saveSettings(settings);
  const last = s.saveSettings({ ...settings, subjects: ['content'] });
  const next = await openStore('kept-3-other', copy(q));
  expect((await next.settings())!.subjects).toEqual(['content']);
  await last;
  expect(q.length).toBe(0);
});
test('deleting everything leaves no copy, and nothing comes back', async () => {
  const q = quick(), s = await openStore('kept-4', q);
  void s.saveSettings(settings);
  await s.deleteAll();
  expect(q.length).toBe(0);
  await expect(s.saveSettings(settings)).rejects.toThrow();
  expect(q.length).toBe(0);
  expect(await (await openStore('kept-4', q)).settings()).toBeNull();
});
test('clearing the History also clears its copies', async () => {
  const q = quick(), s = await openStore('kept-5', q);
  void s.saveWatched({ id: 'a', when: 1 });
  void s.clearHistory();
  expect(await (await openStore('kept-5-other', copy(q))).history()).toEqual([]);
});
test('a damaged copy, a full storage or no storage at all stop nothing', async () => {
  const q = quick();
  q.setItem('focus-feed.place', '{}');
  q.setItem('kept-6.now.saved|a', 'not json');
  q.setItem('kept-6.now.unknown|a', '{"value":1}');
  q.setItem('kept-6.now.saved|b', '{"value":{"no":"id"}}');
  const s = await openStore('kept-6', q);
  expect(await s.saved()).toEqual([]);
  expect(q.length).toBe(1); // only what belongs to something else
  const full = await openStore('kept-7', { ...quick(), length: 0, setItem: () => { throw new Error('full'); } });
  await full.save('a', 1);
  expect(await full.saved()).toHaveLength(1);
});
