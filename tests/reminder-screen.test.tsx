import { fireEvent } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { button, NOW, screen, settings, start, waitFor, within } from './app-helpers';

const MINUTE = 60_000, first = subject('ai').steps[0]!.main[0]!;
/** Opens the app with a clock that the test moves. */
async function scrolling(o: Parameters<typeof start>[0] = {}) {
  let t = NOW;
  const r = await start({ ...o, now: () => t });
  return { ...r, /** The app listens a moment after each change of the screen. */ scroll: async (minutes: number) => { await new Promise((r) => setTimeout(r, 40)); for (let i = 0; i < minutes * 2; i++) { t += MINUTE / 2; fireEvent.scroll(window); } } };
}
const sheet = () => screen.queryByRole('dialog');

test('after 20 minutes of scrolling the app offers one video, and a tap opens it', async () => {
  const { scroll, player } = await scrolling();
  await scroll(19);
  expect(sheet()).toBeNull();
  await scroll(2);
  expect(await screen.findByRole('heading', { name: 'Pick one and start?' })).toBeTruthy();
  fireEvent.click(within(sheet()!).getByRole('button', { name: /Lesson/ }));
  await waitFor(() => expect(player.last.id).toBe(first));
  expect(sheet()).toBeNull();
});
test('Keep scrolling closes it, and it comes again after 20 more minutes', async () => {
  const { scroll } = await scrolling();
  await scroll(21);
  fireEvent.click(await screen.findByRole('button', { name: 'Keep scrolling' }));
  expect(sheet()).toBeNull();
  await scroll(19);
  expect(sheet()).toBeNull();
  await scroll(2);
  expect(await screen.findByRole('button', { name: 'Keep scrolling' })).toBeTruthy();
});
test('an unfinished video comes before a new one', async () => {
  const other = subject('content').steps[0]!.main[1]!;
  const { scroll, player } = await scrolling({ prepare: async (s) => { await s.savePlace({ id: other, at: 120, when: NOW - MINUTE }); } });
  await scroll(21);
  expect(await screen.findByText(/You did not finish this one:/)).toBeTruthy();
  fireEvent.click(within(sheet()!).getByRole('button', { name: /Lesson/ }));
  await waitFor(() => expect(player.last.id).toBe(other));
});
test('opening a video in between starts the time again', async () => {
  const { scroll } = await scrolling();
  await scroll(15);
  fireEvent.click(document.querySelector<HTMLElement>(`[data-open="${first}"]`)!);
  await screen.findByRole('region', { name: 'Watch' });
  fireEvent.click(button('Back to feed'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Watch' })).toBeNull());
  await scroll(15);
  expect(sheet()).toBeNull();
});
test('it can be turned off in Settings', async () => {
  const { scroll, store } = await scrolling();
  fireEvent.click(button('Settings'));
  fireEvent.click(await screen.findByRole('checkbox', { name: /^Scroll reminder/ }));
  await waitFor(async () => expect((await store.settings())!.remind).toBe(false));
  expect((await store.settings())!.shorts).not.toBe(false); // the other box stays as it was
  fireEvent.click(button('Back to feed'));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Settings' })).toBeNull());
  await scroll(30);
  expect(sheet()).toBeNull();
});
test('turned off, it stays off', async () => {
  const { scroll } = await scrolling({ settings: { ...settings, remind: false } });
  await scroll(45);
  expect(sheet()).toBeNull();
});
