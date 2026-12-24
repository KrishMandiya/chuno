import { act, fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const own = [video({ id: 'ownvideo001', title: 'Hooks that work', subject: 'content', fetchedAt: NOW }), video({ id: 'ownvideo002', title: 'Claude Code skills', fetchedAt: NOW })];
const found = [{ id: 'newvideo001', title: 'Hooks from a new teacher' }, { id: 'newvideo002', title: 'More hooks' }];
const begin = (o: Parameters<typeof start>[0] = {}) => start({ videos: [...catalogVideos(NOW), ...own], youtube: found, ...o });
const page = () => screen.getByRole('region', { name: 'Search' });
async function type(text: string) {
  fireEvent.click(button('Search', screen.getByRole('navigation', { name: 'Menu' })));
  fireEvent.input(await screen.findByLabelText('Search videos'), { target: { value: text } });
}
const rows = () => [...page().querySelectorAll<HTMLElement>('[data-open]')].map((r) => r.dataset.open);
const everywhere = () => button('Search all of YouTube');

test('before typing: an explanation and some ideas', async () => {
  await begin();
  fireEvent.click(button('Search', screen.getByRole('navigation', { name: 'Menu' })));
  expect(within(page()).getByText(/Search your channels as often as you like/)).toBeTruthy();
  fireEvent.click(button('hooks', page()));
  expect(rows()).toEqual(['ownvideo001']);
});
test('results from our channels appear while typing, without YouTube', async () => {
  const { searches } = await begin();
  await type('claude');
  expect(rows()).toEqual(['ownvideo002']);
  expect(searches).toEqual([]);
});
test('nothing found in our channels', async () => {
  await begin();
  await type('zebra');
  expect(within(page()).getByText('Nothing in your channels for “zebra”.')).toBeTruthy();
  expect(everywhere()).toBeTruthy();
});
test('searching all of YouTube: shows the words first, uses 1 search, keeps our results', async () => {
  const { searches } = await begin();
  await type('hooks');
  expect(await screen.findByText('Uses 1 of your 100 searches left today.')).toBeTruthy();
  expect(within(page()).getByText(/“hooks content creator”/)).toBeTruthy();
  fireEvent.click(everywhere());
  expect(await screen.findByRole('heading', { name: 'From YouTube' })).toBeTruthy();
  expect(rows()).toEqual(['ownvideo001', 'newvideo001', 'newvideo002']);
  expect(await screen.findByText(/99 searches left today/)).toBeTruthy();
  expect(searches.map((s) => s.q)).toEqual(['hooks content creator']);
});
test('the subject can be changed before searching', async () => {
  const { searches } = await begin();
  await type('hooks');
  fireEvent.click(button('AI', within(page()).getByRole('group', { name: 'Search in' })));
  fireEvent.click(everywhere());
  await screen.findByRole('heading', { name: 'From YouTube' });
  expect(searches[0]!.q).toBe('hooks AI');
});
test('the subject is guessed from what our channels have', async () => {
  await begin({ videos: [...catalogVideos(NOW), video({ title: 'Lighting a face', subject: 'content', fetchedAt: NOW })] });
  await type('lighting');
  expect(within(page()).getByText(/“lighting content creator”/)).toBeTruthy();
});
test('with one subject there is nothing to choose', async () => {
  await begin({ settings: { ...settings, subjects: ['ai'] } });
  await type('hooks');
  expect(within(page()).queryByRole('group', { name: 'Search in' })).toBeNull();
  expect(within(page()).getByText(/“hooks AI”/)).toBeTruthy();
});
test('new text removes the old YouTube results', async () => {
  await begin();
  await type('hooks');
  fireEvent.click(everywhere());
  await screen.findByRole('heading', { name: 'From YouTube' });
  fireEvent.input(screen.getByLabelText('Search videos'), { target: { value: 'hook' } });
  expect(screen.queryByRole('heading', { name: 'From YouTube' })).toBeNull();
});
test('nothing found on YouTube', async () => {
  await begin({ youtube: [] });
  await type('zebra');
  fireEvent.click(everywhere());
  expect(await screen.findByText('YouTube found nothing for this. Try other words.')).toBeTruthy();
});
test('a found video can be watched, saved and continued, but never enters the feed', async () => {
  const { store, player } = await begin();
  await type('hooks');
  fireEvent.click(everywhere());
  await screen.findByRole('heading', { name: 'From YouTube' });
  fireEvent.click(page().querySelector<HTMLElement>('[data-open="newvideo001"]')!);
  const watch = await screen.findByRole('region', { name: 'Watch' });
  expect(within(watch).getByRole('heading', { name: 'Hooks from a new teacher' })).toBeTruthy();
  expect(within(watch).queryByRole('button', { name: 'Too hard' })).toBeNull();
  fireEvent.click(button('Save', watch));
  act(() => player.last.onState('playing'));
  player.at = 120;
  fireEvent.click(button(/^Back/, watch));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  expect(rows()).toContain('newvideo001'); // the search is still there
  await waitFor(async () => { expect((await store.found()).map((f) => f.id)).toEqual(['newvideo001']); expect((await store.places())[0]!.at).toBe(120); expect(await store.saved()).toHaveLength(1); });
  fireEvent.click(button('Home'));
  expect(button(/Continue watching/).dataset.open).toBe('newvideo001');
  expect(document.querySelector('main [data-card="newvideo001"]')).toBeNull();
});
test('finished videos are marked, removed ones are left out', async () => {
  await begin({ prepare: async (s) => { await s.savePath({ subject: 'content', stepId: 'start', done: ['ownvideo001'], easy: false }); await s.remove('ownvideo002'); } });
  await type('hooks');
  expect(within(page()).getByText('Done')).toBeTruthy();
  fireEvent.input(screen.getByLabelText('Search videos'), { target: { value: 'claude' } });
  expect(rows()).toEqual([]);
});
test('a finished limit says when it starts again, and our channels still work', async () => {
  await begin({ youtube: 'limit' });
  await type('hooks');
  fireEvent.click(everywhere());
  const time = new Date('2026-12-25T08:00:00Z').toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  expect(await screen.findByText(`Today's YouTube searches are used up. New searches start at ${time}. You can still search your channels.`)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Search all of YouTube' })).toBeNull();
  expect(rows()).toEqual(['ownvideo001']);
});
test('a problem is explained and can be tried again', async () => {
  await begin({ youtube: 'server' });
  await type('hooks');
  fireEvent.click(everywhere());
  expect(await screen.findByText('YouTube did not answer')).toBeTruthy();
  expect(everywhere()).toBeTruthy();
});
test('offline: our channels work, YouTube waits for internet', async () => {
  await begin({ online: false });
  await type('hooks');
  expect(rows()).toEqual(['ownvideo001']);
  expect(screen.getByText('Connect to the internet to search all of YouTube.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Search all of YouTube' })).toBeNull();
});
test('a video that is in both lists is shown once', async () => {
  await begin({ youtube: [{ id: 'ownvideo001', title: 'Hooks that work' }, ...found] });
  await type('hooks');
  fireEvent.click(everywhere());
  await screen.findByRole('heading', { name: 'From YouTube' });
  expect(rows()).toEqual(['ownvideo001', 'newvideo001', 'newvideo002']);
});
test('many results start short', async () => {
  await begin({ videos: [...catalogVideos(NOW), ...Array.from({ length: 45 }, (_, i) => video({ title: `Zebra ${i}`, fetchedAt: NOW }))] });
  await type('zebra');
  expect(rows()).toHaveLength(20);
  fireEvent.click(button('Show more from your channels'));
  expect(rows()).toHaveLength(40);
});

test('a found video stays open when new videos arrive at the same moment', async () => {
  // The list of saved videos was read just before the found video was saved.
  const { store } = await start({ youtube: [{ id: 'fromsearch1', title: 'AI agents today' }], update: 'server' });
  const before = await store.videos();
  fireEvent.click(button('Search', screen.getByRole('navigation', { name: 'Menu' })));
  fireEvent.input(screen.getByLabelText('Search videos'), { target: { value: 'agents xyz' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Search all of YouTube' }));
  const found = await screen.findByRole('button', { name: /AI agents today/ });
  store.videos = async () => before;
  fireEvent.click(found);
  await screen.findByRole('region', { name: 'Watch' });
  window.dispatchEvent(new Event('online')); // starts an update, which reads the list
  await new Promise((r) => setTimeout(r, 300));
  expect(screen.getByRole('region', { name: 'Watch' })).toBeTruthy();
});
