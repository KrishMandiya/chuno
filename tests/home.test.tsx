import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import type { Problem } from '../src/youtube/client';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const ai = subject('ai').steps;
const cards = () => [...document.querySelectorAll<HTMLElement>('[data-card]')].map((c) => c.dataset.card!);
const card = (id: string) => document.querySelector<HTMLElement>(`[data-card="${id}"]`)!;
const openAi = () => fireEvent.click(button('AI', screen.getByRole('navigation', { name: 'Subjects' })));
const finishStep = async (k = 0) => { for (const id of ai[k]!.main) { await waitFor(() => expect(card(id)).toBeTruthy()); fireEvent.click(button(/Done/, card(id))); } };

test('All shows both subjects and their steps', async () => {
  await start();
  expect(button('AI, step 1 of 6: Understand AI. 0 of 4 main lessons done')).toBeTruthy();
  expect(button(/Content, step 1 of 6.*Start editing/)).toBeTruthy();
  expect(cards().slice(0, 2)).toEqual([ai[0]!.main[0], subject('content').steps[0]!.main[0]]);
  expect(screen.getByText('Videos and pictures from YouTube')).toBeTruthy();
});
test('with one subject there is no All', async () => {
  await start({ settings: { ...settings, subjects: ['ai'] } });
  expect(within(screen.getByRole('navigation', { name: 'Subjects' })).getAllByRole('button').map((b) => b.textContent || b.getAttribute('aria-label'))).toEqual(['AI', 'Your subjects']);
  expect(screen.getByRole('heading', { name: 'Understand AI' })).toBeTruthy();
});
test('Done removes only that card, adds progress and can be undone', async () => {
  const { store } = await start();
  openAi();
  const before = cards(), id = ai[0]!.main[0]!;
  fireEvent.click(button(/Done/, card(id)));
  expect(cards()).toEqual(before.filter((x) => x !== id));
  expect(screen.getByText(/1 of 4 main lessons done/)).toBeTruthy();
  expect(await screen.findByText('Done. 1 of 4 main lessons.')).toBeTruthy();
  await waitFor(async () => expect((await store.paths())[0]!.done).toEqual([id]));
  fireEvent.click(button('Undo'));
  expect(cards()).toEqual(before);
  await waitFor(async () => expect((await store.paths())[0]!.done).toEqual([]));
});
test('finishing a step opens the next one and changes the feed', async () => {
  await start();
  openAi();
  await finishStep();
  const sheet = await screen.findByRole('dialog');
  expect(within(sheet).getByRole('heading', { name: 'Understand AI is finished' })).toBeTruthy();
  fireEvent.click(button('Show Prompting', sheet));
  expect(screen.getByRole('heading', { name: 'Prompting' })).toBeTruthy();
  expect(cards().slice(0, 3)).toEqual(ai[1]!.main);
});
test('I know this step', async () => {
  await start();
  openAi();
  fireEvent.click(button('I know this step'));
  expect(screen.getByRole('heading', { name: 'Prompting' })).toBeTruthy();
  fireEvent.click(button('Undo'));
  expect(screen.getByRole('heading', { name: 'Understand AI' })).toBeTruthy();
});
test('moving to any step', async () => {
  await start();
  openAi();
  fireEvent.click(button('See all steps'));
  fireEvent.click(button(/Agents with code/, await screen.findByRole('dialog')));
  expect(screen.getByRole('heading', { name: 'Agents with code' })).toBeTruthy();
  expect(screen.getByText(/You need basic Python for this step/)).toBeTruthy();
});
test('when every main lesson was removed, a button opens the next step', async () => {
  await start({ prepare: async (s) => { for (const id of ai[0]!.main) await s.remove(id); } });
  openAi();
  fireEvent.click(button('Open Prompting'));
  expect(screen.getByRole('heading', { name: 'Prompting' })).toBeTruthy();
});
test('Continue watching shows the last unfinished video and the time left', async () => {
  const [a, b] = ai[0]!.main as [string, string];
  await start({ prepare: async (s) => { await s.savePlace({ id: a, at: 60, when: 1 }); await s.savePlace({ id: b, at: 240, when: 2 }); } });
  const row = button(/Continue watching/);
  expect(row.dataset.open).toBe(b);
  expect(row.textContent).toContain('6 min left');
});
test('titles from YouTube are shown as plain text', async () => {
  const bad = '<img src=x onerror=alert(1)>';
  await start({ videos: catalogVideos(NOW).map((v) => (v.id === ai[0]!.main[0] ? { ...v, title: bad } : v)) });
  expect(screen.getByText(bad)).toBeTruthy();
  expect(document.querySelector('img[src="x"]')).toBeNull();
});

const messages: [Problem, string][] = [
  ['bad-key', 'Your YouTube key does not work'],
  ['blocked-site', 'Your key does not allow this website'],
  ['api-off', 'YouTube is not turned on for your key'],
  ['limit', "Today's YouTube limit is used up"],
  ['server', 'YouTube did not answer'],
];
test.each(messages)('%s with a saved feed: a line above the feed, and the feed stays', async (update, title) => {
  await start({ update });
  expect(await screen.findByText(title)).toBeTruthy();
  expect(cards().length).toBeGreaterThan(5);
});
test.each(messages)('%s with nothing saved: a full message', async (update, title) => {
  await start({ update, videos: [] });
  expect(await screen.findByRole('heading', { name: title })).toBeTruthy();
});
test('offline with a saved feed', async () => {
  await start({ online: false });
  expect(await screen.findByText('You are offline')).toBeTruthy();
  expect(cards().length).toBeGreaterThan(5);
});
test('offline with nothing saved', async () => {
  await start({ online: false, videos: [] });
  expect(await screen.findByRole('heading', { name: 'Connect to the internet' })).toBeTruthy();
  expect(screen.getByText(/Your progress is safe/)).toBeTruthy();
});
test('videos that arrive later are added at the end, and nothing moves', async () => {
  const { store } = await start({ videos: catalogVideos(NOW), settings: { ...settings, subjects: ['ai'] } });
  const before = cards();
  const later = Array.from({ length: 15 }, (_, i) => video({ title: `What is generative AI ${i}`, fetchedAt: NOW }));
  await store.putVideos(later);
  Object.defineProperty(window, 'scrollY', { value: 5000, configurable: true });
  // A day later the app comes back to the screen and updates.
  for (const c of await store.channelState()) await store.saveChannelState({ ...c, updatedAt: 0 });
  document.dispatchEvent(new Event('visibilitychange'));
  await waitFor(() => later.forEach((v) => expect(card(v.id)).toBeTruthy()));
  expect(cards().slice(0, before.length)).toEqual(before);
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
});
test('a video without a large picture shows the small one, not the grey picture of YouTube', async () => {
  await start();
  const img = document.querySelector<HTMLImageElement>('main .big img')!;
  expect(img.src).toMatch(/hq720\.jpg$/);
  Object.defineProperty(img, 'naturalWidth', { value: 120 }); // YouTube's grey picture is always this wide
  fireEvent.load(img);
  expect(img.src).toMatch(/mqdefault\.jpg$/);
});
