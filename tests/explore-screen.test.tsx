import { act, fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { makeTopic } from '../src/explore/topics';
import type { Store } from '../src/store/db';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const channel = Array.from({ length: 12 }, (_, i) => video({ id: `channel${String(i).padStart(4, '0')}`, title: `Claude Code idea ${i}`, published: '2026-12-01', fetchedAt: NOW }));
const youtube = [{ id: 'newvideo001', title: 'AI video editing in Premiere' }, { id: 'newvideo002', title: 'My AI editing workflow for video' }];
const withTopic = (text = 'AI video editing') => async (s: Store) => { await s.saveTopic(makeTopic(text, text, ['ai', 'content'], NOW)); };
const begin = (o: Parameters<typeof start>[0] = {}) => start({ videos: [...catalogVideos(NOW), ...channel], youtube, ...o });
const feeds = () => screen.getByRole('group', { name: 'Feed' });
const explore = () => fireEvent.click(button('Explore', feeds()));
const cards = () => [...document.querySelectorAll<HTMLElement>('main [data-card]')].map((c) => c.dataset.card!);
const card = (id: string) => document.querySelector<HTMLElement>(`main [data-card="${id}"]`)!;
const menu = (name: string) => fireEvent.click(button(name, screen.getByRole('navigation', { name: 'Menu' })));
async function search(text: string) {
  menu('Search');
  fireEvent.input(await screen.findByLabelText('Search videos'), { target: { value: text } });
  fireEvent.click(button('Search all of YouTube'));
  await screen.findByRole('heading', { name: 'From YouTube' });
}

test('My steps opens first, and Explore is one tap away', async () => {
  await begin();
  expect(button('My steps', feeds()).getAttribute('aria-pressed')).toBe('true');
  const steps = cards();
  explore();
  await waitFor(() => expect(cards().some((c) => c.startsWith('channel'))).toBe(true)); // from other steps
  expect(screen.queryByText(/step 1 of 6/)).toBeNull();
  expect(screen.getByText(/Search for something you like, then tap Add to Explore/)).toBeTruthy();
  fireEvent.click(button('My steps', feeds()));
  expect(cards()).toEqual(steps);
});
test('adding a topic after a search, and finding it in Explore without another search', async () => {
  const { store, searches } = await begin();
  await search('AI video editing');
  const add = screen.getByRole('group', { name: 'Want more like this?' });
  // The words belong to both subjects, so both are chosen.
  expect(within(add).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([['AI', 'true'], ['Content', 'true'], ['Add to Explore', null]]);
  fireEvent.click(button('Add to Explore', add));
  expect(await screen.findByText('“AI video editing” is in Explore.')).toBeTruthy();
  await waitFor(async () => expect((await store.topics())[0]).toMatchObject({ text: 'AI video editing', words: 'AI video editing', subjects: ['ai', 'content'] }));
  menu('Home');
  explore();
  await waitFor(() => expect(cards()).toContain('newvideo001'));
  expect(within(card('newvideo001')).getByText('AI video editing')).toBeTruthy();
  expect(searches).toHaveLength(1);
});
test('a new topic is shown at once, even when Home was on another subject', async () => {
  await begin();
  fireEvent.click(button('AI', screen.getByRole('navigation', { name: 'Subjects' })));
  await search('AI video editing');
  const add = screen.getByRole('group', { name: 'Want more like this?' });
  fireEvent.click(button('AI', add)); // only Content
  fireEvent.click(button('Add to Explore', add));
  menu('Home');
  explore();
  await waitFor(() => expect(cards()).toContain('newvideo001'));
});
test('watching alone adds nothing, but the app offers it while watching', async () => {
  const { store, player } = await begin();
  await search('AI video editing');
  fireEvent.click(document.querySelector<HTMLElement>('.search [data-open="newvideo001"]')!);
  const watch = await screen.findByRole('region', { name: 'Watch' });
  act(() => player.last.onState('playing'));
  expect(await store.topics()).toEqual([]);
  fireEvent.click(button('Add to Explore', within(watch).getByRole('group', { name: 'Want more like this?' })));
  await waitFor(async () => expect(await store.topics()).toHaveLength(1));
  expect(within(watch).queryByRole('button', { name: 'Add to Explore' })).toBeNull();
});
test('one subject can be left out, but not all', async () => {
  const { store } = await begin();
  await search('AI video editing');
  const add = () => screen.getByRole('group', { name: 'Want more like this?' });
  fireEvent.click(button('AI', add()));
  fireEvent.click(button('Content', add())); // the last one stays
  expect(button('Content', add()).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(button('Add to Explore', add()));
  await waitFor(async () => expect((await store.topics())[0]!.subjects).toEqual(['content']));
});
test('topics are searched again the next day, and shown by subject', async () => {
  const { searches } = await begin({ prepare: async (s) => { await s.saveTopic(makeTopic('AI video editing', 'AI video editing', ['content'], NOW)); } });
  explore();
  await waitFor(() => expect(cards()).toContain('newvideo001'));
  expect(searches).toHaveLength(1);
  fireEvent.click(button('AI', screen.getByRole('navigation', { name: 'Subjects' })));
  await waitFor(() => expect(cards()).not.toContain('newvideo001'));
  fireEvent.click(button('Content', screen.getByRole('navigation', { name: 'Subjects' })));
  await waitFor(() => expect(cards()).toContain('newvideo001'));
});
test('My steps alone uses no searches', async () => {
  const { searches } = await begin({ prepare: withTopic() });
  await new Promise((r) => setTimeout(r, 50));
  expect(searches).toEqual([]);
});
test('removing a topic, and Undo', async () => {
  const { store } = await begin({ prepare: withTopic() });
  explore();
  await waitFor(() => expect(cards()).toContain('newvideo001'));
  fireEvent.click(button('Remove AI video editing'));
  await waitFor(() => expect(cards()).not.toContain('newvideo001'));
  await waitFor(async () => expect(await store.topics()).toEqual([]));
  fireEvent.click(button('Undo'));
  await waitFor(() => expect(cards()).toContain('newvideo001'));
  await waitFor(async () => expect(await store.topics()).toHaveLength(1));
});
test('Done and Not useful work on a topic video', async () => {
  const { store } = await begin({ prepare: withTopic(), settings: { ...settings, subjects: ['ai'] } });
  explore();
  await waitFor(() => expect(cards()).toContain('newvideo001'));
  const open = (id: string) => fireEvent.click((card(id).matches('[data-open]') ? card(id) : card(id).querySelector<HTMLElement>('[data-open]'))!);
  open('newvideo001');
  let watch = await screen.findByRole('region', { name: 'Watch' });
  expect(within(watch).queryByRole('button', { name: 'Too hard' })).toBeNull();
  fireEvent.click(button('Done', watch));
  await waitFor(() => expect(cards()).not.toContain('newvideo001'));
  await waitFor(async () => expect((await store.paths())[0]!.done).toEqual(['newvideo001']));
  open('newvideo002');
  watch = await screen.findByRole('region', { name: 'Watch' });
  fireEvent.click(button('Not useful', watch));
  await waitFor(() => expect(cards()).not.toContain('newvideo002'));
  expect(await store.removed()).toEqual(new Set(['newvideo002']));
});
test('says when nothing fits a topic', async () => {
  await begin({ youtube: [{ id: 'newvideo009', title: 'Cricket highlights' }], prepare: withTopic() });
  explore();
  expect(await screen.findByText('No good videos for AI video editing today. Try other words if this happens often.')).toBeTruthy();
});
test('Explore has an end', async () => {
  await begin();
  explore();
  expect(await screen.findByText('That is the end for today. Explore changes every day.')).toBeTruthy();
});
test('when searches are used up, earlier videos stay', async () => {
  await begin({ youtube: 'limit', prepare: async (s) => { await withTopic()(s); await s.saveTopicVideos({ id: 'ai video editing', date: '2026-12-23', videos: [video({ id: 'earlier0001', title: 'AI video editing', found: true, fetchedAt: NOW })] }); } });
  explore();
  await waitFor(() => expect(cards()).toContain('earlier0001'));
  expect(screen.getByText("Today's searches are used up, so there are no new videos for your topics yet.")).toBeTruthy();
});
test('offline: Explore shows what is on the phone', async () => {
  const { searches } = await begin({ online: false, prepare: withTopic() });
  explore();
  await waitFor(() => expect(cards().length).toBeGreaterThan(5));
  expect(searches).toEqual([]);
});
test('10 topics is the most', async () => {
  const { store } = await begin({ prepare: async (s) => { for (let i = 0; i < 10; i++) await s.saveTopic(makeTopic(`topic ${i}`, `topic ${i}`, ['ai'], i)); } });
  await search('AI video editing');
  expect(screen.getByText('You have 10 topics. Remove one in Explore to add another.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Add to Explore' })).toBeNull();
  expect(await store.topics()).toHaveLength(10);
});
