import { act, fireEvent } from '@testing-library/preact';
import { afterEach, expect, test, vi } from 'vitest';
import { subject } from '../src/catalog/subjects';
import type { Chapter } from '../src/types';
import { button, NOW, screen, start, waitFor, within } from './app-helpers';
import { catalogVideos } from './helpers';

const first = subject('ai').steps[0]!.main[0]!;
const topics = (n: number): Chapter[] => Array.from({ length: n }, (_, i) => ({ at: i * 50, name: `Topic ${i + 1}` }));
const withTopics = (chapters: Chapter[]) => catalogVideos(NOW).map((v) => ({ ...v, chapters: v.id === first ? chapters : [] }));
const open = async () => { fireEvent.click(document.querySelector<HTMLElement>(`[data-card="${first}"] [data-open]`)!); return screen.findByRole('region', { name: 'Watch' }); };
const list = () => screen.getByRole('list', { name: 'Topics in this video' });
afterEach(() => { vi.useRealTimers(); });

test('shows the topics with their times, and tapping one jumps there', async () => {
  const { player } = await start({ videos: withTopics(topics(3)) });
  await open();
  expect(within(list()).getAllByRole('button').map((b) => b.textContent)).toEqual(['0:00Topic 1', '0:50Topic 2', '1:40Topic 3']);
  fireEvent.click(button(/Topic 3/, list()));
  expect(player.jumps).toEqual([100]);
});
test('a jump is remembered, even when Back is pressed right after it', async () => {
  const { store } = await start({ videos: withTopics(topics(3)) });
  await open();
  fireEvent.click(button(/Topic 3/, list()));
  fireEvent.click(button('Back to feed'));
  await waitFor(async () => expect((await store.places())[0]?.at).toBe(100));
});
test('a slow player cannot bring the old place back', async () => {
  const { store, player } = await start({ videos: withTopics(topics(3)) });
  await open();
  act(() => player.last.onState('playing'));
  player.at = 30;
  player.slow = true; // the player still says 30 when Back is pressed
  fireEvent.click(button(/Topic 3/, list()));
  fireEvent.click(button('Back to feed'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  await waitFor(async () => expect((await store.places())[0]?.at).toBe(100));
});
test('after the jump the player is trusted again', async () => {
  const { store, player } = await start({ videos: withTopics(topics(3)) });
  await open();
  fireEvent.click(button(/Topic 3/, list()));
  player.at = 101;
  act(() => player.last.onState('playing'));
  player.at = 20; // moved back by hand on the timeline
  act(() => player.last.onState('paused'));
  await waitFor(async () => expect((await store.places())[0]?.at).toBe(20));
});
test('a jump that never arrives does not block the real place', async () => {
  const { store, player } = await start({ videos: withTopics(topics(3)) });
  await open();
  player.slow = true;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  fireEvent.click(button(/Topic 3/, list()));
  vi.advanceTimersByTime(5000);
  vi.useRealTimers();
  player.at = 30;
  act(() => player.last.onState('paused'));
  await waitFor(async () => expect((await store.places())[0]?.at).toBe(30));
});
test('marks the topic that is playing', async () => {
  const { player } = await start({ videos: withTopics(topics(3)) });
  await open();
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  act(() => player.last.onState('playing'));
  player.at = 60;
  act(() => { vi.advanceTimersByTime(1000); });
  expect(within(list()).getAllByRole('button').map((b) => b.getAttribute('aria-current'))).toEqual([null, 'true', null]);
});
test('a long list starts short and can be opened', async () => {
  await start({ videos: withTopics(topics(12)) });
  await open();
  expect(within(list()).getAllByRole('button')).toHaveLength(6);
  fireEvent.click(button('Show all 12 topics'));
  expect(within(list()).getAllByRole('button')).toHaveLength(12);
});
test('says so when the creator wrote no times', async () => {
  const { asked } = await start({ videos: withTopics([]), description: 'x' });
  await open();
  expect(screen.getByText('The creator added no timestamps to this video.')).toBeTruthy();
  expect(asked).toEqual([]);
});
test('a video saved before this feature gets its topics when it is opened, once', async () => {
  const { store, asked } = await start({ description: '0:00 One\n1:00 Two\n2:00 Three' });
  await open();
  expect(await screen.findByRole('list', { name: 'Topics in this video' })).toBeTruthy();
  await waitFor(async () => expect((await store.videos()).find((v) => v.id === first)!.chapters).toHaveLength(3));
  expect((await store.videos()).find((v) => v.id === first)!.fetchedAt).toBe(NOW);
  fireEvent.click(button('Back to feed'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  await open();
  expect(asked).toEqual([first]);
});
test('when the topics cannot be loaded, the video still works', async () => {
  await start({ description: 'server' });
  await open();
  expect(await screen.findByText('The topics could not be loaded.')).toBeTruthy();
  expect(button('Done', screen.getByRole('region', { name: 'Watch' }))).toBeTruthy();
});
test('names from YouTube are shown as plain text', async () => {
  await start({ videos: withTopics([{ at: 0, name: '<b>One</b>' }, { at: 9, name: 'Two' }, { at: 20, name: 'Three' }]) });
  await open();
  expect(within(list()).getByText('<b>One</b>')).toBeTruthy();
});
