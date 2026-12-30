import { act, fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { firstTime } from '../src/revise/plan';
import type { Store } from '../src/store/db';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';
import { catalogVideos } from './helpers';

const DAY = 86_400_000;
const [first, second] = subject('ai').steps[0]!.main as [string, string];
const long = () => catalogVideos(NOW).map((v) => ({ ...v, seconds: 3600 }));
const openPlan = async () => { fireEvent.click(button(/^(Plan|Today)/)); return screen.findByRole('region', { name: "Today's plan" }); };
const rows = (page: HTMLElement) => [...page.querySelectorAll<HTMLElement>('[data-open]')].map((r) => r.dataset.open);

test('30 minutes: the next lessons, and then an end', async () => {
  const { store } = await start(); // every lesson is 10 minutes long
  const page = await openPlan();
  fireEvent.click(button('30 min', page));
  expect(rows(page)).toHaveLength(3);
  expect(rows(page)[0]).toBe(first);
  await waitFor(async () => expect((await store.plan())!.items).toHaveLength(3));
  for (const n of [1, 2, 3]) {
    fireEvent.click(button(n === 1 ? 'Start' : 'Go on', page));
    fireEvent.click(button('Done', await screen.findByRole('region', { name: 'Watch' })));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
    if (n < 3) expect(within(page).getAllByText('Done')).toHaveLength(n);
  }
  expect(within(page).getByRole('heading', { name: 'You did your plan' })).toBeTruthy();
  fireEvent.click(within(page).getAllByRole('button', { name: 'Back to feed' }).at(-1)!);
  await waitFor(() => expect(screen.queryByRole('region', { name: "Today's plan" })).toBeNull());
  expect(button('Plan done')).toBeTruthy();
});
test('a long lesson is planned in part, and the app says when that part is over', async () => {
  const { player } = await start({ videos: long(), prepare: (s) => s.savePlace({ id: second, at: 600, when: 1 }) });
  const page = await openPlan();
  fireEvent.click(button('15 min', page));
  expect(rows(page)).toEqual([second]); // the one that was started
  expect(within(page).getByText('15 min, until 25:00')).toBeTruthy();
  fireEvent.click(button('Start', page));
  await screen.findByRole('region', { name: 'Watch' });
  expect(player.last.start).toBe(600);
  act(() => player.last.onState('playing'));
  player.at = 1510;
  act(() => player.last.onState('paused'));
  expect(await screen.findByText('That was your part for today.')).toBeTruthy();
  fireEvent.click(button("Back to today's plan"));
  expect(await within(page).findByRole('heading', { name: 'You did your plan' })).toBeTruthy();
});
test('what is due to revise comes first', async () => {
  const prepare = async (s: Store) => { await s.savePath({ subject: 'ai', stepId: subject('ai').steps[0]!.id, done: [first], easy: false }); await s.saveRevise(firstTime(first, 'Agents', NOW - 2 * DAY)); };
  await start({ settings: { ...settings, revise: true }, prepare });
  expect(button('1 lesson to revise')).toBeTruthy();
  const page = await openPlan();
  fireEvent.click(button('15 min', page));
  fireEvent.click(button('Start', page));
  const revise = await screen.findByRole('region', { name: 'Revise' });
  fireEvent.click(button('Show what I wrote', revise));
  fireEvent.click(button('I remember', revise));
  fireEvent.click(within(revise).getAllByRole('button', { name: "Back to today's plan" }).at(-1)!);
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Revise' })).toBeNull());
  expect(within(page).getAllByText('Done')).toHaveLength(1);
  expect(button('Go on', page)).toBeTruthy();
});
test('another time can be chosen, and the plan is only for today', async () => {
  let time = NOW;
  const { view } = await start({ now: () => time });
  const page = await openPlan();
  fireEvent.click(button('15 min', page));
  expect(rows(page)).toHaveLength(1);
  fireEvent.click(button('Choose another time', page));
  fireEvent.click(button('45 min', page));
  expect(rows(page)).toHaveLength(4);
  fireEvent.click(button('Back to feed', page));
  await waitFor(() => expect(screen.queryByRole('region', { name: "Today's plan" })).toBeNull());
  expect(button("Today's plan, 0 of 4 done").textContent).toBe('Today: 0 of 4');
  time += DAY;
  fireEvent.click(button('Explore')); fireEvent.click(button('My steps'));
  expect(button('Plan today')).toBeTruthy();
  view.unmount();
});
test('only in All, not in the feed of one subject', async () => {
  await start();
  fireEvent.click(button('AI', screen.getByRole('navigation', { name: 'Subjects' })));
  expect(screen.queryByRole('button', { name: 'Plan today' })).toBeNull();
});
