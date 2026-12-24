import { act, fireEvent } from '@testing-library/preact';
import { afterEach, expect, test, vi } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { button, screen, start, waitFor, within } from './app-helpers';

const [first, second] = subject('ai').steps[0]!.main as [string, string];
const watch = () => screen.getByRole('region', { name: 'Watch' });
const open = async (id = first) => { fireEvent.click(document.querySelector<HTMLElement>(`[data-card="${id}"] [data-open]`)!); await screen.findByRole('region', { name: 'Watch' }); };
const goBack = async () => { fireEvent.click(button('Back to feed')); await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull()); };
const placeOf = async (s: Awaited<ReturnType<typeof start>>['store'], id = first) => (await s.places()).find((p) => p.id === id)?.at;
afterEach(() => { vi.useRealTimers(); });

test('moves to 40:00, goes back, and starts at 40:00 next time', async () => {
  const { store, player } = await start({ videos: undefined });
  // The invented lessons are 10 minutes long, so 8:00 is used here.
  await open();
  expect(player.last).toMatchObject({ id: first, start: 0 });
  act(() => player.last.onState('playing'));
  player.at = 480;
  await goBack();
  expect(player.destroyed).toBe(1);
  await waitFor(async () => expect(await placeOf(store)).toBe(480));
  expect(button(/Continue watching/).dataset.open).toBe(first);
  await open();
  expect(player.last.start).toBe(480);
  expect(screen.getByText(/Continues from 8:00/)).toBeTruthy();
});
test("the phone's own Back also saves the place", async () => {
  const { store, player } = await start();
  await open();
  act(() => player.last.onState('playing'));
  player.at = 200;
  history.back();
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  await waitFor(async () => expect(await placeOf(store)).toBe(200));
});
test('pausing, hiding the app and closing the page save the place', async () => {
  const { store, player } = await start();
  await open();
  act(() => player.last.onState('playing'));
  player.at = 100;
  act(() => player.last.onState('paused'));
  await waitFor(async () => expect(await placeOf(store)).toBe(100));
  player.at = 150;
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  await waitFor(async () => expect(await placeOf(store)).toBe(150));
  player.at = 180;
  window.dispatchEvent(new Event('pagehide'));
  expect(JSON.parse(localStorage.getItem('focus-feed.place')!).at).toBe(180); // at once, without waiting
});
test('the place is saved every 5 seconds while playing', async () => {
  const { player } = await start();
  await open();
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  act(() => player.last.onState('playing'));
  player.at = 77;
  vi.advanceTimersByTime(4999);
  expect(localStorage.getItem('focus-feed.place')).toBeNull();
  vi.advanceTimersByTime(1);
  expect(JSON.parse(localStorage.getItem('focus-feed.place')!).at).toBe(77);
});
test('a video that was never started keeps its old place', async () => {
  const { store } = await start({ prepare: async (s) => { await s.savePlace({ id: first, at: 300, when: 1 }); } });
  await open();
  await goBack();
  expect(await placeOf(store)).toBe(300);
});
test('watching to the end counts as Done and starts nothing by itself', async () => {
  const { store, player } = await start();
  await open();
  act(() => player.last.onState('playing'));
  act(() => player.last.onState('ended'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  expect(document.querySelector(`[data-card="${first}"]`)).toBeNull();
  await waitFor(async () => expect((await store.paths()).find((p) => p.subject === 'ai')!.done).toEqual([first]));
  expect(player.mounted).toHaveLength(1);
});
test('Too hard removes the video, shows easier ones, and can be undone', async () => {
  const { store } = await start();
  await open();
  fireEvent.click(button('Too hard'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  expect(document.querySelector(`[data-card="${first}"]`)).toBeNull();
  await waitFor(async () => { expect(await store.removed()).toEqual(new Set([first])); expect((await store.paths()).find((p) => p.subject === 'ai')!.easy).toBe(true); });
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(async () => expect(await store.removed()).toEqual(new Set()));
  expect(document.querySelector(`[data-card="${first}"]`)).not.toBeNull();
});
test('Not useful removes only that video', async () => {
  const { store } = await start();
  await open();
  fireEvent.click(button('Not useful'));
  await waitFor(async () => expect(await store.removed()).toEqual(new Set([first])));
  expect(document.querySelector(`[data-card="${second}"]`)).not.toBeNull();
});
test('the next main lesson can be opened from here', async () => {
  const { player } = await start();
  await open();
  act(() => player.last.onState('playing'));
  player.at = 60;
  fireEvent.click(within(watch()).getByRole('button', { name: new RegExp('min') }));
  await waitFor(() => expect(player.last.id).toBe(second));
  expect(player.last.start).toBe(0);
});
test.each([100, 101, 150])('a video that cannot play here (error %i) leaves the feed', async (code) => {
  const { store, player } = await start();
  await open();
  act(() => player.last.onError(code));
  expect(await screen.findByText('This video cannot play here.')).toBeTruthy();
  await goBack();
  expect(document.querySelector(`[data-card="${first}"]`)).toBeNull();
  await waitFor(async () => expect(await store.removed()).toEqual(new Set([first])));
});
test('another player problem keeps the video', async () => {
  const { store, player } = await start();
  await open();
  act(() => player.last.onError(5));
  expect(await screen.findByText(/The player had a problem/)).toBeTruthy();
  await goBack();
  expect(document.querySelector(`[data-card="${first}"]`)).not.toBeNull();
  expect(await store.removed()).toEqual(new Set());
});
test('Large view leaves only the bar and the player', async () => {
  await start();
  await open();
  fireEvent.click(button('Large view'));
  expect(within(watch()).queryByRole('button', { name: 'Done' })).toBeNull();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(within(watch()).getByRole('button', { name: 'Done' })).toBeTruthy();
});

test('Save keeps a video in Saved, also after it is done', async () => {
  const { store } = await start();
  fireEvent.click(button('Saved'));
  expect(await screen.findByText('Nothing saved yet. Press Save on a video to keep it here.')).toBeTruthy();
  fireEvent.click(button('Home'));
  await open();
  fireEvent.click(button('Save'));
  expect(button('Saved', watch()).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(button('Done'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  fireEvent.click(button('Saved'));
  const list = await screen.findByRole('region', { name: 'Saved videos' });
  await waitFor(() => expect(within(list).getAllByRole('button').some((b) => b.dataset.open === first)).toBe(true));
  expect((await store.saved()).map((s) => s.id)).toEqual([first]);
  fireEvent.click(within(list).getAllByRole('button').find((b) => b.dataset.open === first)!);
  fireEvent.click(button('Saved', await screen.findByRole('region', { name: 'Watch' })));
  await waitFor(async () => expect(await store.saved()).toEqual([]));
});
test('a quick double tap on Back goes back only once', async () => {
  await start();
  await open();
  const spy = vi.spyOn(history, 'back');
  const b = button('Back to feed');
  fireEvent.click(b);
  fireEvent.click(b);
  expect(spy).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  await open(second); // and the next video can be closed again
  await goBack();
});
