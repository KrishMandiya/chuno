import { act, fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { firstTime } from '../src/revise/plan';
import type { Store } from '../src/store/db';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { catalogVideos, video } from './helpers';

const [step, after] = subject('ai').steps as [ReturnType<typeof subject>['steps'][0], ReturnType<typeof subject>['steps'][0]];
const [first, second, third] = step.main as [string, string, string];
const OTHER = 'otherlesson', TITLE = 'What is generative AI, explained again';
const videos = () => [...catalogVideos(NOW), video({ id: OTHER, title: TITLE, channelTitle: 'Another teacher', found: true, fetchedAt: NOW }), video({ id: 'ashortvideo', title: 'What is generative AI', seconds: 50, fetchedAt: NOW })];
const path = (done: string[], more = {}) => (s: Store) => s.savePath({ subject: 'ai', stepId: step.id, done, easy: false, ...more });
const pathOf = async (s: Store) => (await s.paths()).find((p) => p.subject === 'ai')!;
const ai = () => fireEvent.click(button('AI', screen.getByRole('navigation', { name: 'Subjects' })));
const lessons = () => { ai(); fireEvent.click(button('Show the lessons')); return screen.getByRole('list', { name: 'Main lessons' }); };
const history = async (id: string) => { fireEvent.click(button('Saved')); fireEvent.click(button(/^History/)); fireEvent.click((await screen.findByRole('region', { name: 'History' })).querySelector<HTMLElement>(`[data-open="${id}"]`)!); return screen.findByRole('region', { name: 'Watch' }); };
const watched = (...ids: string[]) => async (s: Store) => { for (const [i, id] of ids.entries()) await s.saveWatched({ id, when: NOW - i, doneAt: NOW - i }); };

test('a finished video can be marked as not done, long after', async () => {
  const { store } = await start({ videos: videos(), prepare: async (s) => { await path([first, second])(s); await watched(first)(s); await s.saveRevise(firstTime(first, 'x', NOW - 9 * 86_400_000)); }, settings: { ...settings, revise: true } });
  expect(button(/to revise/)).toBeTruthy();
  const watch = await history(first);
  expect(within(watch).getByText('Finished')).toBeTruthy();
  expect(within(watch).queryByRole('button', { name: 'Done' })).toBeNull();
  fireEvent.click(button('Mark as not done', watch));
  expect(button('Done', watch)).toBeTruthy();
  await waitFor(async () => expect((await pathOf(store)).done).toEqual([second]));
  expect(await store.history()).toEqual([{ id: first, when: NOW }]); // it was watched, but is not finished
  expect(await store.revise()).toHaveLength(1); // the line stays
  fireEvent.click(button('Back to History', watch));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  fireEvent.click(button('Back to Saved'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'History' })).toBeNull());
  fireEvent.click(button('Home'));
  expect(document.querySelector('[data-card]')!.getAttribute('data-card')).toBe(first); // on top of the feed again
  expect(screen.queryByRole('button', { name: /to revise/ })).toBeNull(); // only finished lessons are asked for
});
test('that can be undone too', async () => {
  const { store } = await start({ videos: videos(), prepare: async (s) => { await path([first])(s); await watched(first)(s); } });
  fireEvent.click(button('Mark as not done', await history(first)));
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(async () => { expect((await pathOf(store)).done).toEqual([first]); expect(await store.history()).toEqual([{ id: first, when: NOW, doneAt: NOW }]); });
});
test('the lessons of a step: closed at first, and each tick can be taken off or set', async () => {
  const { store, player } = await start({ videos: videos(), prepare: path([first]) });
  ai();
  expect(screen.queryByRole('list', { name: 'Main lessons' })).toBeNull();
  fireEvent.click(button('Show the lessons'));
  const list = screen.getByRole('list', { name: 'Main lessons' }), ticks = () => within(list).getAllByRole('button', { name: /^Mark/ }).map((b) => b.getAttribute('aria-pressed'));
  expect(ticks()).toEqual(step.main.map((x) => String(x === first)));
  fireEvent.click(within(list).getAllByRole('button', { name: /as not done$/ })[0]!);
  await waitFor(async () => expect((await pathOf(store)).done).toEqual([]));
  fireEvent.click(within(list).getAllByRole('button', { name: /as done$/ })[1]!);
  await waitFor(async () => expect((await pathOf(store)).done).toEqual([second]));
  expect(ticks()[1]).toBe('true');
  fireEvent.click(list.querySelector<HTMLElement>(`[data-open="${third}"]`)!);
  await screen.findByRole('region', { name: 'Watch' });
  expect(player.last.id).toBe(third);
});
test('when it was a lesson of a step that is over, the app asks to go back', async () => {
  const over = async (s: Store) => { await s.savePath({ subject: 'ai', stepId: after.id, done: [...step.main], easy: false }); await watched(first)(s); };
  const { store } = await start({ videos: videos(), prepare: over });
  fireEvent.click(button('Mark as not done', await history(first)));
  const sheet = await screen.findByRole('dialog');
  expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull(); // nothing covers the player
  expect(within(sheet).getByRole('heading', { name: `Go back to ${step.name}?` })).toBeTruthy();
  fireEvent.click(button(`Go back to ${step.name}`, sheet));
  await waitFor(async () => expect((await pathOf(store)).stepId).toBe(step.id));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'History' })).toBeNull());
  expect(screen.getByRole('heading', { name: step.name })).toBeTruthy();
});
test('or stays where the person is', async () => {
  const { store } = await start({ videos: videos(), prepare: async (s) => { await s.savePath({ subject: 'ai', stepId: after.id, done: [...step.main], easy: false }); await watched(first)(s); } });
  fireEvent.click(button('Mark as not done', await history(first)));
  fireEvent.click(button(/^Stay on/, await screen.findByRole('dialog')));
  await waitFor(async () => expect(await pathOf(store)).toMatchObject({ stepId: after.id, done: step.main.slice(1) }));
  expect(screen.getByRole('region', { name: 'History' })).toBeTruthy();
});
test('the step says how many other videos were finished, without Shorts', async () => {
  await start({ videos: videos(), prepare: path([first, OTHER, 'ashortvideo']) });
  ai();
  expect(screen.getByText(/You also finished 1 other video\./)).toBeTruthy();
});
test('another video can cover a main lesson', async () => {
  const { store } = await start({ videos: videos(), prepare: async (s) => { await path([first, OTHER])(s); await watched(OTHER)(s); } });
  fireEvent.click(button('Use as lesson', await history(OTHER)));
  const sheet = await screen.findByRole('dialog');
  expect(within(sheet).getByRole('heading', { name: 'Which lesson does it cover?' })).toBeTruthy();
  expect(sheet.querySelectorAll('[data-cover]')).toHaveLength(step.main.length - 1); // only those that are left
  fireEvent.click(sheet.querySelector<HTMLElement>(`[data-cover="${second}"]`)!);
  await waitFor(async () => expect(await pathOf(store)).toMatchObject({ done: [first, OTHER, second], covered: { [second]: OTHER } }));
  expect(await store.history()).toHaveLength(1); // the covered lesson was never watched
});
test('the list says what covers a lesson, and taking the tick off takes the cover back', async () => {
  const { store } = await start({ videos: videos(), prepare: path([OTHER, second], { covered: { [second]: OTHER } }) });
  const list = lessons();
  expect(within(list).getByText(`Covered by “${TITLE}”`)).toBeTruthy();
  fireEvent.click(within(list).getByRole('button', { name: /as not done$/ }));
  await waitFor(async () => expect(await pathOf(store)).toEqual({ subject: 'ai', stepId: step.id, done: [OTHER], easy: false }));
  expect(screen.getByText(/You also finished 1 other video/)).toBeTruthy();
});
test('it is offered after Done, and covering the last lesson opens the next step', async () => {
  const { store, player } = await start({ videos: videos(), prepare: async (s) => { await path(step.main.slice(1))(s); await s.savePlace({ id: OTHER, at: 60, when: 1 }); } });
  fireEvent.click(button(/Continue watching/));
  await screen.findByRole('region', { name: 'Watch' });
  expect(player.last.id).toBe(OTHER);
  fireEvent.click(button('Done', screen.getByRole('region', { name: 'Watch' })));
  fireEvent.click(await screen.findByRole('button', { name: 'Use as lesson' }));
  const sheet = await screen.findByRole('dialog');
  fireEvent.click(sheet.querySelector<HTMLElement>('[data-cover]')!);
  expect(await screen.findByRole('heading', { name: `${step.name} is finished` })).toBeTruthy();
  await waitFor(async () => expect(await pathOf(store)).toMatchObject({ stepId: after.id, covered: { [first]: OTHER } }));
  fireEvent.click(button('Undo', screen.getByRole('dialog')));
  await waitFor(async () => { const p = await pathOf(store); expect(p.stepId).toBe(step.id); expect(p.done).not.toContain(first); expect(p.covered).toBeUndefined(); });
});
test('main lessons and Shorts are not offered', async () => {
  await start({ videos: videos(), prepare: async (s) => { await path([first, 'ashortvideo'])(s); await watched(first, 'ashortvideo')(s); } });
  expect(within(await history(first)).queryByRole('button', { name: 'Use as lesson' })).toBeNull();
});
test('watched again to the end, a finished video stays finished', async () => {
  const { store, player } = await start({ videos: videos(), prepare: async (s) => { await path([first])(s); await watched(first)(s); } });
  await history(first);
  act(() => player.last.onState('playing'));
  act(() => player.last.onState('ended'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  expect((await pathOf(store)).done).toEqual([first]);
});
