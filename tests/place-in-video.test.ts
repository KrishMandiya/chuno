// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest';
import { createPlaces } from '../src/player/place';
import type { Place } from '../src/types';

let time = 100;
const memory = (first: Place[] = []) => {
  const m = new Map(first.map((p) => [p.id, p]));
  return { places: async () => [...m.values()], savePlace: vi.fn(async (p: Place) => { m.set(p.id, p); }), wasDeleted: () => false, forgetPlace: vi.fn(async (id: string) => { m.delete(id); }) };
};
const never = () => new Promise<void>(() => {});
beforeEach(() => { localStorage.clear(); time = 100; });
const make = (store: ReturnType<typeof memory>) => createPlaces({ store, quick: localStorage, now: () => time });

test('remembers in the database', async () => {
  const store = memory();
  make(store).remember('a', 2400.7, 3600);
  expect(await make(store).load()).toEqual(new Map([['a', { id: 'a', at: 2400, when: 100 }]]));
});
test('the place survives when the database write never finishes', async () => {
  const store = { ...memory([{ id: 'a', at: 60, when: 50 }]), savePlace: vi.fn(never) };
  make(store).remember('a', 2400, 3600);
  expect((await make(store).load()).get('a')!.at).toBe(2400);
});
test('forgetting survives too', async () => {
  const store = { ...memory([{ id: 'a', at: 60, when: 50 }]), forgetPlace: vi.fn(never) };
  make(store).forget('a');
  expect((await make(store).load()).has('a')).toBe(false);
});
test('the newest of two copies wins', async () => {
  make({ ...memory(), savePlace: vi.fn(never) }).remember('a', 500, 3600);
  const store = memory([{ id: 'a', at: 900, when: 200 }]);
  expect((await make(store).load()).get('a')!.at).toBe(900);
});
test('9 seconds is not worth remembering, 10 is', async () => {
  const store = memory([{ id: 'a', at: 60, when: 50 }]);
  make(store).remember('a', 9.9, 3600);
  expect((await make(store).load()).has('a')).toBe(false);
  time = 101;
  make(store).remember('a', 10, 3600);
  expect((await make(store).load()).get('a')!.at).toBe(10);
});
test('the last 10 seconds are forgotten', async () => {
  const store = memory();
  make(store).remember('a', 3590, 3600);
  expect((await make(store).load()).get('a')!.at).toBe(3590);
  time = 101;
  make(store).remember('a', 3591, 3600);
  expect((await make(store).load()).has('a')).toBe(false);
});
test('damaged quick storage is ignored', async () => {
  localStorage.setItem('focus-feed.place', '{broken');
  expect(await make(memory([{ id: 'a', at: 60, when: 50 }])).load()).toHaveProperty('size', 1);
});
test('storage that refuses to save does not break the app', () => {
  const quick = { getItem: () => null, setItem: () => { throw new Error('full'); }, removeItem: () => {} } as unknown as Storage;
  expect(() => createPlaces({ store: memory(), quick, now: () => 1 }).remember('a', 100, 3600)).not.toThrow();
});
