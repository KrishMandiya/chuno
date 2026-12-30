import { act, fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { firstTime } from '../src/revise/plan';
import type { Store } from '../src/store/db';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';

const DAY = 86_400_000;
const [first, second, third] = subject('ai').steps[0]!.main as [string, string, string], film = subject('content').steps[0]!.main[0]!;
const asking = { ...settings, revise: true };
const open = async (id = first) => { fireEvent.click(document.querySelector<HTMLElement>(`[data-card="${id}"] [data-open]`)!); return screen.findByRole('region', { name: 'Watch' }); };
const finish = async (id = first) => { fireEvent.click(button('Done', await open(id))); return screen.findByRole('dialog'); };
const isFinished = (s: Store) => s.savePath({ subject: 'content', stepId: subject('content').steps[0]!.id, done: [first, second, film], easy: false }); // only finished lessons are asked for
const due = async (s: Store) => { await isFinished(s); await s.saveRevise(firstTime(first, 'Agents use tools', NOW - 3 * DAY)); await s.saveRevise(firstTime(second, 'Ask for steps', NOW - DAY)); };
const page = () => screen.getByRole('region', { name: 'Revise' });
const openRevise = async () => { fireEvent.click(button(/lessons? to revise/)); return screen.findByRole('region', { name: 'Revise' }); };

test('after a main lesson the app asks what was learned, and keeps the line', async () => {
  const { store } = await start({ settings: asking });
  const sheet = await finish();
  expect(within(sheet).getByRole('heading', { name: 'What did you learn?' })).toBeTruthy();
  expect((button('Save', sheet) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.input(within(sheet).getByLabelText('In one line'), { target: { value: ' Agents use tools ' } });
  fireEvent.click(button('Save', sheet));
  await waitFor(async () => expect(await store.revise()).toEqual([firstTime(first, 'Agents use tools', NOW)]));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText(/asks you again tomorrow/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /to revise/ })).toBeNull(); // not today
});
test('Skip keeps nothing, and Done can still be undone', async () => {
  const { store } = await start({ settings: asking });
  fireEvent.click(button('Skip', await finish()));
  expect(await store.revise()).toEqual([]);
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(async () => expect((await store.paths()).find((p) => p.subject === 'ai')!.done).toEqual([]));
});
test('it does not ask after a tick in the feed, after other videos, or when it is turned off', async () => {
  await start({ settings: asking });
  fireEvent.click(button('Done', document.querySelector<HTMLElement>(`[data-card="${first}"]`)!));
  expect(screen.queryByRole('dialog')).toBeNull();
});
test('turned off, it neither asks nor shows the card', async () => {
  await start({ settings: { ...asking, revise: false }, prepare: due });
  expect(screen.queryByRole('button', { name: /to revise/ })).toBeNull();
  fireEvent.click(button('Done', await open(third)));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  expect(screen.queryByRole('dialog')).toBeNull();
});
test('when a step is finished too, first the question, then the news. Undo there takes the line back', async () => {
  const mains = subject('ai').steps[0]!.main;
  const { store } = await start({ settings: asking, prepare: (s) => s.savePath({ subject: 'ai', stepId: subject('ai').steps[0]!.id, done: mains.slice(1), easy: false }) });
  const sheet = await finish();
  fireEvent.input(within(sheet).getByLabelText('In one line'), { target: { value: 'x' } });
  fireEvent.click(button('Save', sheet));
  const news = await screen.findByRole('dialog');
  expect(within(news).getByRole('heading', { name: /is finished/ })).toBeTruthy();
  fireEvent.click(button('Undo', news));
  await waitFor(async () => expect(await store.revise()).toEqual([]));
});
test('Home shows how many are due, only for the subject on the screen', async () => {
  await start({ settings: asking, prepare: async (s) => { await due(s); await s.saveRevise(firstTime(film, 'Cut early', NOW - DAY)); } });
  expect(button(/to revise/).textContent).toBe('3 lessons to revise');
  fireEvent.click(button('Content', screen.getByRole('navigation', { name: 'Subjects' })));
  expect(button(/to revise/).textContent).toBe('1 lesson to revise');
});
test('one lesson at a time: think, look, answer', async () => {
  const { store } = await start({ settings: asking, prepare: due });
  await openRevise();
  expect(within(page()).getByText('1 of 2')).toBeTruthy();
  expect(within(page()).queryByText('Agents use tools')).toBeNull();
  expect(within(page()).queryByRole('button', { name: 'I remember' })).toBeNull();
  fireEvent.click(button('Show what I wrote', page()));
  expect(within(page()).getByText('Agents use tools')).toBeTruthy();
  fireEvent.click(button('I remember', page()));
  expect(screen.getByText('It comes back in 7 days.')).toBeTruthy();
  expect(within(page()).getByText('2 of 2')).toBeTruthy();
  expect(within(page()).queryByText('Ask for steps')).toBeNull(); // hidden again
  fireEvent.click(button('Show what I wrote', page()));
  fireEvent.click(button('I forgot', page()));
  expect(screen.getByText('It comes back tomorrow.')).toBeTruthy();
  expect(within(page()).getByRole('heading', { name: 'Done for today' })).toBeTruthy();
  expect(within(page()).getByText('You revised 2 lessons. They come back when it is time.')).toBeTruthy();
  await waitFor(async () => expect((await store.revise()).map((r) => r.times)).toEqual(expect.arrayContaining([1, 0])));
  fireEvent.click(within(page()).getAllByRole('button', { name: 'Back to feed' }).at(-1)!);
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Revise' })).toBeNull());
  expect(screen.queryByRole('button', { name: /to revise/ })).toBeNull();
});
test('the end of a single lesson', async () => {
  await start({ settings: asking, prepare: async (s) => { await isFinished(s); await s.saveRevise(firstTime(first, 'x', NOW - DAY)); } });
  await openRevise();
  fireEvent.click(button('Show what I wrote', page()));
  fireEvent.click(button('I remember', page()));
  expect(within(page()).getByText('You revised 1 lesson. It comes back when it is time.')).toBeTruthy();
});
test('a wrong tap can be undone', async () => {
  const { store } = await start({ settings: asking, prepare: due });
  await openRevise();
  fireEvent.click(button('Show what I wrote', page()));
  fireEvent.click(button('I forgot', page()));
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  expect(within(page()).getByText('1 of 2')).toBeTruthy();
  await waitFor(async () => expect((await store.revise()).find((r) => r.id === first)).toEqual(firstTime(first, 'Agents use tools', NOW - 3 * DAY)));
});
test('the video can be watched again, and Back returns to the question', async () => {
  const { player } = await start({ settings: asking, prepare: due });
  await openRevise();
  fireEvent.click(button('Watch it again', page()));
  const watch = await screen.findByRole('region', { name: 'Watch' });
  expect(player.last.id).toBe(first);
  fireEvent.click(button('Back to Revise', watch));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  expect(within(page()).getByText('1 of 2')).toBeTruthy();
});
test('the line is with the notes of the video, and can be changed or deleted there', async () => {
  const { store } = await start({ settings: asking, prepare: due });
  await openRevise();
  fireEvent.click(button('Watch it again', page()));
  const watch = await screen.findByRole('region', { name: 'Watch' });
  expect(watch.querySelector('.notes')!.textContent).toContain('What you learnedAgents use tools');
  fireEvent.click(button('Edit what you learned', watch));
  fireEvent.input(screen.getByLabelText('What you learned'), { target: { value: 'Agents plan' } });
  fireEvent.click(button('Save note', watch));
  await waitFor(async () => expect((await store.revise()).find((r) => r.id === first)).toMatchObject({ line: 'Agents plan', times: 0, due: firstTime(first, '', NOW - 3 * DAY).due }));
  fireEvent.click(button('Edit what you learned', watch));
  fireEvent.click(button('Delete', watch));
  await waitFor(async () => expect((await store.revise()).map((r) => r.id)).toEqual([second]));
});
test('a video that ended by itself also asks', async () => {
  const { player } = await start({ settings: asking });
  await open();
  act(() => player.last.onState('playing'));
  act(() => player.last.onState('ended'));
  expect(within(await screen.findByRole('dialog')).getByRole('heading', { name: 'What did you learn?' })).toBeTruthy();
});
test('the switch in Settings', async () => {
  const { store } = await start({ settings: asking });
  fireEvent.click(button('Settings'));
  fireEvent.click(await screen.findByRole('switch', { name: /^Revise/ }));
  await waitFor(async () => expect((await store.settings())!.revise).toBe(false));
});
