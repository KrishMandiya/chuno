import { act, fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import type { Store } from '../src/store/db';
import { button, NOW, screen, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const [first, second, third] = subject('ai').steps[0]!.main as [string, string, string];
const DAY = 86_400_000;
const page = () => screen.getByRole('region', { name: 'History' });
const openHistory = async () => { fireEvent.click(button('Saved')); fireEvent.click(button(/^History/)); return screen.findByRole('region', { name: 'History' }); };
const rows = () => [...page().querySelectorAll<HTMLElement>('[data-open]')].map((r) => r.dataset.open);
const openFirst = async () => { fireEvent.click(document.querySelector<HTMLElement>(`[data-card="${first}"] [data-open]`)!); await screen.findByRole('region', { name: 'Watch' }); };
const leave = async () => { fireEvent.click(button('Back to feed')); await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull()); };
const three = async (s: Store) => {
  await s.saveWatched({ id: first, when: NOW - 60_000 });
  await s.savePlace({ id: first, at: 380, when: NOW - 60_000 });
  await s.saveWatched({ id: second, when: NOW - DAY, doneAt: NOW - DAY });
  await s.savePath({ subject: 'ai', stepId: subject('ai').steps[0]!.id, done: [second], easy: false });
  await s.saveWatched({ id: third, when: 0 });
};

test('a video that was played is in History, with the place where it stopped', async () => {
  const { player, store } = await start();
  await openFirst();
  act(() => player.last.onState('playing'));
  player.at = 380;
  await leave();
  await openHistory();
  expect(within(page()).getByRole('heading', { name: 'Today' })).toBeTruthy();
  expect(rows()).toEqual([first]);
  expect(within(page()).getByText(/stopped at 6:20/)).toBeTruthy();
  await waitFor(async () => expect(await store.history()).toEqual([{ id: first, when: NOW }]));
});
test('opening a video without playing it, or for a moment, does not count', async () => {
  const { player, store } = await start();
  await openFirst();
  await leave();
  await openFirst();
  act(() => player.last.onState('playing'));
  player.at = 6;
  await leave();
  expect(await store.history()).toEqual([]);
  await openHistory();
  expect(within(page()).getByText(/Nothing here yet/)).toBeTruthy();
  expect(within(page()).queryByRole('button', { name: 'Edit' })).toBeNull();
  expect(within(page()).queryByRole('textbox')).toBeNull();
});
test('Done puts it in History, and Undo takes it out again', async () => {
  const { store } = await start();
  fireEvent.click(button('Done', document.querySelector<HTMLElement>(`[data-card="${first}"]`)!));
  await waitFor(async () => expect(await store.history()).toEqual([{ id: first, when: NOW, doneAt: NOW }]));
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(async () => expect(await store.history()).toEqual([]));
});
test('Undo brings back the day it had before', async () => {
  const { store } = await start({ prepare: (s) => s.saveWatched({ id: first, when: 5 }) });
  fireEvent.click(button('Done', document.querySelector<HTMLElement>(`[data-card="${first}"]`)!));
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(async () => expect(await store.history()).toEqual([{ id: first, when: 5 }]));
});
test('each day has its videos, and each video says how far it was watched', async () => {
  await start({ prepare: three });
  await openHistory();
  expect(within(page()).getAllByRole('heading').map((h) => h.textContent)).toEqual(['History', 'Today', 'Yesterday', 'Earlier']);
  expect([...page().querySelectorAll('.row .quiet')].map((q) => q.textContent!.replace(/^Channel \d+, /, ''))).toEqual(['stopped at 6:20', 'finished', 'watched']);
});
test('a video opens on top of History, and Back returns to it', async () => {
  const { player } = await start({ prepare: three });
  await openHistory();
  fireEvent.click(page().querySelector<HTMLElement>(`[data-open="${first}"]`)!);
  const watch = await screen.findByRole('region', { name: 'Watch' });
  expect(player.last).toMatchObject({ id: first, start: 380 });
  fireEvent.click(button('Back to History', watch));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  expect(page()).toBeTruthy();
  fireEvent.click(button('Back to Saved', page()));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'History' })).toBeNull());
  expect(screen.getByRole('region', { name: 'Saved videos' })).toBeTruthy();
});
test('the search finds words of the title and the channel', async () => {
  await start({ videos: [...catalogVideos(NOW).filter((v) => ![first, second].includes(v.id)), video({ id: first, title: 'Python loops', channelTitle: 'CampusX' }), video({ id: second, title: 'A better hook', channelTitle: 'Think Media' })], prepare: three });
  await openHistory();
  const type = (value: string) => fireEvent.input(within(page()).getByLabelText('Search in History'), { target: { value } });
  type('LOOPS campus');
  expect(rows()).toEqual([first]);
  type('media');
  expect(rows()).toEqual([second]);
  type('cooking');
  expect(within(page()).getByText('No video in your History has these words.')).toBeTruthy();
  type('');
  expect(rows()).toHaveLength(3);
});
test('one video can be taken out, and Undo brings it back. Progress stays', async () => {
  const { store } = await start({ prepare: three });
  await openHistory();
  fireEvent.click(button('Edit', page()));
  fireEvent.click(within(page()).getAllByRole('button', { name: /^Remove .* from History/ })[1]!);
  expect(rows()).toEqual([first, third]);
  await waitFor(async () => expect((await store.history()).map((w) => w.id)).not.toContain(second));
  expect((await store.paths())[0]!.done).toEqual([second]);
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(async () => expect(await store.history()).toContainEqual({ id: second, when: NOW - DAY, doneAt: NOW - DAY }));
  expect(rows()).toHaveLength(3);
});
test('everything can be cleared, after a question. Progress and places stay', async () => {
  const { store } = await start({ prepare: three });
  await openHistory();
  fireEvent.click(button('Edit', page()));
  fireEvent.click(button('Clear History', page()));
  fireEvent.click(button('Keep it', await screen.findByRole('dialog')));
  expect(rows()).toHaveLength(3);
  fireEvent.click(button('Clear History', page()));
  fireEvent.click(button('Clear', await screen.findByRole('dialog')));
  await waitFor(async () => expect(await store.history()).toEqual([]));
  expect(within(page()).getByText(/Nothing here yet/)).toBeTruthy();
  expect((await store.paths())[0]!.done).toEqual([second]);
  expect(await store.places()).toHaveLength(1);
});
test('a long History is shown in parts', async () => {
  const many = Array.from({ length: 95 }, (_, i) => video({ id: `many${String(i).padStart(7, '0')}`, found: true }));
  await start({ videos: [...catalogVideos(NOW), ...many], prepare: async (s) => { for (const [i, v] of many.entries()) await s.saveWatched({ id: v.id, when: NOW - i * 3_600_000 }); } });
  await openHistory();
  expect(rows()).toHaveLength(40);
  fireEvent.click(button('Show older videos', page()));
  fireEvent.click(button('Show older videos', page()));
  expect(rows()).toHaveLength(95);
  expect(within(page()).queryByRole('button', { name: 'Show older videos' })).toBeNull();
});
test('videos without details are counted, not shown', async () => {
  await start({ prepare: async (s) => { await three(s); await s.saveWatched({ id: 'notknown001', when: 1 }); } });
  await openHistory();
  expect(rows()).toHaveLength(3);
  expect(within(page()).getByText(/Some videos are not shown/)).toBeTruthy();
});
test('when the last lesson of a step is finished from History, "Show" leads to the feed', async () => {
  const mains = subject('ai').steps[0]!.main;
  await start({ prepare: async (s) => { await s.savePath({ subject: 'ai', stepId: subject('ai').steps[0]!.id, done: mains.slice(1), easy: false }); await s.saveWatched({ id: first, when: NOW }); } });
  await openHistory();
  fireEvent.click(page().querySelector<HTMLElement>(`[data-open="${first}"]`)!);
  fireEvent.click(button('Done', await screen.findByRole('region', { name: 'Watch' })));
  const sheet = await screen.findByRole('dialog');
  fireEvent.click(sheet.querySelector<HTMLElement>('.button.main')!);
  await waitFor(() => expect(screen.queryByRole('region', { name: 'History' })).toBeNull());
  expect(button('Home').getAttribute('aria-current')).toBe('page');
});
