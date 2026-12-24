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
  fireEvent.click(button('Trust', w));
  fireEvent.click(button('AI', panel(w))); // one tap on a subject is enough
  await waitFor(async () => expect(await store.choices()).toMatchObject([{ id: ID, choice: 'trusted', subjects: ['ai'], lang: 'english' }]));
  expect(button('AI', panel(w)).getAttribute('aria-pressed')).toBe('true');
  expect(button('Trusted', w)).toBeTruthy();
  await home();
  await waitFor(() => expect(inFeed(second.id)).toBe(true));
  w = await openSaved();
  fireEvent.click(button('Trusted', w));
  fireEvent.click(button('Stop trusting', panel(w)));
  await waitFor(async () => expect(await store.choices()).toEqual([]));
  // Saved videos stay on the phone. The others leave it.
  await waitFor(async () => { const ids = (await store.videos()).map((v) => v.id); expect(ids).toContain(mine.id); expect(ids).not.toContain(second.id); });
  await home();
  expect(inFeed(mine.id)).toBe(false);
});
test('a channel can be trusted for more than one subject, and one always stays', async () => {
  const { store } = await begin();
  const w = await openSaved();
  fireEvent.click(button('Trust', w));
  fireEvent.click(button('AI', panel(w)));
  fireEvent.click(button('Content', panel(w)));
  await waitFor(async () => expect(await store.choices()).toMatchObject([{ subjects: ['ai', 'content'] }]));
  expect(button('AI', panel(w)).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(button('AI', panel(w)));
  fireEvent.click(button('Content', panel(w))); // the last one: Stop trusting is a button of its own
  await waitFor(async () => expect(await store.choices()).toMatchObject([{ subjects: ['content'] }]));
  expect(button('Content', panel(w)).getAttribute('aria-pressed')).toBe('true');
});
test('Hide takes all videos of a channel out of the feed, and Show again brings them back', async () => {
  const { store } = await begin();
  await waitFor(() => expect(inFeed(ours.id)).toBe(true));
  fireEvent.click(document.querySelector<HTMLElement>(`main [data-card="${ours.id}"] [data-open], main [data-card="${ours.id}"][data-open]`)!);
  let w = await watch();
  fireEvent.click(button('Channel options', w)); // quiet, because most videos are from our channels
  expect(within(panel(w)).getByText(/One of your channels/)).toBeTruthy();
  fireEvent.click(button('Hide channel', panel(w)));
  expect(button('Hidden', w)).toBeTruthy();
  expect(button('Show again', panel(w))).toBeTruthy();
  await home();
  expect(inFeed(ours.id)).toBe(false);
  expect(await store.removed()).toEqual(new Set()); // no video is marked, so nothing is lost
  fireEvent.click(button('Settings'));
  fireEvent.click(button('See all channels', await screen.findByRole('region', { name: 'Settings' })));
  const page = await screen.findByRole('region', { name: 'Your channels' });
  fireEvent.click(button('Show again: IBM Technology', page));
  await waitFor(async () => expect(await store.choices()).toEqual([]));
  fireEvent.click(button('Back to Settings', page));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Your channels' })).toBeNull());
  fireEvent.click(button('Back to feed'));
  await waitFor(() => expect(inFeed(ours.id)).toBe(true));
});
test('a hidden channel is gone from Search too, and stays in Saved and own courses', async () => {
  await begin({ prepare: async (s) => { await s.saveChoice({ id: ID, choice: 'hidden', subjects: ['ai'], lang: 'english', at: 1 }); await s.saveCourse({ id: 'own-1', name: 'Mine', ids: [mine.id, second.id], madeAt: 1 }); } });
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
  await begin({ youtube: [{ id: 'fromsearch1', title: 'AI agents today' }], prepare: async (s) => { await s.saveChoice({ id: 'UCnew', choice: 'hidden', subjects: ['ai'], lang: 'english', at: 1 }); } });
  fireEvent.click(button('Search', screen.getByRole('navigation', { name: 'Menu' })));
  fireEvent.input(screen.getByLabelText('Search videos'), { target: { value: 'agents xyz' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Search all of YouTube' }));
  expect(await screen.findByText(/Searched for/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /AI agents today/ })).toBeNull();
});
const FOLLOWED = CHANNELS.filter((c) => c.subjects.some((s) => s === 'ai' || s === 'content'));
test('Settings lists every channel of your subjects, and a trusted one can be removed there', async () => {
  const { store } = await begin({ prepare: async (s) => { await s.saveChoice({ id: ID, choice: 'trusted', subjects: ['ai'], lang: 'english', at: 1 }); } });
  fireEvent.click(button('Settings'));
  const settingsPage = await screen.findByRole('region', { name: 'Settings' });
  expect(within(settingsPage).getByText(`${FOLLOWED.length + 1} channels bring videos into your feeds.`)).toBeTruthy();
  fireEvent.click(button('See all channels', settingsPage));
  const page = await screen.findByRole('region', { name: 'Your channels' });
  expect(within(page).getAllByRole('button', { name: /^Hide: / })).toHaveLength(FOLLOWED.length);
  fireEvent.click(button('Remove: New teacher', page));
  await waitFor(async () => expect(await store.choices()).toEqual([]));
  expect(within(page).queryByRole('button', { name: 'Remove: New teacher' })).toBeNull();
});
test('a teacher of two followed subjects is listed once, with the other subject under the name', async () => {
  await begin({ settings: { key: 'k', privacyAt: 1, subjects: ['ai', 'aiml', 'programming'], langs: ['english', 'hinglish'] } });
  fireEvent.click(button('Settings'));
  fireEvent.click(button('See all channels', await screen.findByRole('region', { name: 'Settings' })));
  const page = await screen.findByRole('region', { name: 'Your channels' });
  expect(within(page).getAllByRole('button', { name: 'Hide: CodeWithHarry' })).toHaveLength(1);
  expect(within(page).getByText('CodeWithHarry').parentElement!.textContent).toBe('CodeWithHarryAlso Programming and AI/ML');
  expect(within(page).queryByText('StudioBinder')).toBeNull(); // only for Content
});
test('changing the subjects of a channel keeps the one that is not followed now', async () => {
  const { store } = await begin({ prepare: async (s) => { await s.saveChoice({ id: ID, choice: 'trusted', subjects: ['ai', 'business'], lang: 'english', at: 1 }); } });
  const w = await openSaved();
  fireEvent.click(button('Trusted', w));
  fireEvent.click(button('Content', panel(w)));
  await waitFor(async () => expect((await store.choices())[0]!.subjects.toSorted()).toEqual(['ai', 'business', 'content']));
});
