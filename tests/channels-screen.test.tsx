import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { CHANNELS } from '../src/catalog/channels';
import { subject } from '../src/catalog/subjects';
import { button, NOW, screen, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const ID = 'UCnewteacher', ibm = CHANNELS.find((c) => c.name === 'IBM Technology')!;
const now = subject('ai').steps[0]!;
const teacher = (o: object = {}) => video({ channelId: ID, channelTitle: 'New teacher', title: 'What is generative AI', found: true, fetchedAt: NOW, ...o });
const mine = teacher(), second = teacher({ title: 'What is an LLM' });
const ours = video({ channelId: ibm.id, channelTitle: ibm.name, title: 'What is generative AI today', fetchedAt: NOW });
const inFeed = (id: string) => document.querySelector(`main [data-card="${id}"]`) !== null;
const begin = (o: Parameters<typeof start>[0] = {}) => start({ videos: [...catalogVideos(NOW), mine, second, ours], ...o, prepare: async (s) => { await s.savePath({ subject: 'ai', stepId: now.id, done: now.main, easy: false }); await s.save(mine.id, 1); await o.prepare?.(s); } });
const watch = () => screen.findByRole('region', { name: 'Watch' });
const openSaved = async () => { fireEvent.click(button('Saved', screen.getByRole('navigation', { name: 'Menu' }))); fireEvent.click(await screen.findByRole('button', { name: /What is generative AI.*New teacher/ })); return watch(); };
const home = async () => { fireEvent.click(button(/^Back to/)); await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull()); fireEvent.click(button('Home')); };
const panel = (w: HTMLElement) => within(w).getByRole('group', { name: 'This channel' });

test('Trust brings the videos of a channel into the feed, and Stop trusting takes them out', async () => {
  const { store } = await begin();
  expect(inFeed(mine.id)).toBe(false);
  let w = await openSaved();
  expect(within(w).queryByRole('group', { name: 'This channel' })).toBeNull();
  fireEvent.click(button('New teacher', w));
  expect(within(panel(w)).getByText(/not one of your channels/)).toBeTruthy();
  fireEvent.click(button('Trust channel', panel(w)));
  await waitFor(async () => expect(await store.choices()).toMatchObject([{ id: ID, choice: 'trusted', subject: 'ai', lang: 'english' }]));
  expect(within(panel(w)).getByText(/You trust this channel for AI/)).toBeTruthy();
  await home();
  await waitFor(() => expect(inFeed(second.id)).toBe(true));
  w = await openSaved();
  fireEvent.click(button('New teacher', w));
  fireEvent.click(button('Stop trusting', panel(w)));
  await waitFor(async () => expect(await store.choices()).toEqual([]));
  // Saved videos stay on the phone. The others leave it.
  await waitFor(async () => { const ids = (await store.videos()).map((v) => v.id); expect(ids).toContain(mine.id); expect(ids).not.toContain(second.id); });
  await home();
  expect(inFeed(mine.id)).toBe(false);
});
test('a channel can be trusted for the other subject', async () => {
  const { store } = await begin();
  const w = await openSaved();
  fireEvent.click(button('New teacher', w));
  fireEvent.click(button('Content', panel(w)));
  fireEvent.click(button('Trust channel', panel(w)));
  await waitFor(async () => expect(await store.choices()).toMatchObject([{ subject: 'content' }]));
});
test('Hide takes all videos of a channel out of the feed, and Show again brings them back', async () => {
  const { store } = await begin();
  await waitFor(() => expect(inFeed(ours.id)).toBe(true));
  fireEvent.click(document.querySelector<HTMLElement>(`main [data-card="${ours.id}"] [data-open], main [data-card="${ours.id}"][data-open]`)!);
  let w = await watch();
  fireEvent.click(button('IBM Technology', w));
  expect(within(panel(w)).getByText(/one of your channels/)).toBeTruthy();
  fireEvent.click(button('Hide channel', panel(w)));
  expect(within(panel(w)).getByText(/is hidden/)).toBeTruthy();
  await home();
  expect(inFeed(ours.id)).toBe(false);
  expect(await store.removed()).toEqual(new Set()); // no video is marked, so nothing is lost
  fireEvent.click(button('Settings'));
  const page = await screen.findByRole('region', { name: 'Settings' });
  fireEvent.click(button(/^See all channels/, page));
  fireEvent.click(button('Show again: IBM Technology', page));
  await waitFor(async () => expect(await store.choices()).toEqual([]));
  fireEvent.click(button('Back to feed'));
  await waitFor(() => expect(inFeed(ours.id)).toBe(true));
});
test('a hidden channel is gone from Search too, and stays in Saved and own courses', async () => {
  await begin({ prepare: async (s) => { await s.saveChoice({ id: ID, choice: 'hidden', subject: 'ai', lang: 'english', at: 1 }); await s.saveCourse({ id: 'own-1', name: 'Mine', ids: [mine.id, second.id], madeAt: 1 }); } });
  fireEvent.click(button('Search', screen.getByRole('navigation', { name: 'Menu' })));
  fireEvent.input(screen.getByLabelText('Search videos'), { target: { value: 'generative' } });
  expect(await screen.findByRole('button', { name: /What is generative AI today/ })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /New teacher/ })).toBeNull();
  await openSaved();
  await home();
  fireEvent.click(button('Courses', screen.getByRole('group', { name: 'Feed' })));
  expect(button(/Mine.*0 of 2 lessons done/, screen.getByRole('region', { name: 'My courses' }))).toBeTruthy();
});
test('YouTube search leaves out hidden channels', async () => {
  await begin({ youtube: [{ id: 'fromsearch1', title: 'AI agents today' }], prepare: async (s) => { await s.saveChoice({ id: 'UCnew', choice: 'hidden', subject: 'ai', lang: 'english', at: 1 }); } });
  fireEvent.click(button('Search', screen.getByRole('navigation', { name: 'Menu' })));
  fireEvent.input(screen.getByLabelText('Search videos'), { target: { value: 'agents xyz' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Search all of YouTube' }));
  expect(await screen.findByText(/Searched for/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /AI agents today/ })).toBeNull();
});
test('Settings lists every channel, and a trusted one can be removed there', async () => {
  const { store } = await begin({ prepare: async (s) => { await s.saveChoice({ id: ID, choice: 'trusted', subject: 'ai', lang: 'english', at: 1 }); } });
  fireEvent.click(button('Settings'));
  const page = await screen.findByRole('region', { name: 'Settings' });
  fireEvent.click(button(`See all channels (${CHANNELS.length + 1})`, page));
  expect(within(page).getAllByRole('button', { name: /^Hide: / })).toHaveLength(CHANNELS.length);
  fireEvent.click(button('Remove: New teacher', page));
  await waitFor(async () => expect(await store.choices()).toEqual([]));
  expect(within(page).queryByRole('button', { name: 'Remove: New teacher' })).toBeNull();
});
