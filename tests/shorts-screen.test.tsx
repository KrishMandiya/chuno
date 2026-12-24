import { act, fireEvent, render } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import type { Video } from '../src/types';
import type { AppData } from '../src/ui/data';
import { Shorts } from '../src/ui/shorts';
import { button, fakePlayer, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const shorts = Array.from({ length: 14 }, (_, i) => video({ id: `short${String(i).padStart(6, '0')}`, title: `AI tip ${i}`, seconds: 40, published: '2026-12-01', fetchedAt: NOW }));
const ai = { ...settings, subjects: ['ai' as const] };
const begin = (o: Parameters<typeof start>[0] = {}) => start({ videos: [...catalogVideos(NOW), ...shorts], settings: ai, ...o });
const menu = () => screen.getByRole('navigation', { name: 'Menu' });
const page = () => screen.getByRole('region', { name: 'Shorts' });
const open = async () => { fireEvent.click(button('Shorts', menu())); await screen.findByRole('region', { name: 'Shorts' }); };
const next = () => fireEvent.click(button('Next', page()));

test('one Short at a time, and nothing plays before a tap', async () => {
  const { player } = await begin();
  await open();
  expect(player.mounted).toHaveLength(1);
  expect(player.last.play).toBeFalsy();
  act(() => player.last.onState('ended'));
  expect(player.mounted).toHaveLength(1);
});
test('Next plays the next one, because it is a tap', async () => {
  const { player } = await begin();
  await open();
  const first = player.last.id;
  next();
  expect(player.last.id).not.toBe(first);
  expect(player.last.play).toBe(true);
  expect(player.destroyed).toBe(1);
});
test('passed Shorts do not come back', async () => {
  const { store, player } = await begin();
  await open();
  const first = player.last.id;
  next();
  await waitFor(async () => expect((await store.paths())[0]!.done).toEqual([first]));
  fireEvent.click(button('Home', menu()));
  await open();
  expect(player.last.id).not.toBe(first);
  expect(player.last.play).toBeFalsy();
});
test('after 10 the app offers a longer lesson of the same subject', async () => {
  const { player } = await begin();
  await open();
  for (let i = 0; i < 10; i++) next();
  expect(within(page()).getByRole('heading', { name: 'That was 10 Shorts' })).toBeTruthy();
  expect(player.destroyed).toBe(10);
  const lesson = page().querySelector<HTMLElement>('[data-open]')!;
  expect(lesson.dataset.open).toBe(subject('ai').steps[0]!.main[0]);
  fireEvent.click(button('More Shorts', page()));
  expect(player.mounted).toHaveLength(11);
});
test('the offered lesson opens', async () => {
  await begin();
  await open();
  for (let i = 0; i < 10; i++) next();
  fireEvent.click(page().querySelector<HTMLElement>('[data-open]')!);
  const watch = await screen.findByRole('region', { name: 'Watch' });
  expect(button('Back to Shorts', watch)).toBeTruthy();
});
test('the end', async () => {
  await begin({ videos: [...catalogVideos(NOW), ...shorts.slice(0, 2)] });
  await open();
  next();
  next();
  expect(within(page()).getByText('No more Shorts for now. New ones come when your channels post them.')).toBeTruthy();
});
test('Save and Not useful', async () => {
  const { store, player } = await begin();
  await open();
  const a = player.last.id;
  fireEvent.click(button('Save', page()));
  await waitFor(async () => expect((await store.saved()).map((s) => s.id)).toEqual([a]));
  fireEvent.click(button('Not useful', page()));
  await waitFor(async () => expect(await store.removed()).toEqual(new Set([a])));
  expect(player.last.id).not.toBe(a);
});
test('a Short that cannot play here is passed', async () => {
  const { store, player } = await begin();
  await open();
  const a = player.last.id;
  act(() => player.last.onError(150));
  await waitFor(() => expect(player.last.id).not.toBe(a));
  expect(await store.removed()).toEqual(new Set([a]));
});
test('leaving Shorts stops the player', async () => {
  const { player } = await begin();
  await open();
  fireEvent.click(button('Home', menu()));
  await waitFor(() => expect(player.destroyed).toBe(1));
});
test('Shorts can be turned off in Settings', async () => {
  const { store } = await begin();
  expect(button('Shorts', menu())).toBeTruthy();
  fireEvent.click(button('Settings'));
  fireEvent.click(await screen.findByRole('checkbox', { name: /^Shorts/ }));
  await waitFor(async () => expect((await store.settings())!.shorts).toBe(false));
  fireEvent.click(button('Back to feed'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Settings' })).toBeNull());
  expect(within(menu()).queryByRole('button', { name: 'Shorts' })).toBeNull();
});
test('Shorts that arrive while the page is open and empty are shown', async () => {
  const app = (videos: Video[]) => ({ data: { settings, videos: new Map(videos.map((v) => [v.id, v])), paths: [], removed: new Set(), gone: new Set(), saved: [], places: new Map() } }) as unknown as AppData;
  const { mount } = fakePlayer(), shown = (videos: Video[]) => <Shorts app={app(videos)} today="2026-12-24" mountPlayer={mount} onOpen={() => {}} />;
  const { rerender } = render(shown([]));
  expect(screen.getByText(/^No more Shorts for now/)).toBeTruthy();
  rerender(shown([video({ title: 'Prompting tip', seconds: 40 })]));
  expect(await screen.findByText('Prompting tip')).toBeTruthy();
});
